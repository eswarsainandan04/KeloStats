"""
Live Slide JSON Streaming Service (Responses API SSE + In-Memory Pub/Sub Broker)
================================================================================

Streams Responses API SSE events (`response.output_text.delta`,
`response.output_text.done`, `response.completed`, `response.incomplete`,
`response.failed`) directly to connected frontend clients through an
in-memory thread-safe pub/sub broker.
"""

from __future__ import annotations

import asyncio
import json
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


def stream_responses_api(
    endpoint_url: str,
    api_key: str,
    model: str,
    input_text: str,
    temperature: Optional[float] = None,
    max_output_tokens: Optional[int] = None,
    reasoning: Optional[Dict[str, Any]] = None,
    on_chunk: Optional[Callable[[str], None]] = None,
    timeout_seconds: float = 120.0,
) -> Tuple[str, Dict[str, Any]]:
    """
    Streams a Responses API call over SSE from the configured endpoint URL.

    Emits incremental text deltas from `response.output_text.delta` events
    and terminates on `response.completed`, `response.incomplete`, or `response.failed`.
    """
    if not endpoint_url:
        raise ValueError("Endpoint URL is not configured for live streaming.")
    if not api_key:
        raise ValueError("API key is not configured for live streaming.")
    if not model:
        raise ValueError("Model name is not configured for live streaming.")

    headers: Dict[str, str] = {
        "Authorization": f"Bearer {api_key}",
        "Content-Type": "application/json",
        "Accept": "text/event-stream",
    }

    payload: Dict[str, Any] = {
        "model": model,
        "input": input_text,
        "stream": True,
    }
    if temperature is not None:
        payload["temperature"] = temperature
    if max_output_tokens is not None:
        payload["max_output_tokens"] = max_output_tokens
    if reasoning is not None:
        payload["reasoning"] = reasoning

    timeout = httpx.Timeout(
        connect=15.0,
        read=timeout_seconds,
        write=30.0,
        pool=15.0,
    )

    chunks: List[str] = []
    usage: Dict[str, Any] = {}
    current_event: Optional[str] = None

    with httpx.Client(timeout=timeout) as client:
        with client.stream("POST", endpoint_url, headers=headers, json=payload) as response:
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
                raise RuntimeError(f"Streaming API Error [{response.status_code}]: {err_msg}")

            for line in response.iter_lines():
                if not line:
                    current_event = None
                    continue

                stripped = line.strip()
                if not stripped or stripped.startswith(":"):
                    continue

                if stripped.startswith("event:"):
                    current_event = stripped[6:].strip()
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
                    continue

                event_type = str(event_obj.get("type") or current_event or "")

                if event_type in ("response.failed", "error"):
                    err_obj = event_obj.get("error") or (
                        (event_obj.get("response") or {}).get("error")
                    )
                    if isinstance(err_obj, dict):
                        code = err_obj.get("code", "unknown")
                        message = err_obj.get("message", "Unknown streaming error")
                        raise RuntimeError(f"Mid-stream Error [{code}]: {message}")
                    raise RuntimeError(f"Mid-stream Error: {err_obj or event_obj}")

                if event_type == "response.output_text.delta":
                    delta_text = event_obj.get("delta")
                    if delta_text:
                        chunks.append(delta_text)
                        if on_chunk is not None:
                            try:
                                on_chunk(delta_text)
                            except Exception as cb_err:
                                print(f"[!] [live_streaming] on_chunk callback warning: {cb_err}")
                elif event_type == "response.output_text.done":
                    if not chunks and event_obj.get("text"):
                        done_text = str(event_obj["text"])
                        chunks.append(done_text)
                        if on_chunk is not None:
                            try:
                                on_chunk(done_text)
                            except Exception as cb_err:
                                print(f"[!] [live_streaming] on_chunk callback warning: {cb_err}")
                elif event_type in ("response.completed", "response.incomplete"):
                    resp_obj = event_obj.get("response") or {}
                    raw_usage = resp_obj.get("usage")
                    if isinstance(raw_usage, dict) and raw_usage:
                        input_tokens = raw_usage.get("input_tokens") or raw_usage.get("prompt_tokens") or 0
                        output_tokens = raw_usage.get("output_tokens") or raw_usage.get("completion_tokens") or 0
                        total_tokens = raw_usage.get("total_tokens") or (input_tokens + output_tokens)
                        usage = {
                            "input_tokens": input_tokens,
                            "output_tokens": output_tokens,
                            "prompt_tokens": input_tokens,
                            "completion_tokens": output_tokens,
                            "total_tokens": total_tokens,
                        }
                    break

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
        yield format_sse_event(
            "connected",
            {
                "event": "connected",
                "project_id": str(project_id).strip(),
                "slide_number": slide_number,
                "timestamp": time.time(),
            },
        )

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
    "stream_responses_api",
    "slide_live_event_stream",
    "format_sse_event",
]
