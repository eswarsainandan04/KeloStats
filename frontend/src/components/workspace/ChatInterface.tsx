"use client";

import React, { useState, useEffect, useRef } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { FaGear } from "react-icons/fa6";
import { API_BASE_URL } from "@/utils/config";
import { fetchWithAuth, getStoredUserId } from "@/services/apiClient";
import { resolveUserId } from "@/utils/formatters";

interface WorkflowStep {
  id: string;
  label: string;
  icon: "thinking" | "table" | "search" | "database" | "document" | "web" | "layout" | "slide" | "sparkles" | "check" | "slides";
  status: "running" | "done";
  sql?: string | null;
}

interface ChatMessage {
  id: string;
  sender: "ai" | "user";
  text: string;
  timestamp: string;
  decision?: string | null;
  generated_sql?: string | null;
  slide_number?: number | null;
  source?: string | null;
  steps?: WorkflowStep[];
  isStreaming?: boolean;
}

interface ChatInterfaceProps {
  projectId?: string;
  userId?: string;
  databaseId?: string;
  databaseDisplayName?: string;
  collectionId?: string;
  collectionDisplayName?: string;
  source?: "database" | "documents" | "research";
  slideNumber?: number;
  totalSlides?: number;
  onSelectSlide?: (slideNum: number) => void;
  onSlideRefreshRequired?: (targetSlideNumber?: number) => void;
  onClose?: () => void;
  isExpanded?: boolean;
  onToggleExpand?: () => void;
}

