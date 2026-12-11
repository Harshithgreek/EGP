'use client';

import { useEffect, useState, useRef, useCallback } from 'react';
import api from '@/lib/api';
import toast from 'react-hot-toast';
import {
  Upload, FileText, Trash2, Loader2, CheckCircle2, XCircle,
  Clock, RefreshCw, Search, X, ChevronRight, Database, AlertCircle,
  Calendar, Hash,
} from 'lucide-react';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------
interface Document {
  id: number;
  originalName: string;
  fileType: string;
  fileSize: number;
  status: 'PENDING' | 'PROCESSING' | 'READY' | 'FAILED';
  chunkCount: number | null;
  createdAt: string;
  knowledgeBase?: { id: number; name: string } | null;
}

interface KnowledgeBase {
  id: number;
  name: string;
}

interface PreviewPage {
  page: number;
  text: string;
  chunk_count: number;
}

interface DocumentPreview {
  document_id: number;
  pages: PreviewPage[];
  total_chunks: number;
  total_pages: number;
  message?: string;
  status?: string;
}

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------
const STATUS_CONFIG = {
  PENDING:    { icon: Clock,         color: 'text-amber-400',   bg: 'bg-amber-500/10',   label: 'Pending' },
  PROCESSING: { icon: Loader2,       color: 'text-blue-400',    bg: 'bg-blue-500/10',    label: 'Processing' },
  READY:      { icon: CheckCircle2,  color: 'text-emerald-400', bg: 'bg-emerald-500/10', label: 'Ready' },
  FAILED:     { icon: XCircle,       color: 'text-red-400',     bg: 'bg-red-500/10',     label: 'Failed' },
};

const FILE_TYPE_COLORS: Record<string, string> = {
  pdf:  'text-red-400 bg-red-500/10',
  docx: 'text-blue-400 bg-blue-500/10',
  txt:  'text-slate-400 bg-slate-500/10',
};

function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

