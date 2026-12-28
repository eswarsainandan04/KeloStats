"""
Live Slide JSON Streaming Service (OpenRouter SSE + In-Memory Pub/Sub Broker)
=============================================================================

Implements real-time, low-latency slide streaming following OpenRouter's
official Chat Completions Streaming SSE specification:

OpenRouter Streaming Specification (https://openrouter.ai/docs/api-reference/streaming):
1. Endpoint: POST https://openrouter.ai/api/v1/chat/completions
2. Request body: include `"stream": true` (and optional `"response_format": {"type": "json_object"}`).
   - Note: OpenRouter automatically includes `usage` statistics in the final chunk;
     deprecated `stream_options.include_usage` is intentionally omitted.
3. Headers:
   - `Authorization: Bearer <OPENROUTER_API_KEY>`
   - `Content-Type: application/json`
   - `Accept: text/event-stream`
   - `HTTP-Referer` / `X-OpenRouter-Title` (optional OpenRouter attribution headers)
4. SSE Parsing Rules:
   - Skip empty lines and SSE comment/keep-alive lines starting with `:`
     (e.g., `: OPENROUTER PROCESSING`, `: ping`).
   - Data lines begin with `data:`; stop reading on `data: [DONE]`.
   - Extract incremental text from `choices[0].delta.content`.
   - Capture final token accounting from `chunk["usage"]`.
5. Two-Stage Error Handling:
   - Pre-stream errors: HTTP status != 200 (parsed as JSON `error.message`).
   - Mid-stream errors: HTTP 200 SSE chunk containing a top-level `"error"` object.
"""

from __future__ import annotations

import asyncio
import json
import os
import threading
import time
from dataclasses import dataclass
from typing import Any, AsyncIterator, Callable, Dict, List, Optional, Tuple

import httpx
from fastapi import Request

# Type alias for (user_id, project_id) subscription channels
ChannelKey = Tuple[str, str]


def format_sse_event(event_name: str, payload: Dict[str, Any]) -> str:
    """Formats a compact Server-Sent Events (SSE) frame for millisecond delivery."""
    serialized = json.dumps(payload, ensure_ascii=False, separators=(",", ":"))
    return f"event: {event_name}\ndata: {serialized}\n\n"


def _make_channel_key(user_id: str, project_id: str) -> ChannelKey:
    return (str(user_id or "").strip(), str(project_id or "").strip())


