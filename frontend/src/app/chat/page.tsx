'use client';

import { useEffect, useState, useRef, useCallback } from 'react';
import api from '@/lib/api';
import toast from 'react-hot-toast';
import ReactMarkdown from 'react-markdown';
import {
  Plus, Send, Loader2, MessageSquare, Database, ThumbsUp, ThumbsDown,
  Trash2, Pencil, Check, X, Bot, User, FileText, ChevronRight, ExternalLink,
  AlertCircle,
} from 'lucide-react';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------
interface Conversation {
  id: number;
  title: string;
  updatedAt: string;
}

interface Source {
  documentId: number;
  documentName: string;
  pageNumber: number;
  excerpt: string;
  score: number;
  // Legacy fields (backward compat with old responses)
  similarity?: number;
}

interface Message {
  id: number;
  role: 'USER' | 'ASSISTANT';
  content: string;
  sources: Source[] | null;
  responseTimeMs: number | null;
  createdAt: string;
}

interface KnowledgeBase {
  id: number;
  name: string;
}

// ---------------------------------------------------------------------------
// Source Preview Modal
// ---------------------------------------------------------------------------
function SourcePreviewModal({
  source,
  onClose,
}: {
  source: Source;
  onClose: () => void;
}) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="relative bg-slate-900 border border-slate-700 rounded-2xl shadow-2xl w-full max-w-xl max-h-[80vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between p-5 border-b border-slate-800">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-1">
              <FileText className="w-4 h-4 text-blue-400 flex-shrink-0" />
              <p className="text-sm font-semibold text-slate-100 truncate">
                {source.documentName}
              </p>
            </div>
            <div className="flex items-center gap-3 text-xs text-slate-500">
              <span>Page {source.pageNumber}</span>
              {(source.score ?? source.similarity) !== undefined && (
                <>
                  <span>·</span>
                  <span className="text-emerald-400">
                    {Math.round((source.score ?? source.similarity ?? 0) * 100)}% relevance
                  </span>
                </>
              )}
            </div>
          </div>
          <button
            onClick={onClose}
            className="ml-3 p-1.5 text-slate-500 hover:text-slate-200 hover:bg-slate-800 rounded-lg transition-all flex-shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Excerpt */}
        <div className="flex-1 overflow-y-auto p-5">
          <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-3">
            Extracted Text
          </p>
          <div className="bg-slate-800/60 border border-slate-700/50 rounded-xl p-4">
            <p className="text-sm text-slate-300 leading-relaxed whitespace-pre-wrap">
              {source.excerpt}
            </p>
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-slate-800 flex justify-end">
          <button
            onClick={onClose}
            className="px-4 py-2 text-sm font-medium text-slate-400 hover:text-slate-200 bg-slate-800 hover:bg-slate-700 rounded-lg transition-all"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Citation Badge
// ---------------------------------------------------------------------------
function CitationBadge({
  source,
  index,
  onClick,
}: {
  source: Source;
  index: number;
  onClick: (s: Source) => void;
}) {
  const docLabel = source.documentName || `Document #${source.documentId}`;
  return (
    <button
      onClick={() => onClick(source)}
      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 bg-slate-800 border border-slate-700 hover:border-blue-500/50 hover:bg-blue-500/10 rounded-lg text-xs transition-all group cursor-pointer"
      title="Click to preview source"
    >
      <FileText className="w-3 h-3 text-slate-500 group-hover:text-blue-400 flex-shrink-0" />
      <span className="text-slate-300 group-hover:text-blue-300 truncate max-w-[180px]">
        {docLabel}
      </span>
      <span className="text-slate-500 group-hover:text-blue-400 whitespace-nowrap">
        — Page {source.pageNumber}
      </span>
      <ExternalLink className="w-2.5 h-2.5 text-slate-600 group-hover:text-blue-400 flex-shrink-0" />
    </button>
  );
}