// ---------------------------------------------------------------------------
// Document Preview Drawer
// ---------------------------------------------------------------------------
function DocumentPreviewDrawer({
  doc,
  onClose,
}: {
  doc: Document;
  onClose: () => void;
}) {
  const [preview, setPreview] = useState<DocumentPreview | null>(null);
  const [loading, setLoading] = useState(true);
  const [activePage, setActivePage] = useState(0);

  useEffect(() => {
    setLoading(true);
    api.get(`/api/documents/${doc.id}/preview`)
      .then((r) => { setPreview(r.data); setActivePage(0); })
      .catch(() => setPreview(null))
      .finally(() => setLoading(false));
  }, [doc.id]);

  const cfg = STATUS_CONFIG[doc.status];
  const StatusIcon = cfg.icon;

  return (
    <div className="fixed inset-0 z-50 flex" onClick={onClose}>
      {/* Backdrop */}
      <div className="flex-1 bg-black/50 backdrop-blur-sm" />

      {/* Drawer panel */}
      <div
        className="w-[560px] bg-slate-900 border-l border-slate-800 flex flex-col h-full shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between px-6 py-5 border-b border-slate-800">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-1">
              <FileText className="w-4 h-4 text-slate-400 flex-shrink-0" />
              <h2 className="text-base font-semibold text-slate-100 truncate">{doc.originalName}</h2>
            </div>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500 mt-1">
              <span className={`px-1.5 py-0.5 rounded font-medium uppercase ${FILE_TYPE_COLORS[doc.fileType] || 'text-slate-400 bg-slate-800'}`}>
                {doc.fileType}
              </span>
              <span>{formatBytes(doc.fileSize)}</span>
              {doc.knowledgeBase && (
                <span className="flex items-center gap-1">
                  <Database className="w-3 h-3" />
                  {doc.knowledgeBase.name}
                </span>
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

        {/* Info cards */}
        <div className="grid grid-cols-3 gap-3 px-6 py-4 border-b border-slate-800">
          <div className="bg-slate-800/60 rounded-xl p-3">
            <p className="text-[10px] text-slate-500 uppercase tracking-wider mb-1">Status</p>
            <div className={`flex items-center gap-1.5 ${cfg.color}`}>
              <StatusIcon className={`w-3.5 h-3.5 ${doc.status === 'PROCESSING' ? 'animate-spin' : ''}`} />
              <span className="text-xs font-medium">{cfg.label}</span>
            </div>
          </div>
          <div className="bg-slate-800/60 rounded-xl p-3">
            <p className="text-[10px] text-slate-500 uppercase tracking-wider mb-1">Uploaded</p>
            <p className="text-xs text-slate-300">
              {new Date(doc.createdAt).toLocaleDateString('en', { month: 'short', day: 'numeric', year: 'numeric' })}
            </p>
          </div>
          <div className="bg-slate-800/60 rounded-xl p-3">
            <p className="text-[10px] text-slate-500 uppercase tracking-wider mb-1">Chunks</p>
            <p className="text-xs text-slate-300">{doc.chunkCount ?? '—'}</p>
          </div>
        </div>

        {/* Content Preview */}
        <div className="px-6 py-4 border-b border-slate-800">
          <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Content Preview</p>
        </div>

        <div className="flex flex-1 overflow-hidden">
          {/* Page list (left) */}
          {preview && preview.pages.length > 1 && (
            <div className="w-20 border-r border-slate-800 overflow-y-auto py-2">
              {preview.pages.map((p, i) => (
                <button
                  key={p.page}
                  onClick={() => setActivePage(i)}
                  className={`w-full py-2 px-1 text-xs text-center transition-all ${
                    activePage === i
                      ? 'bg-blue-600/20 text-blue-300 border-r-2 border-blue-500'
                      : 'text-slate-500 hover:text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  <p className="font-medium">Pg {p.page}</p>
                  <p className="text-[9px] text-slate-600">{p.chunk_count}c</p>
                </button>
              ))}
            </div>
          )}

          {/* Text content (right) */}
          <div className="flex-1 overflow-y-auto p-5">
            {loading ? (
              <div className="space-y-3">
                {[1, 2, 3, 4].map((i) => (
                  <div key={i} className={`h-3 bg-slate-800 rounded animate-pulse ${i === 3 ? 'w-2/3' : 'w-full'}`} />
                ))}
              </div>
            ) : !preview || preview.pages.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-full text-center">
                <AlertCircle className="w-8 h-8 text-slate-700 mb-3" />
                <p className="text-slate-500 text-sm font-medium">
                  {preview?.message || 'No preview available'}
                </p>
                {preview?.status && preview.status !== 'READY' && (
                  <p className="text-slate-600 text-xs mt-1">
                    Document is {preview.status.toLowerCase()} — check back after processing completes.
                  </p>
                )}
              </div>
            ) : (
              <div>
                {preview.pages[activePage] && (
                  <>
                    <div className="flex items-center gap-2 mb-3">
                      <Hash className="w-3.5 h-3.5 text-slate-600" />
                      <p className="text-xs text-slate-500">
                        Page {preview.pages[activePage].page} · {preview.pages[activePage].chunk_count} chunk{preview.pages[activePage].chunk_count !== 1 ? 's' : ''}
                      </p>
                    </div>
                    <p className="text-sm text-slate-300 leading-relaxed whitespace-pre-wrap">
                      {preview.pages[activePage].text}
                    </p>
                  </>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Main Documents Page
// ---------------------------------------------------------------------------
export default function DocumentsPage() {
  const [documents, setDocuments] = useState<Document[]>([]);
  const [kbs, setKbs] = useState<KnowledgeBase[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [selectedKbId, setSelectedKbId] = useState<string>('');
  const [dragOver, setDragOver] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Search / filter state
  const [searchQuery, setSearchQuery] = useState('');
  const [filterType, setFilterType] = useState('');
  const [filterKbId, setFilterKbId] = useState('');

  // Preview drawer
  const [previewDoc, setPreviewDoc] = useState<Document | null>(null);

  const fetchDocuments = useCallback(() => {
    api.get('/api/documents').then((r) => setDocuments(r.data)).finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    fetchDocuments();
    api.get('/api/knowledge-bases').then((r) => setKbs(r.data));

    // Poll while any doc is PENDING/PROCESSING
    const interval = setInterval(() => {
      setDocuments((prev) => {
        const hasActive = prev.some((d) => d.status === 'PENDING' || d.status === 'PROCESSING');
        if (hasActive) fetchDocuments();
        return prev;
      });
    }, 3000);

    return () => clearInterval(interval);
  }, [fetchDocuments]);

  const handleUpload = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const file = files[0];

    if (!file.name.match(/\.(pdf|docx|txt)$/i)) {
      toast.error('Only PDF, DOCX, and TXT files are supported');
      return;
    }
    if (file.size > 50 * 1024 * 1024) {
      toast.error('File size must be 50MB or less');
      return;
    }

    setUploading(true);
    const formData = new FormData();
    formData.append('file', file);
    if (selectedKbId) formData.append('knowledgeBaseId', selectedKbId);

    try {
      await api.post('/api/documents/upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      toast.success(`"${file.name}" uploaded — embedding in progress`);
      fetchDocuments();
    } catch (err: any) {
      toast.error(err.response?.data?.error || 'Upload failed');
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleDelete = async (id: number, name: string) => {
    if (!confirm(`Delete "${name}"? This will also remove its embeddings.`)) return;
    try {
      await api.delete(`/api/documents/${id}`);
      setDocuments((prev) => prev.filter((d) => d.id !== id));
      if (previewDoc?.id === id) setPreviewDoc(null);
      toast.success('Document deleted');
    } catch {
      toast.error('Failed to delete document');
    }
  };

  const handleRetry = async (id: number, name: string) => {
    try {
      const { data } = await api.post(`/api/documents/${id}/retry`);
      setDocuments((prev) => prev.map((d) => d.id === id ? { ...d, status: data.status } : d));
      toast.success(`Retrying ingestion for "${name}"...`);
      // Poll to update status
      setTimeout(() => fetchDocuments(), 3000);
    } catch {
      toast.error('Failed to retry ingestion');
    }
  };

  // Client-side filtering
  const filteredDocuments = documents.filter((doc) => {
    if (searchQuery && !doc.originalName.toLowerCase().includes(searchQuery.toLowerCase())) return false;
    if (filterType && doc.fileType !== filterType) return false;
    if (filterKbId) {
      if (!doc.knowledgeBase || String(doc.knowledgeBase.id) !== filterKbId) return false;
    }
    return true;
  });

  const hasFilters = searchQuery || filterType || filterKbId;

  return (
    <>
      {previewDoc && (
        <DocumentPreviewDrawer doc={previewDoc} onClose={() => setPreviewDoc(null)} />
      )}

      <div className="p-8 space-y-6 animate-fade-in">
        <div className="flex items-end justify-between">
          <div>
            <h1 className="text-3xl font-bold text-slate-100">Documents</h1>
            <p className="text-slate-400 mt-1">Upload files to build your knowledge base</p>
          </div>
          <button
            onClick={fetchDocuments}
            className="flex items-center gap-2 px-3 py-2 text-sm text-slate-400 hover:text-slate-200 bg-slate-800 hover:bg-slate-700 rounded-lg transition-all"
          >
            <RefreshCw className="w-4 h-4" /> Refresh
          </button>
        </div>

        {/* Upload Area */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-4">
          <h2 className="text-sm font-semibold text-slate-300 uppercase tracking-wider">Upload Document</h2>
          <div className="flex gap-3 flex-wrap">
            <select
              value={selectedKbId}
              onChange={(e) => setSelectedKbId(e.target.value)}
              className="px-3 py-2 bg-slate-800 border border-slate-700 rounded-lg text-sm text-slate-300 focus:outline-none focus:border-blue-500 transition-all"
            >
              <option value="">No Knowledge Base</option>
              {kbs.map((kb) => <option key={kb.id} value={kb.id}>{kb.name}</option>)}
            </select>
          </div>

          {/* Drop zone */}
          <div
            className={`relative border-2 border-dashed rounded-xl p-10 text-center transition-all duration-200 cursor-pointer
              ${dragOver ? 'border-blue-500 bg-blue-500/5' : 'border-slate-700 hover:border-slate-600 hover:bg-slate-800/50'}`}
            onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
            onDragLeave={() => setDragOver(false)}
            onDrop={(e) => { e.preventDefault(); setDragOver(false); handleUpload(e.dataTransfer.files); }}
            onClick={() => fileInputRef.current?.click()}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,.docx,.txt"
              className="hidden"
              onChange={(e) => handleUpload(e.target.files)}
            />
            {uploading ? (
              <div className="flex flex-col items-center gap-3">
                <Loader2 className="w-10 h-10 text-blue-400 animate-spin" />
                <p className="text-slate-300 font-medium">Uploading...</p>
              </div>
            ) : (
              <div className="flex flex-col items-center gap-3">
                <Upload className="w-10 h-10 text-slate-600" />
                <div>
                  <p className="text-slate-300 font-medium">Drop a file here or click to browse</p>
                  <p className="text-slate-500 text-sm mt-1">PDF, DOCX, TXT · Max 50MB</p>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Search & Filter Bar */}
        <div className="flex flex-wrap gap-3 items-center">
          {/* Search input */}
          <div className="relative flex-1 min-w-48">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search documents..."
              className="w-full pl-9 pr-3 py-2 bg-slate-900 border border-slate-800 rounded-lg text-sm text-slate-200 placeholder-slate-500 focus:outline-none focus:border-blue-500 transition-all"
            />
            {searchQuery && (
              <button onClick={() => setSearchQuery('')} className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300">
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* File type filter */}
          <select
            value={filterType}
            onChange={(e) => setFilterType(e.target.value)}
            className="px-3 py-2 bg-slate-900 border border-slate-800 rounded-lg text-sm text-slate-300 focus:outline-none focus:border-blue-500 transition-all"
          >
            <option value="">All Types</option>
            <option value="pdf">PDF</option>
            <option value="docx">DOCX</option>
            <option value="txt">TXT</option>
          </select>

          {/* KB filter */}
          <select
            value={filterKbId}
            onChange={(e) => setFilterKbId(e.target.value)}
            className="px-3 py-2 bg-slate-900 border border-slate-800 rounded-lg text-sm text-slate-300 focus:outline-none focus:border-blue-500 transition-all"
          >
            <option value="">All Knowledge Bases</option>
            {kbs.map((kb) => <option key={kb.id} value={kb.id}>{kb.name}</option>)}
          </select>

          {hasFilters && (
            <button
              onClick={() => { setSearchQuery(''); setFilterType(''); setFilterKbId(''); }}
              className="flex items-center gap-1.5 px-3 py-2 text-sm text-slate-400 hover:text-slate-200 bg-slate-800 hover:bg-slate-700 rounded-lg transition-all"
            >
              <X className="w-3.5 h-3.5" /> Clear
            </button>
          )}
        </div>

        {/* Document List */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-800 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-300 uppercase tracking-wider">Your Documents</h2>
            <span className="text-xs text-slate-500">
              {filteredDocuments.length}{hasFilters ? ` of ${documents.length}` : ''} file{filteredDocuments.length !== 1 ? 's' : ''}
            </span>
          </div>

          {loading ? (
            <div className="p-6 space-y-3">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-16 bg-slate-800 rounded-xl animate-pulse" />
              ))}
            </div>
          ) : filteredDocuments.length === 0 ? (
            <div className="p-16 text-center">
              <FileText className="w-12 h-12 text-slate-700 mx-auto mb-3" />
              {hasFilters ? (
                <>
                  <p className="text-slate-400 font-medium">No documents match your search</p>
                  <p className="text-slate-600 text-sm mt-1">Try adjusting the filters above</p>
                </>
              ) : (
                <>
                  <p className="text-slate-400 font-medium">No documents yet</p>
                  <p className="text-slate-600 text-sm mt-1">Upload a PDF, DOCX, or TXT file to get started</p>
                </>
              )}
            </div>
          ) : (
            <div className="divide-y divide-slate-800">
              {filteredDocuments.map((doc) => {
                const cfg = STATUS_CONFIG[doc.status];
                const StatusIcon = cfg.icon;
                return (
                  <div
                    key={doc.id}
                    className="px-6 py-4 flex items-center gap-4 hover:bg-slate-800/40 transition-colors group cursor-pointer"
                    onClick={() => setPreviewDoc(doc)}
                  >
                    {/* File type icon */}
                    <div className="w-10 h-10 bg-slate-800 rounded-xl flex items-center justify-center flex-shrink-0">
                      <FileText className="w-5 h-5 text-slate-400" />
                    </div>

                    {/* Info */}
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-slate-200 truncate group-hover:text-blue-300 transition-colors">
                        {doc.originalName}
                      </p>
                      <div className="flex items-center gap-3 mt-0.5 flex-wrap">
                        <span className={`text-xs font-medium px-1.5 py-0.5 rounded uppercase ${FILE_TYPE_COLORS[doc.fileType] || 'text-slate-400 bg-slate-800'}`}>
                          {doc.fileType}
                        </span>
                        <span className="text-xs text-slate-500">{formatBytes(doc.fileSize)}</span>
                        {doc.chunkCount != null && (
                          <span className="text-xs text-slate-500">{doc.chunkCount} chunks</span>
                        )}
                        {doc.knowledgeBase && (
                          <span className="flex items-center gap-1 text-xs text-slate-500">
                            <Database className="w-3 h-3" />
                            {doc.knowledgeBase.name}
                          </span>
                        )}
                        <span className="flex items-center gap-1 text-xs text-slate-600">
                          <Calendar className="w-3 h-3" />
                          {new Date(doc.createdAt).toLocaleDateString('en', { month: 'short', day: 'numeric' })}
                        </span>
                      </div>
                    </div>

                    {/* Status badge */}
                    <div className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium ${cfg.bg} ${cfg.color}`}>
                      <StatusIcon className={`w-3.5 h-3.5 ${doc.status === 'PROCESSING' ? 'animate-spin' : ''}`} />
                      {cfg.label}
                    </div>

                    {/* Actions */}
                    <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-all">
                      <ChevronRight className="w-4 h-4 text-slate-500" />
                      {doc.status === 'FAILED' && (
                        <button
                          onClick={(e) => { e.stopPropagation(); handleRetry(doc.id, doc.originalName); }}
                          className="p-2 text-slate-600 hover:text-amber-400 hover:bg-amber-500/10 rounded-lg transition-all"
                          title="Retry ingestion"
                        >
                          <RefreshCw className="w-4 h-4" />
                        </button>
                      )}
                      <button
                        onClick={(e) => { e.stopPropagation(); handleDelete(doc.id, doc.originalName); }}
                        className="p-2 text-slate-600 hover:text-red-400 hover:bg-red-500/10 rounded-lg transition-all"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </>
  );
}