def stream_openrouter_completion(
    endpoint_url: str,
    api_key: str,
    model: str,
    messages: List[Dict[str, Any]],
    temperature: Optional[float] = None,
    max_tokens: Optional[int] = None,
    reasoning: Optional[Dict[str, Any]] = None,
    response_format: Optional[Dict[str, Any]] = None,
    on_chunk: Optional[Callable[[str], None]] = None,
    timeout_seconds: float = 120.0,
) -> Tuple[str, Dict[str, Any]]:
    """
    Streams a Chat Completions response from OpenRouter (or any OpenAI-compatible
    endpoint) over SSE, invoking `on_chunk(delta)` immediately as each token arrives.

    Returns:
        (full_raw_text, usage_dict)
    """
    if not api_key:
        raise ValueError("LLM_API_KEY is not set in environment or .env file.")

    headers: Dict[str, str] = {
        "Authorization": f"Bearer {api_key}",
        "Content-Type": "application/json",
        "Accept": "text/event-stream",
        "User-Agent": "Kelostats-Agent/1.0",
    }

    # Optional OpenRouter attribution headers
    referer = os.getenv("OPENROUTER_HTTP_REFERER") or os.getenv("APP_URL")
    app_title = os.getenv("OPENROUTER_APP_TITLE") or "Kelostats"
    if referer:
        headers["HTTP-Referer"] = referer
    if app_title:
        headers["X-OpenRouter-Title"] = app_title
        headers["X-Title"] = app_title

    payload: Dict[str, Any] = {
        "model": model,
        "messages": messages,
        "stream": True,
    }
    if temperature is not None:
        payload["temperature"] = temperature
    if max_tokens is not None:
        payload["max_tokens"] = max_tokens
    if reasoning is not None:
        payload["reasoning"] = reasoning
    if response_format:
        payload["response_format"] = response_format

    timeout = httpx.Timeout(
        connect=15.0,
        read=timeout_seconds,
        write=30.0,
        pool=15.0,
    )

    chunks: List[str] = []
    usage: Dict[str, Any] = {}

    with httpx.Client(timeout=timeout) as client:
        with client.stream("POST", endpoint_url, headers=headers, json=payload) as response:
            # 1. Pre-stream error handling (HTTP status != 200)
            if response.status_code != 200:
                raw_err = response.read().decode("utf-8", errors="replace")
                err_msg = raw_err
                try:
                    err_json = json.loads(raw_err)
                    err_obj = err_json.get("error")
                    if isinstance(err_obj, dict):
                        err_msg = err_obj.get("message") or raw_err
                    elif isinstance(err_obj, str):
                        err_msg = err_obj
                except Exception:
                    pass
                raise RuntimeError(f"OpenRouter API Error [{response.status_code}]: {err_msg}")

            # 2. Mid-stream SSE line-by-line parsing
            for line in response.iter_lines():
                if not line:
                    continue

                stripped = line.strip()
                if not stripped:
                    continue

                # Skip SSE keep-alive/processing comments (e.g. ": OPENROUTER PROCESSING")
                if stripped.startswith(":"):
                    continue

                if not stripped.startswith("data:"):
                    continue

                data_str = stripped[5:].strip()
                if not data_str:
                    continue

                if data_str == "[DONE]":
                    break

                try:
                    event_obj = json.loads(data_str)
                except json.JSONDecodeError:
                    # Ignore malformed partial lines safely without breaking the stream
                    continue

                # Check for mid-stream OpenRouter error payload
                err_obj = event_obj.get("error")
                if err_obj:
                    if isinstance(err_obj, dict):
                        code = err_obj.get("code", "unknown")
                        message = err_obj.get("message", "Unknown streaming error")
                        raise RuntimeError(f"Mid-stream OpenRouter Error [{code}]: {message}")
                    raise RuntimeError(f"Mid-stream OpenRouter Error: {err_obj}")

                # Capture usage stats automatically returned by OpenRouter
                if isinstance(event_obj.get("usage"), dict) and event_obj["usage"]:
                    usage = event_obj["usage"]

                choices = event_obj.get("choices") or []
                if not choices:
                    continue

                delta_obj = choices[0].get("delta") or {}
                content_delta = delta_obj.get("content")
                if content_delta:
                    chunks.append(content_delta)
                    if on_chunk is not None:
                        try:
                            on_chunk(content_delta)
                        except Exception as cb_err:
                            # Never abort LLM generation if a downstream live listener errors
                            print(f"[!] [live_streaming] on_chunk callback warning: {cb_err}")

    return "".join(chunks), usage


@dataclass
class _Subscriber:
    loop: asyncio.AbstractEventLoop
    queue: asyncio.Queue
    slide_number: Optional[int] = None


