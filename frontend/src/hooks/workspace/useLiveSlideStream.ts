"use client";

import { useEffect, useRef, useState } from "react";
import { API_BASE_URL } from "@/utils/config";
import { fetchWithAuth } from "@/services/apiClient";
import { countJsonLines, parsePartialJson, sanitizePartialSlideSpec } from "@/utils/partialSlideJson";
import type { SlideData, LiveStreamState } from "@/components/workspace/SlidesSidebar";

interface UseLiveSlideStreamParams {
  userId: string;
  projectId: string;
  slides: SlideData[];
  setSlides: React.Dispatch<React.SetStateAction<SlideData[]>>;
  setActiveSlideIndex: React.Dispatch<React.SetStateAction<number>>;
  setIsSlideRefreshing: React.Dispatch<React.SetStateAction<boolean>>;
}

export function useLiveSlideStream({
  userId,
  projectId,
  slides,
  setSlides,
  setActiveSlideIndex,
  setIsSlideRefreshing,
}: UseLiveSlideStreamParams) {
  const [liveStream, setLiveStream] = useState<LiveStreamState>({
    isStreaming: false,
    slideNumber: null,
    partialSpec: null,
    rawChars: 0,
    rawLines: 0,
    componentCount: 0,
    justCompleted: false,
  });
  const slidesRef = useRef<SlideData[]>([]);
  const liveBufferRef = useRef<string>("");
  const liveSlideNumRef = useRef<number | null>(null);
  const liveRafRef = useRef<number | null>(null);
  const lastStreamedSlideRef = useRef<{ slideNumber: number; at: number } | null>(null);
  const completedTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    slidesRef.current = slides;
  }, [slides]);

  // Persistent SSE subscription to /api/workspace/slides/live_stream
  useEffect(() => {
    if (!userId || !projectId) return;

    let cancelled = false;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
    let activeController: AbortController | null = null;
    let retryAttempt = 0;

    const scheduleFlush = () => {
      if (liveRafRef.current !== null) return;
      liveRafRef.current = window.requestAnimationFrame(() => {
        liveRafRef.current = null;
        if (cancelled) return;
        const raw = liveBufferRef.current;
        const targetNum = liveSlideNumRef.current;
        const parsed = parsePartialJson(raw);
        const safeSpec = sanitizePartialSlideSpec(parsed, targetNum ?? undefined);
        const lines = countJsonLines(raw);
        setLiveStream((prev) => ({
          ...prev,
          isStreaming: true,
          slideNumber: targetNum,
          partialSpec: safeSpec ?? prev.partialSpec,
          rawChars: raw.length,
          rawLines: lines,
          componentCount: safeSpec ? safeSpec.components.length : prev.componentCount,
          justCompleted: false,
        }));
      });
    };

    const handleSseEvent = (eventName: string, dataStr: string) => {
      if (!dataStr) return;
      let payload: any;
      try {
        payload = JSON.parse(dataStr);
      } catch {
        return;
      }

      const evt = payload?.event || eventName;

      if (evt === "slide_stream_start") {
        const targetNum = Number(payload.slide_number || 0) || null;
        if (completedTimerRef.current) {
          clearTimeout(completedTimerRef.current);
          completedTimerRef.current = null;
        }
        if (liveRafRef.current !== null) {
          window.cancelAnimationFrame(liveRafRef.current);
          liveRafRef.current = null;
        }
        liveBufferRef.current = "";
        liveSlideNumRef.current = targetNum;

        if (targetNum !== null) {
          const idx = slidesRef.current.findIndex((s) => s.slide_number === targetNum);
          if (idx !== -1) {
            setActiveSlideIndex(idx);
          }
        }

        setIsSlideRefreshing(false);
        setLiveStream({
          isStreaming: true,
          slideNumber: targetNum,
          partialSpec: null,
          rawChars: 0,
          rawLines: 0,
          componentCount: 0,
          justCompleted: false,
        });
      } else if (evt === "slide_stream_snapshot") {
        const targetNum = Number(payload.slide_number || 0) || liveSlideNumRef.current;
        liveSlideNumRef.current = targetNum;
        liveBufferRef.current = typeof payload.buffer === "string" ? payload.buffer : "";
        scheduleFlush();
      } else if (evt === "slide_stream_delta") {
        const targetNum = Number(payload.slide_number || 0) || liveSlideNumRef.current;
        liveSlideNumRef.current = targetNum;
        if (typeof payload.delta === "string" && payload.delta.length > 0) {
          liveBufferRef.current += payload.delta;
          scheduleFlush();
        }
      } else if (evt === "slide_stream_complete") {
        if (liveRafRef.current !== null) {
          window.cancelAnimationFrame(liveRafRef.current);
          liveRafRef.current = null;
        }
        const targetNum = Number(payload.slide_number || 0) || liveSlideNumRef.current;
        const finalJson = payload.slide_json || parsePartialJson(liveBufferRef.current);
        liveBufferRef.current = "";
        liveSlideNumRef.current = null;

        if (targetNum !== null) {
          lastStreamedSlideRef.current = { slideNumber: targetNum, at: Date.now() };
          if (finalJson && typeof finalJson === "object") {
            setSlides((prev) => {
              const idx = prev.findIndex((s) => s.slide_number === targetNum);
              if (idx === -1) return prev;
              const next = [...prev];
              next[idx] = { ...next[idx], json: finalJson };
              return next;
            });
          }
        }

        setIsSlideRefreshing(false);
        setLiveStream({
          isStreaming: false,
          slideNumber: targetNum,
          partialSpec: null,
          rawChars: 0,
          rawLines: 0,
          componentCount: Array.isArray(finalJson?.components) ? finalJson.components.length : 0,
          justCompleted: true,
        });

        if (completedTimerRef.current) clearTimeout(completedTimerRef.current);
        completedTimerRef.current = setTimeout(() => {
          setLiveStream((prev) => (prev.isStreaming ? prev : { ...prev, justCompleted: false }));
        }, 2000);
      } else if (evt === "slide_stream_error") {
        if (liveRafRef.current !== null) {
          window.cancelAnimationFrame(liveRafRef.current);
          liveRafRef.current = null;
        }
        liveBufferRef.current = "";
        liveSlideNumRef.current = null;
        setLiveStream({
          isStreaming: false,
          slideNumber: null,
          partialSpec: null,
          rawChars: 0,
          rawLines: 0,
          componentCount: 0,
          justCompleted: false,
        });
      }
    };

    const connect = async () => {
      if (cancelled) return;
      const controller = new AbortController();
      activeController = controller;

      try {
        const streamUrl = `${API_BASE_URL}/api/workspace/slides/live_stream?user_id=${encodeURIComponent(
          userId
        )}&project_id=${encodeURIComponent(projectId)}`;

        const res = await fetchWithAuth(streamUrl, {
          method: "GET",
          headers: { Accept: "text/event-stream" },
          signal: controller.signal,
        });

        if (!res.ok || !res.body) {
          throw new Error(`Live stream HTTP ${res.status}`);
        }

        retryAttempt = 0;
        const reader = res.body.getReader();
        const decoder = new TextDecoder("utf-8");
        let sseBuffer = "";

        while (!cancelled) {
          const { value, done } = await reader.read();
          if (done) break;

          sseBuffer += decoder.decode(value, { stream: true });
          // Normalize CRLF to LF for robust SSE frame splitting
          sseBuffer = sseBuffer.replace(/\r\n/g, "\n");

          let boundaryIdx = sseBuffer.indexOf("\n\n");
          while (boundaryIdx !== -1) {
            const rawFrame = sseBuffer.slice(0, boundaryIdx);
            sseBuffer = sseBuffer.slice(boundaryIdx + 2);

            if (rawFrame.trim()) {
              let eventName = "message";
              const dataLines: string[] = [];

              for (const line of rawFrame.split("\n")) {
                if (!line || line.startsWith(":")) continue; // skip keep-alive pings
                if (line.startsWith("event:")) {
                  eventName = line.slice(6).trim();
                } else if (line.startsWith("data:")) {
                  dataLines.push(line.slice(5).trimStart());
                }
              }

              if (dataLines.length > 0) {
                handleSseEvent(eventName, dataLines.join("\n"));
              }
            }

            boundaryIdx = sseBuffer.indexOf("\n\n");
          }
        }
      } catch (err: any) {
        if (cancelled || err?.name === "AbortError") return;
      } finally {
        if (!cancelled) {
          const delay = Math.min(8000, 1000 * Math.pow(2, retryAttempt));
          retryAttempt += 1;
          reconnectTimer = setTimeout(connect, delay);
        }
      }
    };

    connect();

    return () => {
      cancelled = true;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      if (completedTimerRef.current) clearTimeout(completedTimerRef.current);
      if (liveRafRef.current !== null) {
        window.cancelAnimationFrame(liveRafRef.current);
        liveRafRef.current = null;
      }
      if (activeController) activeController.abort();
    };
  }, [userId, projectId]);

  return { liveStream, lastStreamedSlideRef };
}
