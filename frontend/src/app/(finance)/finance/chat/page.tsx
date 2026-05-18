"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { useAuth } from "@/contexts/auth-context";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Send,
  Plus,
  Trash2,
  History,
  Sparkles,
  FileText,
  X,
} from "lucide-react";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8001";

interface ChatMessage {
  role: "user" | "assistant";
  content: string;
  sources?: Source[];
}

interface Source {
  filename: string;
  title: string;
  excerpt: string;
}

interface Session {
  id: string;
  title: string | null;
  created_at: string;
}

function getAccessToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem("access_token");
}

async function apiFetch<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
  const token = getAccessToken();
  const res = await fetch(`${API_URL}${endpoint}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
      ...((options.headers as Record<string, string>) || {}),
    },
  });
  if (!res.ok) {
    const data = await res.json().catch(() => null);
    throw new Error(data?.detail || "Gagal terhubung ke server");
  }
  return res.json();
}

const suggestions = [
  "Apa jam kerja hari ini?",
  "Berapa gaji saya bulan ini?",
  "Bagaimana cara mengajukan cuti?",
];

export default function ChatPage() {
  const { user } = useAuth();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [sessions, setSessions] = useState<Session[]>([]);
  const [showSessions, setShowSessions] = useState(false);
  const [error, setError] = useState("");
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const fetchSessions = useCallback(async () => {
    try {
      const data = await apiFetch<{ data: Session[] }>("/api/chat/sessions");
      setSessions(data.data || []);
    } catch {
      // silent
    }
  }, []);

  useEffect(() => {
    (async () => {
      try {
        const data = await apiFetch<{ data: Session[] }>("/api/chat/sessions");
        setSessions(data.data || []);
      } catch {
        // silent
      }
    })();
  }, []);

  // Auto-load most recent session on page mount
  useEffect(() => {
    async function autoLoad() {
      try {
        const data = await apiFetch<{ data: Session[] }>("/api/chat/sessions");
        const list = data.data || [];
        if (list.length > 0) {
          loadSession(list[0].id);
        }
      } catch {
        // silent
      }
    }
    autoLoad();
  }, []);

  async function loadSession(id: string) {
    try {
      const data = await apiFetch<{ messages: Array<{ role: string; content: string; sources: string | null }> }>(
        `/api/chat/sessions/${id}`
      );
      const msgs: ChatMessage[] = (data.messages || []).map((m) => ({
        role: m.role as "user" | "assistant",
        content: m.content,
        sources: m.sources ? JSON.parse(m.sources) : undefined,
      }));
      setMessages(msgs);
      setSessionId(id);
      setShowSessions(false);
    } catch {
      // silent
    }
  }

  async function handleNewChat() {
    setMessages([]);
    setSessionId(null);
    setShowSessions(false);
  }

  async function handleDeleteSession(id: string) {
    try {
      await apiFetch(`/api/chat/sessions/${id}`, { method: "DELETE" });
      setSessions((prev) => prev.filter((s) => s.id !== id));
      if (sessionId === id) {
        handleNewChat();
      }
    } catch {
      // silent
    }
  }

  async function handleSend(e?: React.FormEvent) {
    e?.preventDefault();
    const text = input.trim();
    if (!text || loading) return;

    setInput("");
    setError("");

    const userMsg: ChatMessage = { role: "user", content: text };
    setMessages((prev) => [...prev, userMsg]);
    setLoading(true);

    try {
      const body: Record<string, string> = { message: text };
      if (sessionId) body.session_id = sessionId;

      const data = await apiFetch<{
        session_id: string;
        message: string;
        sources?: Source[];
      }>("/api/chat", {
        method: "POST",
        body: JSON.stringify(body),
      });

      const assistantMsg: ChatMessage = {
        role: "assistant",
        content: data.message,
        sources: data.sources,
      };

      setMessages((prev) => [...prev, assistantMsg]);
      setSessionId(data.session_id);
      fetchSessions();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal mengirim pesan");
      setMessages((prev) => prev.slice(0, -1));
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex flex-col h-[calc(100vh-6rem)]">
      {/* Header */}
      <div className="flex items-center justify-between mb-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Chat AI</h1>
          <p className="text-sm text-slate-500 mt-1">Asisten AI berbasis data & SOP perusahaan</p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setShowSessions(!showSessions)}
            className="h-9 rounded-xl border-slate-300"
          >
            <History className="w-4 h-4 mr-1.5" />
            Riwayat
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={handleNewChat}
            className="h-9 rounded-xl border-slate-300"
          >
            <Plus className="w-4 h-4 mr-1.5" />
            Baru
          </Button>
        </div>
      </div>

      <div className="flex-1 flex gap-0 relative overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        {/* Sessions sidebar */}
        {showSessions && (
          <div className="w-64 border-r border-slate-200 bg-slate-50 flex flex-col">
            <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200">
              <span className="text-sm font-semibold text-slate-700">Riwayat Chat</span>
              <Button
                variant="ghost"
                size="icon"
                className="h-7 w-7"
                onClick={() => setShowSessions(false)}
              >
                <X className="w-4 h-4" />
              </Button>
            </div>
            <div className="flex-1 overflow-y-auto p-2 space-y-1">
              {sessions.length === 0 ? (
                <p className="text-xs text-slate-400 text-center py-8">Belum ada percakapan</p>
              ) : (
                sessions.map((s) => (
                  <div
                    key={s.id}
                    className="group flex items-center gap-2"
                  >
                    <button
                      onClick={() => loadSession(s.id)}
                      className={cn(
                        "flex-1 text-left px-3 py-2 rounded-lg text-sm transition-colors truncate",
                        sessionId === s.id
                          ? "bg-teal-100 text-teal-800 font-medium"
                          : "hover:bg-slate-200 text-slate-600"
                      )}
                    >
                      {s.title || `Chat ${new Date(s.created_at).toLocaleDateString("id-ID")}`}
                    </button>
                    <button
                      onClick={() => handleDeleteSession(s.id)}
                      className="opacity-0 group-hover:opacity-100 p-1 rounded hover:bg-red-100 text-slate-400 hover:text-red-500 transition-all"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* Chat area */}
        <div className="flex-1 flex flex-col">
          {/* Messages */}
          <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4">
            {messages.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center">
                <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-teal-500 to-emerald-500 flex items-center justify-center mb-6">
                  <Sparkles className="w-8 h-8 text-white" />
                </div>
                <h2 className="text-lg font-semibold text-slate-900 mb-2">
                  Asisten AI SmartHR
                </h2>
                <p className="text-sm text-slate-500 max-w-sm mb-6">
                  Tanyakan tentang SOP, absensi, gaji, atau kebijakan perusahaan. AI akan menjawab berdasarkan data Anda.
                </p>
                <div className="flex flex-wrap justify-center gap-2">
                  {suggestions.map((s) => (
                    <button
                      key={s}
                      onClick={() => {
                        setInput(s);
                      }}
                      className="text-xs px-3 py-1.5 rounded-full border border-slate-200 hover:bg-slate-50 text-slate-600 transition-colors"
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              messages.map((msg, i) => (
                <div
                  key={i}
                  className={cn(
                    "flex gap-3",
                    msg.role === "user" ? "justify-end" : "justify-start"
                  )}
                >
                  {msg.role === "assistant" && (
                    <div className="w-8 h-8 rounded-xl bg-teal-500 flex items-center justify-center flex-shrink-0 mt-0.5">
                      <Sparkles className="w-4 h-4 text-white" />
                    </div>
                  )}

                  <div className={cn(
                    "max-w-[75%]",
                    msg.role === "user" && "order-first"
                  )}>
                    <div
                      className={cn(
                        "rounded-2xl px-4 py-3 text-sm leading-relaxed",
                        msg.role === "user"
                          ? "bg-slate-800 text-white rounded-br-md"
                          : "bg-slate-100 text-slate-800 rounded-bl-md"
                      )}
                    >
                      {msg.content}
                    </div>

                    {msg.sources && msg.sources.length > 0 && (
                      <div className="mt-2 space-y-1">
                        <p className="text-[10px] text-slate-400 font-medium ml-1">Sumber:</p>
                        {msg.sources.map((s, si) => (
                          <button
                            key={si}
                            className="w-full text-left flex items-start gap-2 px-3 py-2 rounded-xl bg-slate-50 border border-slate-100 hover:bg-slate-100 transition-colors"
                          >
                            <FileText className="w-3.5 h-3.5 text-slate-400 mt-0.5 flex-shrink-0" />
                            <div className="min-w-0">
                              <p className="text-xs font-medium text-slate-600 truncate">
                                {s.title || s.filename}
                              </p>
                              <p className="text-[10px] text-slate-400 truncate mt-0.5">
                                {s.excerpt}
                              </p>
                            </div>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  {msg.role === "user" && (
                    <div className="w-8 h-8 rounded-xl bg-slate-200 flex items-center justify-center flex-shrink-0 mt-0.5">
                      <span className="text-xs font-bold text-slate-600">
                        {user?.email?.charAt(0).toUpperCase() || "U"}
                      </span>
                    </div>
                  )}
                </div>
              ))
            )}

            {loading && (
              <div className="flex gap-3">
                <div className="w-8 h-8 rounded-xl bg-teal-500 flex items-center justify-center flex-shrink-0">
                  <Sparkles className="w-4 h-4 text-white" />
                </div>
                <div className="bg-slate-100 rounded-2xl rounded-bl-md px-4 py-3">
                  <div className="flex items-center gap-1.5">
                    <div className="w-2 h-2 rounded-full bg-slate-400 animate-bounce [animation-delay:-0.3s]" />
                    <div className="w-2 h-2 rounded-full bg-slate-400 animate-bounce [animation-delay:-0.15s]" />
                    <div className="w-2 h-2 rounded-full bg-slate-400 animate-bounce" />
                  </div>
                </div>
              </div>
            )}

            {error && (
              <div className="text-center">
                <span className="text-xs text-red-500 bg-red-50 rounded-lg px-3 py-1.5">{error}</span>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          {/* Input */}
          <div className="px-4 py-3 border-t border-slate-200 bg-white rounded-b-2xl">
            <form onSubmit={handleSend} className="flex items-center gap-2">
              <Input
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Tanyakan sesuatu..."
                disabled={loading}
                className="flex-1 h-11 rounded-xl border-slate-300 focus-visible:ring-teal-500 text-sm"
                autoFocus
              />
              <Button
                type="submit"
                disabled={!input.trim() || loading}
                size="icon"
                className="h-11 w-11 rounded-xl bg-slate-800 hover:bg-slate-700 flex-shrink-0"
              >
                <Send className="w-4 h-4" />
              </Button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}