class LiveSlideStreamBroker:
    """
    Thread-safe in-memory pub/sub broker bridging synchronous LangGraph worker
    threads (PPTGenerationAgent) to FastAPI async SSE clients with sub-millisecond
    wakeup latency via `loop.call_soon_threadsafe`.
    """

    def __init__(self) -> None:
        self._lock = threading.RLock()
        self._subscribers: Dict[ChannelKey, List[_Subscriber]] = {}
        self._snapshots: Dict[ChannelKey, Dict[str, Any]] = {}

    def subscribe(
        self,
        user_id: str,
        project_id: str,
        loop: asyncio.AbstractEventLoop,
        slide_number: Optional[int] = None,
    ) -> _Subscriber:
        key = _make_channel_key(user_id, project_id)
        sub = _Subscriber(loop=loop, queue=asyncio.Queue(), slide_number=slide_number)
        with self._lock:
            self._subscribers.setdefault(key, []).append(sub)
        return sub

    def unsubscribe(self, user_id: str, project_id: str, sub: _Subscriber) -> None:
        key = _make_channel_key(user_id, project_id)
        with self._lock:
            subs = self._subscribers.get(key)
            if not subs:
                return
            try:
                subs.remove(sub)
            except ValueError:
                pass
            if not subs:
                self._subscribers.pop(key, None)

    def get_active_snapshot(
        self,
        user_id: str,
        project_id: str,
        slide_number: Optional[int] = None,
    ) -> Optional[Dict[str, Any]]:
        """Returns the current in-progress stream snapshot if streaming is active."""
        key = _make_channel_key(user_id, project_id)
        with self._lock:
            snap = self._snapshots.get(key)
            if not snap or snap.get("status") != "streaming":
                return None
            if slide_number is not None and int(snap.get("slide_number", 0)) != int(slide_number):
                return None
            return dict(snap)

    def _broadcast(self, key: ChannelKey, payload: Dict[str, Any]) -> None:
        event_slide = payload.get("slide_number")
        dead_subs: List[_Subscriber] = []

        with self._lock:
            subs = list(self._subscribers.get(key, ()))

        for sub in subs:
            if sub.slide_number is not None and event_slide is not None:
                if int(sub.slide_number) != int(event_slide):
                    continue
            try:
                if sub.loop.is_closed():
                    dead_subs.append(sub)
                    continue
                sub.loop.call_soon_threadsafe(sub.queue.put_nowait, payload)
            except RuntimeError:
                dead_subs.append(sub)
            except Exception as err:
                print(f"[!] [LiveSlideStreamBroker] Failed dispatching event: {err}")

        if dead_subs:
            with self._lock:
                active = self._subscribers.get(key)
                if active:
                    for dead in dead_subs:
                        try:
                            active.remove(dead)
                        except ValueError:
                            pass
                    if not active:
                        self._subscribers.pop(key, None)

    def publish_start(
        self,
        user_id: str,
        project_id: str,
        slide_number: int,
        template_id: Optional[str] = None,
        model: Optional[str] = None,
    ) -> None:
        if not user_id or not project_id:
            return
        key = _make_channel_key(user_id, project_id)
        now = time.time()
        with self._lock:
            self._snapshots[key] = {
                "status": "streaming",
                "project_id": key[1],
                "slide_number": int(slide_number),
                "template_id": template_id,
                "model": model,
                "buffer": "",
                "seq": 0,
                "started_at": now,
                "updated_at": now,
            }
        self._broadcast(
            key,
            {
                "event": "slide_stream_start",
                "project_id": key[1],
                "slide_number": int(slide_number),
                "template_id": template_id,
                "model": model,
                "timestamp": now,
            },
        )

    def publish_delta(
        self,
        user_id: str,
        project_id: str,
        slide_number: int,
        delta: str,
    ) -> None:
        if not user_id or not project_id or not delta:
            return
        key = _make_channel_key(user_id, project_id)
        now = time.time()
        with self._lock:
            snap = self._snapshots.get(key)
            if snap and snap.get("status") == "streaming" and int(snap.get("slide_number", 0)) == int(slide_number):
                snap["buffer"] += delta
                snap["seq"] = int(snap.get("seq", 0)) + 1
                snap["updated_at"] = now
                seq = snap["seq"]
                buffer_len = len(snap["buffer"])
            else:
                self._snapshots[key] = {
                    "status": "streaming",
                    "project_id": key[1],
                    "slide_number": int(slide_number),
                    "template_id": None,
                    "model": None,
                    "buffer": delta,
                    "seq": 1,
                    "started_at": now,
                    "updated_at": now,
                }
                seq = 1
                buffer_len = len(delta)

        self._broadcast(
            key,
            {
                "event": "slide_stream_delta",
                "project_id": key[1],
                "slide_number": int(slide_number),
                "delta": delta,
                "seq": seq,
                "buffer_len": buffer_len,
                "timestamp": now,
            },
        )

    def publish_complete(
        self,
        user_id: str,
        project_id: str,
        slide_number: int,
        slide_json: Optional[Dict[str, Any]] = None,
        total_chars: int = 0,
        usage: Optional[Dict[str, Any]] = None,
    ) -> None:
        if not user_id or not project_id:
            return
        key = _make_channel_key(user_id, project_id)
        now = time.time()
        with self._lock:
            snap = self._snapshots.get(key)
            if snap:
                snap["status"] = "complete"
                snap["updated_at"] = now
                if not total_chars:
                    total_chars = len(snap.get("buffer", ""))
                snap["buffer"] = ""

        self._broadcast(
            key,
            {
                "event": "slide_stream_complete",
                "project_id": key[1],
                "slide_number": int(slide_number),
                "slide_json": slide_json,
                "total_chars": total_chars,
                "usage": usage or {},
                "timestamp": now,
            },
        )

    def publish_error(
        self,
        user_id: str,
        project_id: str,
        slide_number: int,
        error: str,
    ) -> None:
        if not user_id or not project_id:
            return
        key = _make_channel_key(user_id, project_id)
        now = time.time()
        with self._lock:
            snap = self._snapshots.get(key)
            if snap:
                snap["status"] = "error"
                snap["updated_at"] = now
                snap["buffer"] = ""

        self._broadcast(
            key,
            {
                "event": "slide_stream_error",
                "project_id": key[1],
                "slide_number": int(slide_number),
                "error": str(error),
                "timestamp": now,
            },
        )