export default function ChatInterface({
  projectId,
  userId,
  databaseId,
  databaseDisplayName,
  collectionId,
  collectionDisplayName,
  source,
  slideNumber,
  totalSlides,
  onSelectSlide,
  onSlideRefreshRequired,
  onClose,
  isExpanded,
  onToggleExpand,
}: ChatInterfaceProps) {
  const [resolvedDbId, setResolvedDbId] = useState<string>(databaseId || "");
  const [resolvedCollectionId, setResolvedCollectionId] = useState<string>(collectionId || "");
  const [dbDisplayName, setDbDisplayName] = useState<string>(databaseDisplayName || "");
  const [colDisplayName, setColDisplayName] = useState<string>(collectionDisplayName || "");

  // Strictly "database", "documents", "research", or "" (unselected on new projects)
  const [currentSource, setCurrentSource] = useState<"database" | "documents" | "research" | "">(
    source === "research"
      ? "research"
      : source === "documents" && (collectionId || "").trim()
      ? "documents"
      : (databaseId || "").trim()
      ? "database"
      : (collectionId || "").trim()
      ? "documents"
      : ""
  );

  // Chatting stays completely blocked until a source is explicitly selected
  const hasSelectedSource =
    currentSource === "research" ||
    (currentSource === "database" && Boolean(resolvedDbId.trim())) ||
    (currentSource === "documents" && Boolean(resolvedCollectionId.trim()));
  const [availableDbs, setAvailableDbs] = useState<any[]>([]);
  const [availableCollections, setAvailableCollections] = useState<any[]>([]);
  const [loadingSources, setLoadingSources] = useState(false);

  const [isSourceModalOpen, setIsSourceModalOpen] = useState(false);
  const [sourcePickerModal, setSourcePickerModal] = useState<"databases" | "documents" | null>(null);
  const [sourcePickerSearch, setSourcePickerSearch] = useState("");
  const [sourcePickerSort, setSourcePickerSort] = useState<"newest" | "oldest">("newest");
  const [isUpdatingSource, setIsUpdatingSource] = useState(false);

  // Response / Request Mode: "agent" | "ask" (VS Code Copilot / Perplexity style)
  const [requestMode, setRequestMode] = useState<"ask" | "agent">("agent");
  const [isModeModalOpen, setIsModeModalOpen] = useState(false);
  const [isUpdatingMode, setIsUpdatingMode] = useState(false);

  // Claude-style Thinking & SQL disclosure state per message/step
  const [expandedThinkingIds, setExpandedThinkingIds] = useState<Record<string, boolean>>({});
  const [expandedSqlStepIds, setExpandedSqlStepIds] = useState<Record<string, boolean>>({});
  const [isDeleteChatModalOpen, setIsDeleteChatModalOpen] = useState(false);
  const [isDeletingChat, setIsDeletingChat] = useState(false);
  const [deleteChatError, setDeleteChatError] = useState<string | null>(null);
  const streamAbortRef = useRef<AbortController | null>(null);
  const activeAiMsgIdRef = useRef<string | null>(null);

  useEffect(() => {
    return () => {
      streamAbortRef.current?.abort();
    };
  }, []);

  const toggleThinking = (msgId: string) => {
    setExpandedThinkingIds((prev) => ({ ...prev, [msgId]: !prev[msgId] }));
  };

  const toggleSqlStep = (stepKey: string) => {
    setExpandedSqlStepIds((prev) => ({ ...prev, [stepKey]: !prev[stepKey] }));
  };

  useEffect(() => {
    setResolvedDbId(databaseId || "");
  }, [databaseId]);

  useEffect(() => {
    setResolvedCollectionId(collectionId || "");
  }, [collectionId]);

  useEffect(() => {
    if (collectionDisplayName && collectionDisplayName.trim() && collectionDisplayName.toLowerCase() !== "collection") {
      setColDisplayName(collectionDisplayName.trim());
    }
  }, [collectionDisplayName]);

  useEffect(() => {
    if (source === "research") {
      setCurrentSource("research");
    } else if (source === "documents" && (collectionId || "").trim()) {
      setCurrentSource("documents");
    } else if (source === "database" && (databaseId || "").trim()) {
      setCurrentSource("database");
    }
  }, [source, databaseId, collectionId]);

  useEffect(() => {
    if (!sourcePickerModal && !isDeleteChatModalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (sourcePickerModal) setSourcePickerModal(null);
        if (isDeleteChatModalOpen && !isDeletingChat) setIsDeleteChatModalOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [sourcePickerModal, isDeleteChatModalOpen, isDeletingChat]);

  const getEffectiveUserId = () => resolveUserId(userId, getStoredUserId());
  const effectiveUserId = getEffectiveUserId();

  // Load user's connected databases and collections for source selector
  useEffect(() => {
    if (!effectiveUserId) return;
    let isMounted = true;
    const fetchSourcesList = async () => {
      setLoadingSources(true);
      try {
        const [dbRes, colRes] = await Promise.all([
          fetchWithAuth(`${API_BASE_URL}/api/databases/database_info?user_id=${effectiveUserId}`),
          fetchWithAuth(`${API_BASE_URL}/api/documents/collections?user_id=${effectiveUserId}`)
        ]);
        if (dbRes.ok && isMounted) {
          const dbData = await dbRes.json();
          setAvailableDbs(Array.isArray(dbData.databases) ? dbData.databases : (Array.isArray(dbData) ? dbData : []));
        }
        if (colRes.ok && isMounted) {
          const colData = await colRes.json();
          setAvailableCollections(Array.isArray(colData.collections) ? colData.collections : []);
        }
      } catch (err) {
        console.error("Failed to load databases and collections for source selector:", err);
      } finally {
        if (isMounted) setLoadingSources(false);
      }
    };
    fetchSourcesList();
    return () => {
      isMounted = false;
    };
  }, [effectiveUserId]);

  // Select a Database -> updates state, saves database_id and erases collection_id in DB
  const handleSelectDatabase = async (db: any) => {
    setIsSourceModalOpen(false);
    setSourcePickerModal(null);
    const newDbId = db.db_id;
    const newDbName = db.display_name || db.database_name || db.service_name || "Database";

    setResolvedDbId(newDbId);
    setDbDisplayName(newDbName);
    // Erase collection
    setResolvedCollectionId("");
    setColDisplayName("");
    setCurrentSource("database");

    if (projectId) {
      try {
        setIsUpdatingSource(true);
        await fetchWithAuth(`${API_BASE_URL}/api/workspace/update_source`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            project_id: projectId,
            user_id: effectiveUserId,
            source: "database",
            database_id: newDbId,
            collection_id: null,
          }),
        });
      } catch (err) {
        console.error("Failed to update workspace to database source:", err);
      } finally {
        setIsUpdatingSource(false);
      }
    }
  };

  // Select a Document Collection -> updates state, saves collection_id and erases database_id in DB
  const handleSelectCollection = async (col: any) => {
    setIsSourceModalOpen(false);
    setSourcePickerModal(null);
    const newColId = col.collection_id;
    const newColName = col.display_name || "Collection";

    setResolvedCollectionId(newColId);
    setColDisplayName(newColName);
    // Erase database
    setResolvedDbId("");
    setDbDisplayName("");
    setCurrentSource("documents");

    if (projectId) {
      try {
        setIsUpdatingSource(true);
        await fetchWithAuth(`${API_BASE_URL}/api/workspace/update_source`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            project_id: projectId,
            user_id: effectiveUserId,
            source: "documents",
            database_id: null,
            collection_id: newColId,
          }),
        });
      } catch (err) {
        console.error("Failed to update workspace to documents source:", err);
      } finally {
        setIsUpdatingSource(false);
      }
    }
  };

  // Select Web Research -> updates state & clears database_id / collection_id in DB
  const handleSelectResearch = async () => {
    setIsSourceModalOpen(false);
    setSourcePickerModal(null);
    setResolvedDbId("");
    setDbDisplayName("");
    setResolvedCollectionId("");
    setColDisplayName("");
    setCurrentSource("research");

    if (projectId) {
      try {
        setIsUpdatingSource(true);
        await fetchWithAuth(`${API_BASE_URL}/api/workspace/update_source`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            project_id: projectId,
            user_id: effectiveUserId,
            source: "research",
            database_id: null,
            collection_id: null,
          }),
        });
      } catch (err) {
        console.error("Failed to update workspace to research source:", err);
      } finally {
        setIsUpdatingSource(false);
      }
    }
  };

  // Select Response/Request Mode ("agent" | "ask") -> updates state & saves to workspace table
  const handleSelectMode = async (mode: "ask" | "agent") => {
    setIsModeModalOpen(false);
    setRequestMode(mode);

    if (projectId) {
      try {
        setIsUpdatingMode(true);
        await fetchWithAuth(`${API_BASE_URL}/api/workspace/update_request_mode`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            project_id: projectId,
            user_id: effectiveUserId,
            request_mode: mode,
          }),
        });
      } catch (err) {
        console.error("Failed to update workspace mode:", err);
      } finally {
        setIsUpdatingMode(false);
      }
    }
  };

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [inputValue, setInputValue] = useState("");
  const [isTyping, setIsTyping] = useState(false);

  // Dynamically resolve workspace source IDs and display names
  useEffect(() => {
    if (databaseDisplayName && databaseDisplayName.trim() && databaseDisplayName.toLowerCase() !== "database") {
      setDbDisplayName(databaseDisplayName.trim());
    }

    if (!effectiveUserId) return;

    let isMounted = true;
    const resolveSourceMetadata = async () => {
      let targetDbId = (databaseId || "").trim();
      let targetColId = (collectionId || "").trim();
      let resolvedDbName =
        databaseDisplayName && databaseDisplayName.trim() && databaseDisplayName.trim().toLowerCase() !== "database"
          ? databaseDisplayName.trim()
          : "";
      let resolvedColName =
        collectionDisplayName && collectionDisplayName.trim() && collectionDisplayName.trim().toLowerCase() !== "collection"
          ? collectionDisplayName.trim()
          : "";

      try {
        // 1. Check workspace projects list for authoritative database_id, collection_id, and display names
        if (projectId && projectId !== "project_default") {
          const wsRes = await fetchWithAuth(`${API_BASE_URL}/api/workspace/list?user_id=${effectiveUserId}`);
          if (wsRes.ok && isMounted) {
            const wsData = await wsRes.json();
            const wsList = wsData.workspaces || [];
            const matchedWs = wsList.find((w: any) => w.project_id === projectId);
            if (matchedWs) {
              targetDbId = (matchedWs.database_id || "").trim();
              targetColId = (matchedWs.collection_id || "").trim();
              setResolvedDbId(targetDbId);
              setResolvedCollectionId(targetColId);

              const wsDbName = matchedWs.database_display_name || matchedWs.database_name;
              if (wsDbName && String(wsDbName).trim()) {
                resolvedDbName = String(wsDbName).trim();
                setDbDisplayName(resolvedDbName);
              }

              const wsColName = matchedWs.collection_display_name;
              if (wsColName && String(wsColName).trim()) {
                resolvedColName = String(wsColName).trim();
                setColDisplayName(resolvedColName);
              }

              const wsMode = (matchedWs.response_mode || matchedWs.request_mode || "").toLowerCase().trim();
              if (wsMode === "ask" || wsMode === "agent") {
                setRequestMode(wsMode as "ask" | "agent");
              }

              if (matchedWs.source === "research") {
                setCurrentSource("research");
              } else if (matchedWs.source === "documents" && targetColId) {
                setCurrentSource("documents");
              } else if (!targetDbId && targetColId) {
                setCurrentSource("documents");
              } else if (targetDbId) {
                setCurrentSource("database");
              } else {
                setCurrentSource("");
              }
            }
          }
        }

        // 2. Fallback: look up matching database display name ONLY if a database is attached
        if (targetDbId && !resolvedDbName && isMounted) {
          const dbRes = await fetchWithAuth(`${API_BASE_URL}/api/databases/database_info?user_id=${effectiveUserId}`);
          if (dbRes.ok && isMounted) {
            const dbData = await dbRes.json();
            const dbList = Array.isArray(dbData.databases) ? dbData.databases : (Array.isArray(dbData) ? dbData : []);
            const matched = dbList.find((d: any) => d.db_id === targetDbId);
            if (matched) {
              const name = matched.display_name || matched.database_name || matched.service_name;
              if (name) {
                setDbDisplayName(String(name).trim());
              }
            }
          }
        }

        // 3. Fallback: look up matching collection display name ONLY if a collection is attached
        if (targetColId && !resolvedColName && isMounted) {
          const colRes = await fetchWithAuth(`${API_BASE_URL}/api/documents/collections?user_id=${effectiveUserId}`);
          if (colRes.ok && isMounted) {
            const colData = await colRes.json();
            const colList = Array.isArray(colData.collections) ? colData.collections : [];
            const matched = colList.find((c: any) => c.collection_id === targetColId);
            if (matched?.display_name) {
              setColDisplayName(String(matched.display_name).trim());
            }
          }
        }
      } catch (err) {
        console.warn("Could not load workspace source metadata:", err);
      }
    };

    resolveSourceMetadata();
    return () => {
      isMounted = false;
    };
  }, [databaseDisplayName, collectionDisplayName, effectiveUserId, databaseId, collectionId, projectId]);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // Auto-resize textarea up to 4 lines (~96px) and enable sleek scrollbar beyond that
  useEffect(() => {
    const textarea = textareaRef.current;
    if (!textarea) return;
    textarea.style.height = "auto";
    const maxHeight = 96; // ~4 lines @ 20px line-height + padding
    const nextHeight = Math.min(textarea.scrollHeight, maxHeight);
    textarea.style.height = `${nextHeight}px`;
    textarea.style.overflowY = textarea.scrollHeight > maxHeight ? "auto" : "hidden";
  }, [inputValue]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter") {
      if (e.shiftKey) {
        // Shift + Enter: allow native newline up to 4 lines
        return;
      }
      // Enter without Shift: submit only when a source is selected
      e.preventDefault();
      if (inputValue.trim() && !isTyping && hasSelectedSource) {
        handleSendMessage();
      }
    }
  };

  const defaultWelcomeMessage: ChatMessage = {
    id: "welcome-1",
    sender: "ai",
    text: "👋 Hi! I'm your KeloStats Copilot. Ask me questions about your connected database metrics, or command me to generate presentation slides (e.g., 'What is total sales by category?' or 'Generate a slide on total sales').",
    timestamp: "Just now",
  };

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  // 1. Fetch chat history when projectId is available
  useEffect(() => {
    if (!projectId || projectId === "project_default") {
      setMessages([]);
      return;
    }

    let isMounted = true;
    const fetchHistory = async () => {
      setLoadingHistory(true);
      try {
        const res = await fetchWithAuth(`${API_BASE_URL}/api/workspace/chat/${projectId}`);
        if (res.ok) {
          const data = await res.json();
          const loadedMessages: ChatMessage[] = (data.messages || []).map((m: any) => {
            let msgText = m.text || "";
            // Clean up any raw slide markup stored in history so it doesn't clutter chat
            if (msgText.includes("<svg")) {
              msgText = "✨ I've designed and updated your presentation slide based on your data insights.";
            }
            const slideMatch = m.sender !== "user" ? msgText.match(/I've (?:designed|updated) Slide (\d+)/i) : null;
            let inferredDecision: string | null = null;
            let inferredSlideNum: number | null = null;
            let inferredSource: string | null = null;
            if (slideMatch) {
              inferredDecision = "agent";
              inferredSlideNum = parseInt(slideMatch[1], 10);
              if (/web research/i.test(msgText)) inferredSource = "research";
              else if (/documents/i.test(msgText)) inferredSource = "documents";
              else if (/design instructions/i.test(msgText)) inferredSource = "edit";
              else inferredSource = "database";
            }
            return {
              id: m.id || String(Math.random()),
              sender: m.sender === "user" ? "user" : "ai",
              text: msgText,
              timestamp: m.timestamp || "Recently",
              decision: inferredDecision,
              slide_number: inferredSlideNum,
              source: inferredSource,
            };
          });

          if (isMounted) {
            if (loadedMessages.length > 0) {
              setMessages(loadedMessages);
            } else {
              setMessages([]);
            }
          }
        } else {
          if (isMounted) setMessages([]);
        }
      } catch (err) {
        console.warn("Could not load chat history:", err);
        if (isMounted) setMessages([]);
      } finally {
        if (isMounted) setLoadingHistory(false);
      }
    };

    fetchHistory();

    return () => {
      isMounted = false;
    };
  }, [projectId]);

  useEffect(() => {
    scrollToBottom();
  }, [messages, isTyping]);

  const handleStopWorkflow = () => {
    const activeId = activeAiMsgIdRef.current;
    if (streamAbortRef.current) {
      streamAbortRef.current.abort();
      streamAbortRef.current = null;
    }
    if (activeId) {
      setMessages((prev) =>
        prev.map((m) => {
          if (m.id !== activeId) return m;
          const finalizedSteps = (m.steps || []).map((s) => ({ ...s, status: "done" as const }));
          return {
            ...m,
            isStreaming: false,
            text: m.text ? m.text : "Stopped.",
            steps: finalizedSteps,
            timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
          };
        })
      );
      activeAiMsgIdRef.current = null;
    }
    setIsTyping(false);
  };

  const handleDeleteChatHistory = async () => {
    if (isDeletingChat) return;
    setDeleteChatError(null);

    if (!projectId || projectId === "project_default") {
      setMessages([]);
      setExpandedThinkingIds({});
      setExpandedSqlStepIds({});
      setIsDeleteChatModalOpen(false);
      return;
    }

    setIsDeletingChat(true);
    try {
      const res = await fetchWithAuth(`${API_BASE_URL}/api/workspace/chat/${projectId}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.detail || "Failed to delete chat history.");
      }
      setMessages([]);
      setExpandedThinkingIds({});
      setExpandedSqlStepIds({});
      setIsDeleteChatModalOpen(false);
    } catch (err: any) {
      setDeleteChatError(err?.message || "Failed to delete chat history.");
    } finally {
      setIsDeletingChat(false);
    }
  };

  // 2. Handle Send Message -> POST /api/workflow/query/stream (live Thinking + streaming response)
  const handleSendMessage = async (textToSend?: string) => {
    const query = (textToSend || inputValue).trim();
    if (!query || isTyping || !hasSelectedSource) return;

    streamAbortRef.current?.abort();
    const controller = new AbortController();
    streamAbortRef.current = controller;

    const userMsgId = Date.now().toString();
    const aiMsgId = (Date.now() + 1).toString();
    activeAiMsgIdRef.current = aiMsgId;
    const nowTime = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

    const userMsg: ChatMessage = {
      id: userMsgId,
      sender: "user",
      text: query,
      timestamp: nowTime,
    };

    const initialAiMsg: ChatMessage = {
      id: aiMsgId,
      sender: "ai",
      text: "",
      timestamp: nowTime,
      isStreaming: true,
      steps: [
        {
          id: "understanding",
          label: "Understanding your request",
          icon: "thinking",
          status: "running",
        },
      ],
    };

    setMessages((prev) => [...prev, userMsg, initialAiMsg]);
    setInputValue("");
    setIsTyping(true);

    const targetSlideNumber = slideNumber && slideNumber > 0 ? slideNumber : 1;
    const targetFilename = `slide_${String(targetSlideNumber).padStart(2, "0")}.svg`;

    const sanitizeOutput = (txt: string) => {
      if (
        !txt ||
        txt.includes("LLM API Error") ||
        txt.includes("Rate limit") ||
        txt.includes("tokens per minute") ||
        txt.includes("execution failed")
      ) {
        return "Sorry, I cant help you rght now";
      }
      return txt;
    };

    try {
      const response = await fetchWithAuth(`${API_BASE_URL}/api/workflow/query/stream`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        signal: controller.signal,
        body: JSON.stringify({
          user_query: query,
          database_id: currentSource === "database" ? (resolvedDbId || undefined) : undefined,
          collection_id: currentSource === "documents" ? (resolvedCollectionId || undefined) : undefined,
          project_id: projectId || undefined,
          user_id: effectiveUserId || undefined,
          source: currentSource,
          request_mode: requestMode,
          slide_number: targetSlideNumber,
          slide_filename: targetFilename,
        }),
      });

      if (!response.ok || !response.body) {
        throw new Error(`Stream request failed (${response.status})`);
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder("utf-8");
      let sseBuffer = "";

      const handleSseBlock = (block: string) => {
        const lines = block.split(/\r?\n/);
        let eventName = "message";
        const dataLines: string[] = [];
        for (const line of lines) {
          if (line.startsWith("event:")) {
            eventName = line.slice(6).trim();
          } else if (line.startsWith("data:")) {
            dataLines.push(line.slice(5).trim());
          }
        }
        if (dataLines.length === 0) return;

        let parsed: any = null;
        try {
          parsed = JSON.parse(dataLines.join("\n"));
        } catch {
          return;
        }

        if (eventName === "step" && parsed?.step) {
          const incoming: WorkflowStep = parsed.step;
          setMessages((prev) =>
            prev.map((m) => {
              if (m.id !== aiMsgId) return m;
              const existing = (m.steps || []).map((s) =>
                s.status === "running" && s.id !== incoming.id ? { ...s, status: "done" as const } : s
              );
              const idx = existing.findIndex((s) => s.id === incoming.id);
              const nextSteps =
                idx >= 0
                  ? existing.map((s, i) => (i === idx ? incoming : s))
                  : [...existing, incoming];
              return { ...m, steps: nextSteps };
            })
          );
        } else if (eventName === "text_delta" && typeof parsed?.delta === "string") {
          setMessages((prev) =>
            prev.map((m) => (m.id === aiMsgId ? { ...m, text: (m.text || "") + parsed.delta } : m))
          );
        } else if (eventName === "done") {
          const generatedSlideNum = parsed?.slide_number || targetSlideNumber;
          const decisionVal = parsed?.decision || null;
          let replyText = "";
          if (decisionVal === "agent") {
            replyText =
              parsed?.output && !String(parsed.output).includes("<svg")
                ? String(parsed.output)
                : `Slide ${generatedSlideNum} is ready on your canvas.`;
            if (onSlideRefreshRequired) {
              onSlideRefreshRequired(generatedSlideNum);
            }
          } else {
            replyText = parsed?.output || "Query processed successfully.";
          }
          replyText = sanitizeOutput(replyText);

          setMessages((prev) =>
            prev.map((m) => {
              if (m.id !== aiMsgId) return m;
              const finalizedSteps = (m.steps || []).map((s) => ({ ...s, status: "done" as const }));
              return {
                ...m,
                text: replyText,
                timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
                decision: decisionVal,
                generated_sql: parsed?.generated_sql || null,
                slide_number: generatedSlideNum,
                source: parsed?.source || currentSource,
                steps: finalizedSteps,
                isStreaming: false,
              };
            })
          );
        }
      };

      while (true) {
        if (controller.signal.aborted) {
          await reader.cancel().catch(() => {});
          break;
        }
        const { done, value } = await reader.read();
        if (done) break;
        sseBuffer += decoder.decode(value, { stream: true });
        const blocks = sseBuffer.split(/\r?\n\r?\n/);
        sseBuffer = blocks.pop() || "";
        for (const blk of blocks) {
          if (blk.trim()) handleSseBlock(blk);
        }
      }
      if (!controller.signal.aborted && sseBuffer.trim()) {
        handleSseBlock(sseBuffer);
      }

      // Ensure streaming flag is cleared cleanly
      setMessages((prev) =>
        prev.map((m) =>
          m.id === aiMsgId && m.isStreaming
            ? {
                ...m,
                isStreaming: false,
                text: controller.signal.aborted ? (m.text || "Stopped.") : (m.text || "Sorry, I cant help you rght now"),
                steps: (m.steps || []).map((s) => ({ ...s, status: "done" as const })),
              }
            : m
        )
      );
    } catch (err: any) {
      const wasAborted = controller.signal.aborted || err?.name === "AbortError";
      setMessages((prev) =>
        prev.map((m) =>
          m.id === aiMsgId
            ? {
                ...m,
                isStreaming: false,
                text: wasAborted ? (m.text || "Stopped.") : "Sorry, I cant help you rght now",
                timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
                steps: (m.steps || []).map((s) => ({ ...s, status: "done" as const })),
              }
            : m
        )
      );
    } finally {
      if (streamAbortRef.current === controller) {
        streamAbortRef.current = null;
      }
      if (activeAiMsgIdRef.current === aiMsgId) {
        activeAiMsgIdRef.current = null;
      }
      setIsTyping(false);
    }
  };

  return (
    <div className="h-full flex flex-col bg-white">
      {/* Sleek Copilot Top Bar with Stretch & Close Controls */}
      <div className="h-11 border-b border-slate-200 flex items-center justify-between px-3.5 shrink-0 bg-white select-none">
        <div className="flex items-center gap-2 overflow-hidden">
          <div className="w-6 h-6 rounded-md bg-gradient-to-tr from-[#FF5148] to-orange-400 text-white flex items-center justify-center shadow-2xs shrink-0">
            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
            </svg>
          </div>
          <span className="text-xs font-bold text-slate-800 tracking-tight shrink-0">Copilot</span>
        </div>

        <div className="flex items-center gap-1 text-slate-400">
          {/* Delete Chat History Icon Button */}
          <button
            type="button"
            disabled={isTyping || isDeletingChat}
            onClick={() => {
              setDeleteChatError(null);
              setIsDeleteChatModalOpen(true);
            }}
            title={isTyping ? "Wait for response to finish before clearing chat" : "Delete chat history"}
            aria-label="Delete chat history"
            className="p-1.5 rounded-lg hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={1.9}
                d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
              />
            </svg>
          </button>

          {/* Stretch / Expand Toggle */}
          {onToggleExpand && (
            <button
              type="button"
              onClick={onToggleExpand}
              title={isExpanded ? "Restore standard width" : "Stretch chat width"}
              className="p-1.5 rounded-lg hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
            >
              {isExpanded ? (
                /* Collapse / Narrow width icon */
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                </svg>
              ) : (
                /* Stretch / Widen icon */
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                </svg>
              )}
            </button>
          )}

          {/* Close Panel Button */}
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              title="Close chat panel"
              className="p-1.5 rounded-lg hover:text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          )}
        </div>
      </div>

      {/* Messages Scroll Area */}
      <div className="flex-1 p-4 overflow-y-auto space-y-4 text-xs custom-chat-scrollbar">
        {loadingHistory ? (
          <div className="flex items-center justify-center h-24 text-slate-400 text-xs">
            <svg className="w-4 h-4 animate-spin mr-2 text-[#FF5148]" fill="none" viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8z" />
            </svg>
            Loading conversation history...
          </div>
        ) : messages.length === 0 ? (
          !hasSelectedSource ? (
            <div className="h-full flex items-center justify-center p-4">
              <div className="w-full max-w-[260px] rounded-xl border border-slate-200 bg-slate-50/70 p-4 text-center">
                <p className="text-xs font-semibold text-slate-800">Select a source to start chatting</p>
                <p className="text-[11px] text-slate-500 mt-1 leading-relaxed">
                  Choose a database, document collection, or research source to activate Copilot.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setIsModeModalOpen(false);
                    setIsSourceModalOpen(true);
                  }}
                  className="mt-3 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-[11px] font-medium transition-colors cursor-pointer"
                >
                  <span>Select source</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="flex flex-col items-start">
              <div className="max-w-[92%] text-slate-800 text-xs leading-relaxed">
                <ReactMarkdown remarkPlugins={[remarkGfm]}>{defaultWelcomeMessage.text}</ReactMarkdown>
              </div>
            </div>
          )
        ) : (
          messages.map((msg) => {
            const isAi = msg.sender === "ai";
            const hasSteps = Boolean(msg.steps && msg.steps.length > 0);
            const isThinkingExpanded = Boolean(expandedThinkingIds[msg.id]);
            const isAgentSlide =
              isAi &&
              !msg.isStreaming &&
              msg.decision === "agent" &&
              Boolean(msg.slide_number || /Slide \d+/i.test(msg.text || ""));
            const resolvedSlideNum =
              msg.slide_number ||
              (() => {
                const m = (msg.text || "").match(/Slide (\d+)/i);
                return m ? parseInt(m[1], 10) : 1;
              })();

            const renderStepIcon = (step: WorkflowStep) => {
              if (step.status === "running") {
                return (
                  <svg className="w-3.5 h-3.5 animate-spin text-[#FF5148] shrink-0" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3.5" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8z" />
                  </svg>
                );
              }
              switch (step.icon) {
                case "table":
                  return (
                    <svg className="w-3.5 h-3.5 text-slate-500 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <rect x="3" y="4" width="18" height="16" rx="2" strokeWidth={1.8} />
                      <path strokeLinecap="round" strokeWidth={1.8} d="M3 10h18M9 10v10" />
                    </svg>
                  );
                case "search":
                  return (
                    <svg className="w-3.5 h-3.5 text-slate-500 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                    </svg>
                  );
                case "database":
                  return (
                    <svg className="w-3.5 h-3.5 text-indigo-500 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <ellipse cx="12" cy="6" rx="7" ry="3" strokeWidth={1.8} />
                      <path strokeLinecap="round" strokeWidth={1.8} d="M5 6v6c0 1.657 3.134 3 7 3s7-1.343 7-3V6M5 12v6c0 1.657 3.134 3 7 3s7-1.343 7-3v-6" />
                    </svg>
                  );
                case "document":
                  return (
                    <svg className="w-3.5 h-3.5 text-amber-600 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                    </svg>
                  );
                case "web":
                  return (
                    <svg className="w-3.5 h-3.5 text-sky-600 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <circle cx="12" cy="12" r="9" strokeWidth={1.8} />
                      <ellipse cx="12" cy="12" rx="4" ry="9" strokeWidth={1.6} />
                      <path strokeLinecap="round" strokeWidth={1.6} d="M3.5 12h17" />
                    </svg>
                  );
                case "layout":
                case "slide":
                case "slides":
                  return (
                    <svg className="w-3.5 h-3.5 text-[#D24726] shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <rect x="3" y="4" width="18" height="14" rx="2" strokeWidth={1.8} />
                      <path strokeLinecap="round" strokeWidth={1.8} d="M8 21h8M12 18v3" />
                    </svg>
                  );
                case "check":
                  return (
                    <svg className="w-3.5 h-3.5 text-emerald-600 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                    </svg>
                  );
                default:
                  return (
                    <svg className="w-3.5 h-3.5 text-slate-500 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M12 3l1.8 4.6L18.5 9l-4.7 1.4L12 15l-1.8-4.6L5.5 9l4.7-1.4L12 3z" />
                    </svg>
                  );
              }
            };

            const slideSourceSubtitle = (() => {
              if (/design instructions/i.test(msg.text || "") || msg.source === "edit") {
                return "Updated design on your presentation canvas";
              }
              if (msg.source === "research" || /web research/i.test(msg.text || "")) {
                return "Created from live web research";
              }
              if (msg.source === "documents" || /documents/i.test(msg.text || "")) {
                return "Created from your documents";
              }
              return "Created from your data";
            })();

            return (
              <div
                key={msg.id}
                className={`flex ${isAi ? "w-full items-start" : "items-end justify-end"}`}
              >
                <div
                  className={
                    isAi
                      ? "w-full py-1 text-slate-800 leading-relaxed"
                      : "max-w-[85%] px-3.5 py-2.5 rounded-2xl rounded-br-xs bg-[#F8FAFC] text-slate-800 border border-slate-200/80 leading-relaxed shadow-2xs font-medium"
                  }
                >
                  {isAi ? (
                    <>
                      {/* Claude-style collapsible Thinking bar */}
                      {hasSteps && (
                        <div className="mb-2">
                          <button
                            type="button"
                            onClick={() => toggleThinking(msg.id)}
                            className="inline-flex items-center gap-1.5 text-[11.5px] font-medium text-slate-500 hover:text-slate-800 transition-colors cursor-pointer py-0.5"
                          >
                            {msg.isStreaming ? (
                              <span className="w-2 h-2 rounded-full bg-[#FF5148] animate-pulse shrink-0" />
                            ) : (
                              <FaGear className="w-3 h-3 text-slate-400 shrink-0" />
                            )}
                            <span>{msg.isStreaming ? "Working..." : "Working"}</span>
                            <svg
                              className={`w-3 h-3 text-slate-400 transition-transform duration-150 ${
                                isThinkingExpanded ? "rotate-90" : ""
                              }`}
                              fill="none"
                              stroke="currentColor"
                              viewBox="0 0 24 24"
                            >
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                            </svg>
                          </button>

                          {isThinkingExpanded && (
                            <div className="mt-1.5 ml-1 pl-3 border-l border-slate-200 space-y-1.5">
                              {msg.steps!.map((step) => {
                                const stepKey = `${msg.id}-${step.id}`;
                                const hasSql = Boolean(step.sql && step.sql.trim());
                                const isSqlOpen = Boolean(expandedSqlStepIds[stepKey]);
                                return (
                                  <div key={stepKey} className="space-y-1">
                                    <div
                                      onClick={hasSql ? () => toggleSqlStep(stepKey) : undefined}
                                      className={`flex items-center justify-between gap-2 text-[11px] text-slate-600 ${
                                        hasSql ? "cursor-pointer hover:text-slate-900" : ""
                                      }`}
                                    >
                                      <div className="flex items-center gap-2 min-w-0">
                                        {renderStepIcon(step)}
                                        <span className="truncate">{step.label}</span>
                                      </div>
                                      {hasSql && (
                                        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-slate-100 border border-slate-200/80 text-[10px] font-semibold text-slate-600 shrink-0">
                                          <span>SQL</span>
                                          <svg
                                            className={`w-2.5 h-2.5 transition-transform ${isSqlOpen ? "rotate-90" : ""}`}
                                            fill="none"
                                            stroke="currentColor"
                                            viewBox="0 0 24 24"
                                          >
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                                          </svg>
                                        </span>
                                      )}
                                    </div>

                                    {hasSql && isSqlOpen && (
                                      <pre className="p-2.5 rounded-lg bg-slate-900 text-slate-100 font-mono text-[10.5px] overflow-x-auto leading-relaxed">
                                        <code>{step.sql}</code>
                                      </pre>
                                    )}
                                  </div>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      )}

                      {/* Microsoft PowerPoint Copilot-style Slide Card in Agent mode */}
                      {isAgentSlide ? (
                        <div className="mt-1 rounded-xl border border-slate-200/90 bg-[#F8FAFC] overflow-hidden shadow-2xs">
                          <div className="p-3 flex items-center justify-between gap-3">
                            <div className="flex items-center gap-2.5 min-w-0">
                              <div className="w-8 h-8 rounded-lg bg-[#D24726]/10 border border-[#D24726]/20 text-[#D24726] flex items-center justify-center shrink-0">
                                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  <rect x="3" y="4" width="18" height="14" rx="2" strokeWidth={1.8} />
                                  <path strokeLinecap="round" strokeWidth={1.8} d="M8 21h8M12 18v3M9 9h2.5a1.5 1.5 0 010 3H9V9zM9 12v2" />
                                </svg>
                              </div>
                              <div className="min-w-0">
                                <div className="text-xs font-semibold text-slate-900 truncate">
                                  Slide {resolvedSlideNum}
                                </div>
                                <div className="text-[11px] text-slate-500 truncate">
                                  {slideSourceSubtitle}
                                </div>
                              </div>
                            </div>

                            {onSelectSlide && (
                              <button
                                type="button"
                                onClick={() => onSelectSlide(resolvedSlideNum)}
                                className="px-2.5 py-1 rounded-lg bg-white hover:bg-slate-100 border border-slate-200 text-[11px] font-semibold text-slate-700 shrink-0 transition-colors cursor-pointer"
                              >
                                View
                              </button>
                            )}
                          </div>
                        </div>
                      ) : msg.text ? (
                        <div className="text-xs text-slate-800 leading-relaxed space-y-2">
                          <ReactMarkdown
                            remarkPlugins={[remarkGfm]}
                            components={{
                              p: ({ children }) => <p className="mb-2 last:mb-0 leading-relaxed">{children}</p>,
                              ul: ({ children }) => <ul className="list-disc pl-4 mb-2 space-y-1">{children}</ul>,
                              ol: ({ children }) => <ol className="list-decimal pl-4 mb-2 space-y-1">{children}</ol>,
                              li: ({ children }) => <li className="leading-relaxed">{children}</li>,
                              strong: ({ children }) => <strong className="font-semibold text-slate-900">{children}</strong>,
                              em: ({ children }) => <em className="italic text-slate-700">{children}</em>,
                              code: ({ className, children, ...props }: any) => {
                                const isCodeBlock = Boolean(className);
                                if (isCodeBlock) {
                                  return (
                                    <pre className="p-2.5 my-2 rounded-lg bg-slate-900 text-slate-100 font-mono text-[11px] overflow-x-auto">
                                      <code className={className} {...props}>
                                        {children}
                                      </code>
                                    </pre>
                                  );
                                }
                                return (
                                  <code className="px-1.5 py-0.5 rounded bg-slate-200/80 text-[#FF5148] font-mono text-[11px]" {...props}>
                                    {children}
                                  </code>
                                );
                              },
                              table: ({ children }) => (
                                <div className="my-2 overflow-x-auto rounded-lg border border-slate-200">
                                  <table className="min-w-full divide-y divide-slate-200 text-left text-[11px]">{children}</table>
                                </div>
                              ),
                              thead: ({ children }) => <thead className="bg-slate-100/90 font-semibold text-slate-700">{children}</thead>,
                              th: ({ children }) => <th className="px-2.5 py-1.5">{children}</th>,
                              td: ({ children }) => <td className="px-2.5 py-1.5 border-t border-slate-100">{children}</td>,
                              blockquote: ({ children }) => (
                                <blockquote className="border-l-2 border-[#FF5148] pl-2.5 italic text-slate-600 my-1.5">
                                  {children}
                                </blockquote>
                              ),
                              a: ({ href, children }) => (
                                <a
                                  href={href}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="text-[#FF5148] underline hover:text-orange-600 transition-colors"
                                >
                                  {children}
                                </a>
                              ),
                            }}
                          >
                            {msg.text}
                          </ReactMarkdown>
                        </div>
                      ) : null}
                    </>
                  ) : (
                    <div className="whitespace-pre-wrap leading-relaxed">{msg.text}</div>
                  )}
                  {(!isAi || !msg.isStreaming) && (
                    <span
                      className={`text-[9px] block mt-1.5 ${
                        isAi ? "text-slate-400" : "text-slate-400 text-right"
                      }`}
                    >
                      {msg.timestamp}
                    </span>
                  )}
                </div>
              </div>
            );
          })
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Modern Executive Composer */}
      <div className="p-3 bg-white border-t border-slate-200/80">
        <div
          className={`rounded-2xl border transition-all duration-200 bg-slate-50/60 hover:bg-slate-50/80 focus-within:bg-white focus-within:border-slate-300 focus-within:ring-2 focus-within:ring-slate-900/5 shadow-2xs p-2.5 flex flex-col gap-1.5 ${
            isTyping ? "border-slate-200/90 bg-slate-50/80" : "border-slate-200"
          }`}
        >
          <textarea
            ref={textareaRef}
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            onKeyDown={handleKeyDown}
            disabled={isTyping || !hasSelectedSource}
            rows={1}
            placeholder={
              !hasSelectedSource
                ? "Select a source to start chatting..."
                : requestMode === "ask"
                ? (currentSource === "database"
                    ? `Ask questions about ${dbDisplayName || "database"}...`
                    : currentSource === "research"
                    ? "Ask web research questions..."
                    : `Ask questions from ${colDisplayName || "documents"}...`)
                : (currentSource === "database"
                    ? `Describe slide edits or ask agent to design from ${dbDisplayName || "database"}...`
                    : currentSource === "research"
                    ? "Describe slide edits or ask agent to research..."
                    : `Describe slide edits or ask agent to design from ${colDisplayName || "documents"}...`)
            }
            className={`w-full bg-transparent resize-none border-0 p-1 text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-0 leading-5 custom-chat-scrollbar ${
              isTyping || !hasSelectedSource ? "opacity-60 cursor-not-allowed" : ""
            }`}
            style={{ maxHeight: "96px" }}
          />

          {/* Bottom Controls inside composer */}
          <div className="flex items-center justify-between pt-1 select-none">
            {/* Badges Container */}
            <div className="flex items-center gap-1.5 flex-wrap">
              {/* Database Badge in input chat field */}
              {currentSource === "database" && resolvedDbId && (
                <div
                  className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-white border border-slate-200/90 text-[10px] font-semibold text-slate-700 shadow-2xs shrink-0 cursor-default max-w-[160px] truncate"
                  title={dbDisplayName || "Database"}
                >
                  <img
                    src="/database.png"
                    alt="Database"
                    className="w-3.5 h-3.5 object-contain shrink-0"
                  />
                  <span className="tracking-tight text-[10px] font-semibold truncate">
                    {dbDisplayName || "Database"}
                  </span>
                </div>
              )}

              {/* Documents Badge in input chat field */}
              {currentSource === "documents" && resolvedCollectionId && (
                <div
                  className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-white border border-slate-200/90 text-[10px] font-semibold text-slate-700 shadow-2xs shrink-0 cursor-default max-w-[160px] truncate"
                  title={colDisplayName || "Collection"}
                >
                  <img
                    src="/collection.png"
                    alt="Collection"
                    className="w-3.5 h-3.5 object-contain shrink-0"
                  />
                  <span className="tracking-tight text-[10px] font-semibold truncate">
                    {colDisplayName || "Collection"}
                  </span>
                </div>
              )}

              {/* Research Badge in input chat field */}
              {currentSource === "research" && (
                <div
                  className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-sky-50 border border-sky-200/90 text-[10px] font-semibold text-sky-700 shadow-2xs shrink-0 cursor-default max-w-[160px] truncate"
                  title="Web Research"
                >
                  <svg className="w-3.5 h-3.5 text-sky-600 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <circle cx="12" cy="12" r="9" strokeWidth={2} />
                    <ellipse cx="12" cy="12" rx="4" ry="9" strokeWidth={1.8} />
                    <path strokeLinecap="round" strokeWidth={1.8} d="M3.5 12h17" />
                  </svg>
                  <span className="tracking-tight text-[10px] font-semibold truncate">
                    Research
                  </span>
                </div>
              )}

              {/* Small Slide Indicator Badge with ppt.png */}
              <div
                className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-white border border-slate-200/90 text-[10px] font-medium text-slate-600 shadow-2xs hover:border-slate-300 transition-colors cursor-default shrink-0"
                title={`Editing Slide ${slideNumber || 1} (${totalSlides ? `Slide ${slideNumber || 1} of ${totalSlides}` : `slide_${String(slideNumber || 1).padStart(2, "0")}.svg`})`}
              >
                <img
                  src="/ppt.png"
                  alt="PPT"
                  className="w-3.5 h-3.5 object-contain shrink-0"
                />
                <span className="tracking-tight text-slate-700 font-semibold text-[10px]">
                  Slide {slideNumber || 1}
                </span>
              </div>
            </div>

            {/* Right Action Buttons: Mode Selector, Source Picker & Send Button */}
            <div className="flex items-center gap-1.5 shrink-0">
              {/* Mode Switcher Button (VS Code Copilot style: simple icon + label) */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => {
                    setIsModeModalOpen(!isModeModalOpen);
                    setIsSourceModalOpen(false);
                  }}
                  className={`h-7 px-2 rounded-xl flex items-center gap-1.5 border text-xs font-medium transition-colors cursor-pointer shrink-0 select-none ${
                    isModeModalOpen
                      ? "bg-slate-100 border-slate-300 text-slate-900"
                      : "bg-white hover:bg-slate-50 border-slate-200/90 text-slate-700 shadow-2xs"
                  }`}
                  title="Select Mode: Ask or Agent"
                >
                  {requestMode === "agent" ? (
                    <>
                      <svg className="w-3.5 h-3.5 text-slate-600 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.9} d="M18.178 8c5.096 0 5.096 8 0 8-5.095 0-7.133-8-12.739-8-4.585 0-4.585 8 0 8 5.606 0 7.644-8 12.74-8z" />
                      </svg>
                      <span className="text-[11px] font-semibold text-slate-700 tracking-tight">Agent</span>
                    </>
                  ) : (
                    <>
                      <svg className="w-3.5 h-3.5 text-slate-600 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.9} d="M8 10h8M8 14h5m-9 6l2.5-3.5A8.5 8.5 0 1112 20.5a8.4 8.4 0 01-3.5-.75L4 20z" />
                      </svg>
                      <span className="text-[11px] font-semibold text-slate-700 tracking-tight">Ask</span>
                    </>
                  )}
                  <svg
                    className={`w-3 h-3 text-slate-400 transition-transform ${isModeModalOpen ? "rotate-180" : ""}`}
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                  </svg>
                </button>

                {/* Simple VS Code-style Drop-up Mode Menu */}
                {isModeModalOpen && (
                  <>
                    <div
                      className="fixed inset-0 z-40"
                      onClick={() => setIsModeModalOpen(false)}
                    />
                    <div className="absolute bottom-full right-0 mb-2 z-50 w-36 bg-white rounded-xl shadow-xl border border-slate-200/90 p-1 animate-in fade-in zoom-in-95 duration-150 select-none">
                      <button
                        type="button"
                        onClick={() => handleSelectMode("agent")}
                        className={`w-full px-2.5 py-1.5 rounded-lg text-left text-xs flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                          requestMode === "agent"
                            ? "bg-slate-100 text-slate-900 font-semibold"
                            : "text-slate-700 hover:bg-slate-50 font-medium"
                        }`}
                      >
                        <span className="flex items-center gap-2">
                          <svg className="w-3.5 h-3.5 text-slate-600 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.9} d="M18.178 8c5.096 0 5.096 8 0 8-5.095 0-7.133-8-12.739-8-4.585 0-4.585 8 0 8 5.606 0 7.644-8 12.74-8z" />
                          </svg>
                          <span>Agent</span>
                        </span>
                        {requestMode === "agent" && (
                          <svg className="w-3.5 h-3.5 text-slate-700 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.2} d="M5 13l4 4L19 7" />
                          </svg>
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => handleSelectMode("ask")}
                        className={`w-full px-2.5 py-1.5 rounded-lg text-left text-xs flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                          requestMode === "ask"
                            ? "bg-slate-100 text-slate-900 font-semibold"
                            : "text-slate-700 hover:bg-slate-50 font-medium"
                        }`}
                      >
                        <span className="flex items-center gap-2">
                          <svg className="w-3.5 h-3.5 text-slate-600 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.9} d="M8 10h8M8 14h5m-9 6l2.5-3.5A8.5 8.5 0 1112 20.5a8.4 8.4 0 01-3.5-.75L4 20z" />
                          </svg>
                          <span>Ask</span>
                        </span>
                        {requestMode === "ask" && (
                          <svg className="w-3.5 h-3.5 text-slate-700 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.2} d="M5 13l4 4L19 7" />
                          </svg>
                        )}
                      </button>
                    </div>
                  </>
                )}
              </div>

              {/* Source Switcher Button with Drop-up Tabbed Popover */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => {
                    setIsSourceModalOpen(!isSourceModalOpen);
                    setIsModeModalOpen(false);
                  }}
                  className={`w-7 h-7 rounded-xl flex items-center justify-center border transition-all cursor-pointer shrink-0 ${
                    isSourceModalOpen
                      ? "bg-slate-100 border-slate-300 text-slate-800 scale-105"
                      : "bg-white hover:bg-slate-100 border-slate-200/90 text-slate-600 shadow-2xs hover:scale-105 active:scale-95"
                  }`}
                  title="Select Data Source"
                >
                  <img
                    src="/source.png"
                    alt="Source"
                    className="w-3.5 h-3.5 object-contain shrink-0"
                  />
                </button>

                {/* Simple Source Picker Menu: Databases, Documents, Research */}
                {isSourceModalOpen && (
                  <>
                    <div
                      className="fixed inset-0 z-40"
                      onClick={() => setIsSourceModalOpen(false)}
                    />

                    <div className="absolute bottom-full right-0 mb-2 z-50 w-48 bg-white rounded-xl shadow-xl border border-slate-200/90 p-1.5 animate-in fade-in zoom-in-95 duration-150 select-none">
                      <button
                        type="button"
                        onClick={() => {
                          setIsSourceModalOpen(false);
                          setSourcePickerSearch("");
                          setSourcePickerSort("newest");
                          setSourcePickerModal("databases");
                        }}
                        className={`w-full px-2.5 py-2 rounded-lg text-left text-xs font-medium flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                          currentSource === "database"
                            ? "bg-slate-100 text-slate-900 font-semibold"
                            : "text-slate-700 hover:bg-slate-50"
                        }`}
                      >
                        <span className="flex items-center gap-2.5">
                          <img src="/database.png" alt="" className="w-4 h-4 object-contain shrink-0" />
                          <span>Databases</span>
                        </span>
                        <svg className="w-3.5 h-3.5 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                        </svg>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setIsSourceModalOpen(false);
                          setSourcePickerSearch("");
                          setSourcePickerSort("newest");
                          setSourcePickerModal("documents");
                        }}
                        className={`w-full px-2.5 py-2 rounded-lg text-left text-xs font-medium flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                          currentSource === "documents"
                            ? "bg-slate-100 text-slate-900 font-semibold"
                            : "text-slate-700 hover:bg-slate-50"
                        }`}
                      >
                        <span className="flex items-center gap-2.5">
                          <svg className="w-4 h-4 text-amber-600 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                          </svg>
                          <span>Documents</span>
                        </span>
                        <svg className="w-3.5 h-3.5 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                        </svg>
                      </button>

                      <button
                        type="button"
                        onClick={handleSelectResearch}
                        className={`w-full px-2.5 py-2 rounded-lg text-left text-xs font-medium flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                          currentSource === "research"
                            ? "bg-sky-50 text-sky-700 font-semibold"
                            : "text-slate-700 hover:bg-slate-50"
                        }`}
                      >
                        <span className="flex items-center gap-2.5">
                          <svg className="w-4 h-4 text-sky-600 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <circle cx="12" cy="12" r="9" strokeWidth={2} />
                            <ellipse cx="12" cy="12" rx="4" ry="9" strokeWidth={1.8} />
                            <path strokeLinecap="round" strokeWidth={1.8} d="M3.5 12h17" />
                          </svg>
                          <span>Research</span>
                        </span>
                        {currentSource === "research" && (
                          <svg className="w-3.5 h-3.5 text-sky-600 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
                          </svg>
                        )}
                      </button>
                    </div>
                  </>
                )}
              </div>

              {/* Send / Stop Workflow Button (Antigravity style) */}
              {isTyping ? (
                <button
                  type="button"
                  onClick={handleStopWorkflow}
                  className="w-7 h-7 rounded-xl flex items-center justify-center bg-slate-900 hover:bg-slate-800 text-white shadow-xs hover:scale-105 active:scale-95 transition-all duration-150 cursor-pointer shrink-0"
                  title="Stop workflow"
                  aria-label="Stop workflow"
                >
                  <svg className="w-3 h-3" viewBox="0 0 24 24" fill="currentColor">
                    <rect x="5" y="5" width="14" height="14" rx="2.5" />
                  </svg>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => handleSendMessage()}
                  disabled={!inputValue.trim() || !hasSelectedSource}
                  className={`w-7 h-7 rounded-xl flex items-center justify-center transition-all duration-150 shrink-0 ${
                    inputValue.trim() && hasSelectedSource
                      ? "bg-[#FF5148] hover:bg-[#e03e35] text-white shadow-xs hover:scale-105 active:scale-95 cursor-pointer"
                      : "bg-slate-200/80 text-slate-400 cursor-not-allowed opacity-50"
                  }`}
                  title={hasSelectedSource ? "Send query (Enter)" : "Select a source first"}
                >
                  <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.2} d="M5 12h14M12 5l7 7-7 7" />
                  </svg>
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Centered Command-Palette Popup Modal for Databases & Documents */}
      {sourcePickerModal && (() => {
        const isDbModal = sourcePickerModal === "databases";
        const query = sourcePickerSearch.trim().toLowerCase();
        const rawItems = isDbModal ? availableDbs : availableCollections;

        const filteredItems = rawItems
          .map((item: any, idx: number) => ({ item, idx }))
          .filter(({ item }) => {
            if (!query) return true;
            if (isDbModal) {
              const name = (item.display_name || item.database_name || item.service_name || "").toLowerCase();
              const type = (item.database_type || "").toLowerCase();
              const host = (item.host || "").toLowerCase();
              return name.includes(query) || type.includes(query) || host.includes(query);
            }
            const colName = (item.display_name || "").toLowerCase();
            return colName.includes(query);
          })
          .sort((a, b) => {
            const ta = a.item.created_at ? new Date(a.item.created_at).getTime() : 0;
            const tb = b.item.created_at ? new Date(b.item.created_at).getTime() : 0;
            if (ta !== tb) {
              return sourcePickerSort === "newest" ? tb - ta : ta - tb;
            }
            return sourcePickerSort === "newest" ? a.idx - b.idx : b.idx - a.idx;
          });

        return (
          <div
            className="fixed inset-0 z-50 bg-slate-900/30 backdrop-blur-[1px] flex items-center justify-center p-4 animate-in fade-in duration-150"
            onClick={() => setSourcePickerModal(null)}
          >
            <div
              className="w-full max-w-md h-[420px] max-h-[80vh] bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden animate-in zoom-in-95 duration-150 flex flex-col"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Top Search & Sort Bar */}
              <div className="px-3.5 py-2.5 border-b border-slate-100 flex items-center gap-2 shrink-0">
                <svg className="w-4 h-4 text-slate-400 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                </svg>
                <input
                  type="text"
                  autoFocus
                  value={sourcePickerSearch}
                  onChange={(e) => setSourcePickerSearch(e.target.value)}
                  placeholder={isDbModal ? "Search databases..." : "Search documents..."}
                  className="flex-1 text-xs text-slate-800 placeholder-slate-400 bg-transparent focus:outline-none py-1"
                />
                {sourcePickerSearch && (
                  <button
                    type="button"
                    onClick={() => setSourcePickerSearch("")}
                    className="text-slate-400 hover:text-slate-600 text-xs px-1 cursor-pointer"
                    title="Clear search"
                  >
                    ✕
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setSourcePickerSort((prev) => (prev === "newest" ? "oldest" : "newest"))}
                  title="Sort by date"
                  className="px-2 py-1 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-[11px] font-medium text-slate-600 flex items-center gap-1 shrink-0 transition-colors cursor-pointer"
                >
                  <svg className="w-3 h-3 text-slate-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 4h13M3 8h9m-9 4h6m4 0l4-4m0 0l4 4m-4-4v12" />
                  </svg>
                  <span>{sourcePickerSort === "newest" ? "Newest" : "Oldest"}</span>
                </button>
              </div>

              {/* Scrollable Items List */}
              <div className="flex-1 min-h-0 overflow-y-auto p-1.5 space-y-0.5 custom-chat-scrollbar">
                {loadingSources ? (
                  <div className="py-10 text-center text-xs text-slate-400">Loading...</div>
                ) : filteredItems.length === 0 ? (
                  <div className="py-10 text-center text-xs text-slate-400">
                    {isDbModal ? "No matching databases found." : "No matching document collections found."}
                  </div>
                ) : isDbModal ? (
                  filteredItems.map(({ item: db }) => {
                    const isSelected = currentSource === "database" && resolvedDbId === db.db_id;
                    const name = db.display_name || db.database_name || db.service_name || "Database";
                    return (
                      <button
                        key={db.db_id}
                        type="button"
                        onClick={() => handleSelectDatabase(db)}
                        className={`w-full px-3 py-2.5 rounded-xl text-left flex items-center justify-between gap-2.5 transition-colors cursor-pointer ${
                          isSelected
                            ? "bg-slate-100 text-slate-900"
                            : "hover:bg-slate-50 text-slate-700"
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <img src="/database.png" alt="" className="w-4 h-4 object-contain shrink-0" />
                          <span className="text-xs font-semibold truncate text-slate-800">{name}</span>
                          {db.database_type && (
                            <span className="text-[10px] font-medium text-slate-400 uppercase shrink-0">
                              {db.database_type}
                            </span>
                          )}
                        </div>
                        {isSelected && (
                          <svg className="w-4 h-4 text-[#FF5148] shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
                          </svg>
                        )}
                      </button>
                    );
                  })
                ) : (
                  filteredItems.map(({ item: col }) => {
                    const isSelected = currentSource === "documents" && resolvedCollectionId === col.collection_id;
                    const name = col.display_name || "Collection";
                    const count = col.total_files || (col.documents?.length || 0);
                    return (
                      <button
                        key={col.collection_id}
                        type="button"
                        onClick={() => handleSelectCollection(col)}
                        className={`w-full px-3 py-2.5 rounded-xl text-left flex items-center justify-between gap-2.5 transition-colors cursor-pointer ${
                          isSelected
                            ? "bg-slate-100 text-slate-900"
                            : "hover:bg-slate-50 text-slate-700"
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <svg className="w-4 h-4 text-amber-600 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                          </svg>
                          <span className="text-xs font-semibold truncate text-slate-800">{name}</span>
                          <span className="text-[10px] font-medium text-slate-400 shrink-0">
                            {count} {count === 1 ? "file" : "files"}
                          </span>
                        </div>
                        {isSelected && (
                          <svg className="w-4 h-4 text-[#FF5148] shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
                          </svg>
                        )}
                      </button>
                    );
                  })
                )}
              </div>

              {/* Minimal Footer */}
              <div className="px-3.5 py-2 bg-slate-50/70 border-t border-slate-100 flex items-center justify-between text-[10.5px] text-slate-400 shrink-0">
                <span>
                  {filteredItems.length} {isDbModal ? (filteredItems.length === 1 ? "database" : "databases") : (filteredItems.length === 1 ? "collection" : "collections")}
                </span>
                <span>Esc to close</span>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Delete Chat History Confirmation Popup Modal */}
      {isDeleteChatModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-[1px] flex items-center justify-center p-4 animate-in fade-in duration-150"
          onClick={() => {
            if (!isDeletingChat) setIsDeleteChatModalOpen(false);
          }}
        >
          <div
            className="w-full max-w-sm bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden animate-in zoom-in-95 duration-150"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-5 pb-4">
              <div className="flex items-start gap-3.5">
                <div className="w-9 h-9 rounded-xl bg-slate-100 text-slate-600 flex items-center justify-center shrink-0">
                  <svg className="w-4.5 h-4.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={1.9}
                      d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
                    />
                  </svg>
                </div>
                <div className="flex-1 min-w-0">
                  <h3 className="text-sm font-semibold text-slate-900">Delete Chat History?</h3>
                  <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                    Are you sure you want to clear all messages in this conversation?
                  </p>
                </div>
              </div>

              {deleteChatError && (
                <div className="mt-3 p-2.5 bg-slate-100 border border-slate-300 rounded-xl text-xs text-slate-700 font-medium">
                  {deleteChatError}
                </div>
              )}
            </div>

            <div className="px-4 py-3 bg-slate-50/80 border-t border-slate-100 flex items-center justify-end gap-2">
              <button
                type="button"
                disabled={isDeletingChat}
                onClick={() => {
                  setIsDeleteChatModalOpen(false);
                  setDeleteChatError(null);
                }}
                className="px-3.5 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-800 hover:bg-slate-200/60 rounded-lg transition-colors cursor-pointer disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isDeletingChat}
                onClick={handleDeleteChatHistory}
                className="px-3.5 py-1.5 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 active:bg-slate-950 rounded-lg shadow-xs transition-all flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                {isDeletingChat ? (
                  <>
                    <svg className="animate-spin w-3.5 h-3.5 text-white" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8z" />
                    </svg>
                    <span>Deleting...</span>
                  </>
                ) : (
                  <span>Delete Chat</span>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