// ---------------------------------------------------------------------------
// Main Chat Page
// ---------------------------------------------------------------------------
export default function ChatPage() {
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeConvId, setActiveConvId] = useState<number | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [kbs, setKbs] = useState<KnowledgeBase[]>([]);
  const [selectedKbId, setSelectedKbId] = useState<string>('');
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [feedbackGiven, setFeedbackGiven] = useState<Record<number, boolean>>({});
  const [previewSource, setPreviewSource] = useState<Source | null>(null);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    api.get('/api/conversations').then((r) => setConversations(r.data));
    api.get('/api/knowledge-bases').then((r) => setKbs(r.data));
  }, []);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, sending]);

  const parseSources = (raw: any): Source[] | null => {
    if (!raw) return null;
    try {
      const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw;
      return Array.isArray(parsed) ? parsed : null;
    } catch {
      return null;
    }
  };

  const loadConversation = async (id: number) => {
    setActiveConvId(id);
    setLoadingMessages(true);
    setSendError(null);
    try {
      const { data } = await api.get(`/api/conversations/${id}/messages`);
      const parsed = data.map((m: any) => ({
        ...m,
        sources: parseSources(m.sources),
      }));
      setMessages(parsed);
    } catch {
      toast.error('Failed to load conversation');
    } finally {
      setLoadingMessages(false);
    }
  };

  const createConversation = async () => {
    try {
      const { data } = await api.post('/api/conversations', {
        title: 'New Chat',
        knowledgeBaseId: selectedKbId || null,
      });
      setConversations((prev) => [data, ...prev]);
      setActiveConvId(data.id);
      setMessages([]);
      setSendError(null);
    } catch {
      toast.error('Failed to create conversation');
    }
  };

  const deleteConversation = async (id: number) => {
    await api.delete(`/api/conversations/${id}`);
    setConversations((prev) => prev.filter((c) => c.id !== id));
    if (activeConvId === id) { setActiveConvId(null); setMessages([]); }
    toast.success('Conversation deleted');
  };

  const renameConversation = async (id: number) => {
    if (!editTitle.trim()) return;
    await api.put(`/api/conversations/${id}`, { title: editTitle.trim() });
    setConversations((prev) => prev.map((c) => c.id === id ? { ...c, title: editTitle.trim() } : c));
    setEditingId(null);
  };

  const sendMessage = async () => {
    if (!input.trim() || sending || !activeConvId) return;

    const userMessage = input.trim();
    setInput('');
    setSending(true);
    setSendError(null);

    // Optimistic user message
    const tempId = Date.now();
    const tempUserMsg: Message = {
      id: tempId,
      role: 'USER',
      content: userMessage,
      sources: null,
      responseTimeMs: null,
      createdAt: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, tempUserMsg]);

    try {
      const { data } = await api.post(`/api/conversations/${activeConvId}/messages`, {
        message: userMessage,
      });

      const assistantMsg: Message = {
        ...data,
        sources: parseSources(data.sources),
      };

      setMessages((prev) => [...prev, assistantMsg]);

      // Update conversation title if it was auto-titled from first message
      setConversations((prev) =>
        prev.map((c) => c.id === activeConvId
          ? { ...c, title: userMessage.length > 50 ? userMessage.substring(0, 50) + '...' : userMessage }
          : c
        )
      );
    } catch (err: any) {
      const errMsg = err.response?.data?.error || 'Failed to send message. Please try again.';
      setSendError(errMsg);
      setMessages((prev) => prev.filter((m) => m.id !== tempId));
    } finally {
      setSending(false);
      textareaRef.current?.focus();
    }
  };

  const submitFeedback = async (messageId: number, helpful: boolean) => {
    try {
      await api.post('/api/feedback', { messageId, helpful });
      setFeedbackGiven((prev) => ({ ...prev, [messageId]: helpful }));
      toast.success(helpful ? 'Marked as helpful!' : 'Thanks for the feedback');
    } catch {
      toast.error('Failed to submit feedback');
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  return (
    <>
      {/* Source Preview Modal */}
      {previewSource && (
        <SourcePreviewModal
          source={previewSource}
          onClose={() => setPreviewSource(null)}
        />
      )}

      <div className="flex h-screen overflow-hidden bg-slate-950">
        {/* Conversation Sidebar */}
        <div className="w-64 flex-shrink-0 bg-slate-900 border-r border-slate-800 flex flex-col">
          <div className="p-3 border-b border-slate-800 space-y-2">
            {/* KB Selector */}
            <select
              value={selectedKbId}
              onChange={(e) => setSelectedKbId(e.target.value)}
              className="w-full px-2 py-1.5 bg-slate-800 border border-slate-700 rounded-lg text-xs text-slate-300 focus:outline-none focus:border-blue-500 transition-all"
            >
              <option value="">All Documents</option>
              {kbs.map((kb) => <option key={kb.id} value={kb.id}>{kb.name}</option>)}
            </select>
            <button
              id="new-chat-btn"
              onClick={createConversation}
              className="w-full flex items-center gap-2 px-3 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-lg text-sm font-medium transition-all"
            >
              <Plus className="w-4 h-4" /> New Chat
            </button>
          </div>

          {/* Conversation List */}
          <div className="flex-1 overflow-y-auto p-2 space-y-0.5">
            {conversations.length === 0 ? (
              <p className="text-xs text-slate-600 text-center pt-6">No conversations yet</p>
            ) : conversations.map((conv) => (
              <div
                key={conv.id}
                className={`group relative rounded-lg transition-all ${activeConvId === conv.id ? 'bg-blue-600/20 border border-blue-500/30' : 'hover:bg-slate-800'}`}
              >
                {editingId === conv.id ? (
                  <div className="flex items-center gap-1 p-2">
                    <input
                      autoFocus
                      value={editTitle}
                      onChange={(e) => setEditTitle(e.target.value)}
                      className="flex-1 bg-slate-700 rounded px-2 py-0.5 text-xs text-slate-100 outline-none"
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') renameConversation(conv.id);
                        if (e.key === 'Escape') setEditingId(null);
                      }}
                    />
                    <button onClick={() => renameConversation(conv.id)} className="text-emerald-400 hover:text-emerald-300"><Check className="w-3 h-3" /></button>
                    <button onClick={() => setEditingId(null)} className="text-slate-400 hover:text-slate-300"><X className="w-3 h-3" /></button>
                  </div>
                ) : (
                  <button
                    className="w-full text-left px-3 py-2 pr-16"
                    onClick={() => loadConversation(conv.id)}
                  >
                    <p className={`text-sm truncate ${activeConvId === conv.id ? 'text-blue-300' : 'text-slate-300'}`}>
                      {conv.title}
                    </p>
                    <p className="text-[10px] text-slate-600 mt-0.5">
                      {new Date(conv.updatedAt).toLocaleDateString('en', { month: 'short', day: 'numeric' })}
                    </p>
                  </button>
                )}
                <div className="absolute right-2 top-1/2 -translate-y-1/2 hidden group-hover:flex gap-0.5">
                  <button onClick={() => { setEditingId(conv.id); setEditTitle(conv.title); }} className="p-1 text-slate-500 hover:text-slate-300">
                    <Pencil className="w-3 h-3" />
                  </button>
                  <button onClick={() => deleteConversation(conv.id)} className="p-1 text-slate-500 hover:text-red-400">
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Main Chat Area */}
        <div className="flex-1 flex flex-col overflow-hidden">
          {!activeConvId ? (
            /* Empty State */
            <div className="flex-1 flex items-center justify-center">
              <div className="text-center space-y-4 max-w-sm">
                <div className="w-16 h-16 bg-gradient-to-br from-blue-500 to-violet-600 rounded-2xl flex items-center justify-center mx-auto shadow-lg shadow-blue-500/20">
                  <Bot className="w-8 h-8 text-white" />
                </div>
                <div>
                  <h2 className="text-xl font-bold text-slate-100">Nexora AI</h2>
                  <p className="text-slate-400 text-sm mt-2">
                    Select a knowledge base and start a new chat, or open an existing conversation.
                  </p>
                </div>
                <button
                  onClick={createConversation}
                  className="px-6 py-3 bg-blue-600 hover:bg-blue-500 text-white rounded-xl font-medium transition-all shadow-lg shadow-blue-500/20"
                >
                  Start New Chat
                </button>
              </div>
            </div>
          ) : (
            <>
              {/* Messages */}
              <div className="flex-1 overflow-y-auto p-6 space-y-6">
                {loadingMessages ? (
                  /* Loading skeleton */
                  <div className="space-y-6">
                    {[1, 2, 3].map((i) => (
                      <div key={i} className={`flex gap-3 ${i % 2 === 0 ? 'justify-end' : 'justify-start'}`}>
                        {i % 2 !== 0 && <div className="w-8 h-8 bg-slate-800 rounded-xl animate-pulse flex-shrink-0" />}
                        <div className={`h-14 rounded-2xl animate-pulse ${i % 2 === 0 ? 'bg-blue-900/30 w-48' : 'bg-slate-800 w-72'}`} />
                      </div>
                    ))}
                  </div>
                ) : messages.length === 0 && !sending ? (
                  <div className="flex items-center justify-center h-full">
                    <div className="text-center">
                      <MessageSquare className="w-10 h-10 text-slate-700 mx-auto mb-3" />
                      <p className="text-slate-500 text-sm">Ask anything about your documents</p>
                      <p className="text-slate-600 text-xs mt-1">Responses cite the exact source and page number</p>
                    </div>
                  </div>
                ) : (
                  messages.map((msg) => (
                    <div key={msg.id} className={`flex gap-3 animate-fade-in ${msg.role === 'USER' ? 'justify-end' : 'justify-start'}`}>
                      {msg.role === 'ASSISTANT' && (
                        <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-blue-500 to-violet-600 flex items-center justify-center flex-shrink-0 mt-0.5">
                          <Bot className="w-4 h-4 text-white" />
                        </div>
                      )}

                      <div className={`max-w-2xl ${msg.role === 'USER' ? 'ml-16' : 'mr-16'}`}>
                        {/* Message bubble */}
                        <div className={`rounded-2xl px-4 py-3 ${
                          msg.role === 'USER'
                            ? 'bg-blue-600 text-white ml-auto'
                            : 'bg-slate-900 border border-slate-800'
                        }`}>
                          {msg.role === 'USER' ? (
                            <p className="text-sm whitespace-pre-wrap">{msg.content}</p>
                          ) : (
                            <div className="prose-nexora text-sm">
                              <ReactMarkdown>{msg.content}</ReactMarkdown>
                            </div>
                          )}
                        </div>

                        {/* Clickable Citations */}
                        {msg.role === 'ASSISTANT' && msg.sources && msg.sources.length > 0 && (
                          <div className="mt-2 space-y-1.5">
                            <p className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider px-1">
                              Sources · Click to preview
                            </p>
                            <div className="flex flex-wrap gap-1.5">
                              {msg.sources.map((src, i) => (
                                <CitationBadge
                                  key={i}
                                  source={src}
                                  index={i}
                                  onClick={(s) => setPreviewSource(s)}
                                />
                              ))}
                            </div>
                          </div>
                        )}

                        {/* Feedback row */}
                        {msg.role === 'ASSISTANT' && (
                          <div className="flex items-center gap-2 mt-2 px-1">
                            {msg.responseTimeMs && (
                              <span className="text-[10px] text-slate-600">{(msg.responseTimeMs / 1000).toFixed(1)}s</span>
                            )}
                            <div className="flex gap-1 ml-auto">
                              <button
                                onClick={() => submitFeedback(msg.id, true)}
                                className={`p-1.5 rounded-lg transition-all ${feedbackGiven[msg.id] === true ? 'text-emerald-400 bg-emerald-500/10' : 'text-slate-600 hover:text-emerald-400 hover:bg-emerald-500/10'}`}
                              >
                                <ThumbsUp className="w-3.5 h-3.5" />
                              </button>
                              <button
                                onClick={() => submitFeedback(msg.id, false)}
                                className={`p-1.5 rounded-lg transition-all ${feedbackGiven[msg.id] === false ? 'text-red-400 bg-red-500/10' : 'text-slate-600 hover:text-red-400 hover:bg-red-500/10'}`}
                              >
                                <ThumbsDown className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        )}
                      </div>

                      {msg.role === 'USER' && (
                        <div className="w-8 h-8 rounded-xl bg-slate-700 flex items-center justify-center flex-shrink-0 mt-0.5">
                          <User className="w-4 h-4 text-slate-400" />
                        </div>
                      )}
                    </div>
                  ))
                )}

                {/* Typing / Loading indicator */}
                {sending && (
                  <div className="flex gap-3 animate-fade-in">
                    <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-blue-500 to-violet-600 flex items-center justify-center flex-shrink-0">
                      <Bot className="w-4 h-4 text-white" />
                    </div>
                    <div className="bg-slate-900 border border-slate-800 rounded-2xl px-4 py-3">
                      <div className="flex gap-1.5 items-center h-5">
                        <span className="typing-dot" />
                        <span className="typing-dot" />
                        <span className="typing-dot" />
                      </div>
                    </div>
                  </div>
                )}

                <div ref={messagesEndRef} />
              </div>

              {/* Error banner */}
              {sendError && (
                <div className="mx-4 mb-2 flex items-start gap-3 bg-red-500/10 border border-red-500/30 rounded-xl px-4 py-3">
                  <AlertCircle className="w-4 h-4 text-red-400 flex-shrink-0 mt-0.5" />
                  <p className="text-sm text-red-300 flex-1">{sendError}</p>
                  <button onClick={() => setSendError(null)} className="text-red-500 hover:text-red-300">
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              {/* Input */}
              <div className="p-4 border-t border-slate-800">
                <div className="flex gap-3 items-end bg-slate-900 border border-slate-700 rounded-2xl p-3 focus-within:border-blue-500/50 transition-all">
                  <textarea
                    ref={textareaRef}
                    id="chat-input"
                    value={input}
                    onChange={(e) => {
                      setInput(e.target.value);
                      e.target.style.height = 'auto';
                      e.target.style.height = Math.min(e.target.scrollHeight, 160) + 'px';
                    }}
                    onKeyDown={handleKeyDown}
                    placeholder="Ask about your documents... (Enter to send, Shift+Enter for newline)"
                    rows={1}
                    className="flex-1 bg-transparent text-slate-100 placeholder-slate-500 resize-none outline-none text-sm leading-relaxed max-h-40 overflow-y-auto"
                  />
                  <button
                    id="send-message-btn"
                    onClick={sendMessage}
                    disabled={sending || !input.trim()}
                    className="w-9 h-9 bg-blue-600 hover:bg-blue-500 disabled:bg-slate-700 disabled:cursor-not-allowed rounded-xl flex items-center justify-center transition-all flex-shrink-0"
                  >
                    {sending ? <Loader2 className="w-4 h-4 text-white animate-spin" /> : <Send className="w-4 h-4 text-white" />}
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </>
  );
}