# Singleton broker shared across LangGraph workers and FastAPI SSE endpoints
live_stream_broker = LiveSlideStreamBroker()


async def slide_live_event_stream(
    user_id: str,
    project_id: str,
    request: Optional[Request] = None,
    slide_number: Optional[int] = None,
    heartbeat_seconds: float = 15.0,
) -> AsyncIterator[str]:
    """
    Async SSE generator for FastAPI `StreamingResponse`.
    Emits:
      - `connected` immediately on subscribe
      - `slide_stream_start` + `slide_stream_snapshot` if a stream is already in progress
      - `slide_stream_start` / `slide_stream_delta` / `slide_stream_complete` / `slide_stream_error`
      - `: ping` SSE keep-alive comment frames during idle periods
    """
    loop = asyncio.get_running_loop()
    sub = live_stream_broker.subscribe(
        user_id=user_id,
        project_id=project_id,
        loop=loop,
        slide_number=slide_number,
    )

    try:
        # Confirm connection immediately so clients detect active streaming state
        yield format_sse_event(
            "connected",
            {
                "event": "connected",
                "project_id": str(project_id).strip(),
                "slide_number": slide_number,
                "timestamp": time.time(),
            },
        )

        # Replay any active in-progress stream buffer for seamless mid-stream reconnects
        snapshot = live_stream_broker.get_active_snapshot(
            user_id=user_id,
            project_id=project_id,
            slide_number=slide_number,
        )
        if snapshot:
            yield format_sse_event(
                "slide_stream_start",
                {
                    "event": "slide_stream_start",
                    "project_id": snapshot.get("project_id"),
                    "slide_number": snapshot.get("slide_number"),
                    "template_id": snapshot.get("template_id"),
                    "model": snapshot.get("model"),
                    "timestamp": snapshot.get("started_at"),
                },
            )
            if snapshot.get("buffer"):
                yield format_sse_event(
                    "slide_stream_snapshot",
                    {
                        "event": "slide_stream_snapshot",
                        "project_id": snapshot.get("project_id"),
                        "slide_number": snapshot.get("slide_number"),
                        "buffer": snapshot.get("buffer"),
                        "seq": snapshot.get("seq", 0),
                        "timestamp": snapshot.get("updated_at"),
                    },
                )

        while True:
            if request is not None and await request.is_disconnected():
                break

            try:
                payload = await asyncio.wait_for(sub.queue.get(), timeout=heartbeat_seconds)
            except asyncio.TimeoutError:
                if request is not None and await request.is_disconnected():
                    break
                # Standard SSE comment keep-alive (matches OpenRouter keep-alive convention)
                yield ": ping\n\n"
                continue

            event_name = str(payload.get("event") or "message")
            yield format_sse_event(event_name, payload)
    except asyncio.CancelledError:
        pass
    finally:
        live_stream_broker.unsubscribe(user_id=user_id, project_id=project_id, sub=sub)


__all__ = [
    "LiveSlideStreamBroker",
    "live_stream_broker",
    "stream_openrouter_completion",
    "slide_live_event_stream",
    "format_sse_event",
]
