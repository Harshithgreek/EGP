'use client';

import { useEffect, useState } from 'react';
import api from '@/lib/api';
import toast from 'react-hot-toast';
import {
  Database, Plus, Pencil, Trash2, X, Check, FileText, ChevronRight,
  Calendar, Hash, Loader2, AlertCircle,
} from 'lucide-react';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------
interface KnowledgeBase {
  id: number;
  name: string;
  description: string | null;
  documentCount: number;
  createdAt: string;
}

interface Document {
  id: number;
  originalName: string;
  fileType: string;
  fileSize: number;
  status: string;
  chunkCount: number | null;
}

// ---------------------------------------------------------------------------
// KB Detail Drawer
// ---------------------------------------------------------------------------
function KbDetailDrawer({
  kb,
  onClose,
  onUpdated,
}: {
  kb: KnowledgeBase;
  onClose: () => void;
  onUpdated: () => void;
}) {
  const [kbDocs, setKbDocs] = useState<Document[]>([]);
  const [allDocs, setAllDocs] = useState<Document[]>([]);
  const [loadingDocs, setLoadingDocs] = useState(true);
  const [removing, setRemoving] = useState<number | null>(null);
  const [showAddPanel, setShowAddPanel] = useState(false);
  const [adding, setAdding] = useState<number | null>(null);

  const fetchKbDocs = async () => {
    try {
      const { data } = await api.get(`/api/knowledge-bases/${kb.id}/documents`);
      setKbDocs(data);
    } catch {
      toast.error('Failed to load documents');
    } finally {
      setLoadingDocs(false);
    }
  };

  const fetchAllDocs = async () => {
    const { data } = await api.get('/api/documents');
    setAllDocs(data);
  };

  useEffect(() => {
    fetchKbDocs();
    fetchAllDocs();
  }, [kb.id]);

  const handleRemove = async (docId: number) => {
    setRemoving(docId);
    try {
      await api.delete(`/api/knowledge-bases/${kb.id}/documents/${docId}`);
      setKbDocs((prev) => prev.filter((d) => d.id !== docId));
      onUpdated();
      toast.success('Document removed from knowledge base');
    } catch {
      toast.error('Failed to remove document');
    } finally {
      setRemoving(null);
    }
  };

  const handleAdd = async (docId: number) => {
    setAdding(docId);
    try {
      await api.post(`/api/knowledge-bases/${kb.id}/documents/${docId}`);
      await fetchKbDocs();
      onUpdated();
      toast.success('Document added to knowledge base');
    } catch {
      toast.error('Failed to add document');
    } finally {
      setAdding(null);
    }
  };

  const kbDocIds = new Set(kbDocs.map((d) => d.id));
  const availableDocs = allDocs.filter((d) => !kbDocIds.has(d.id) && d.status === 'READY');

  return (
    <div className="fixed inset-0 z-50 flex" onClick={onClose}>
      <div className="flex-1 bg-black/50 backdrop-blur-sm" />
      <div
        className="w-[520px] bg-slate-900 border-l border-slate-800 flex flex-col h-full shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between px-6 py-5 border-b border-slate-800">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-1">
              <div className="w-6 h-6 bg-violet-500/20 rounded-lg flex items-center justify-center">
                <Database className="w-3.5 h-3.5 text-violet-400" />
              </div>
              <h2 className="text-base font-semibold text-slate-100 truncate">{kb.name}</h2>
            </div>
            {kb.description && (
              <p className="text-sm text-slate-500 mt-1">{kb.description}</p>
            )}
          </div>
          <button onClick={onClose} className="ml-3 p-1.5 text-slate-500 hover:text-slate-200 hover:bg-slate-800 rounded-lg transition-all flex-shrink-0">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Meta info */}
        <div className="grid grid-cols-2 gap-3 px-6 py-4 border-b border-slate-800">
          <div className="bg-slate-800/60 rounded-xl p-3">
            <p className="text-[10px] text-slate-500 uppercase tracking-wider mb-1">Documents</p>
            <p className="text-lg font-bold text-slate-100">{kbDocs.length}</p>
          </div>
          <div className="bg-slate-800/60 rounded-xl p-3">
            <p className="text-[10px] text-slate-500 uppercase tracking-wider mb-1">Created</p>
            <p className="text-sm text-slate-300">
              {new Date(kb.createdAt).toLocaleDateString('en', { month: 'short', day: 'numeric', year: 'numeric' })}
            </p>
          </div>
        </div>

        {/* Docs in this KB */}
        <div className="flex items-center justify-between px-6 py-3 border-b border-slate-800">
          <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Documents in this KB</p>
          <button
            onClick={() => setShowAddPanel(!showAddPanel)}
            className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-blue-400 hover:text-blue-300 bg-blue-500/10 hover:bg-blue-500/20 rounded-lg transition-all"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Documents
          </button>
        </div>

        <div className="flex-1 overflow-y-auto">
          {/* Add panel */}
          {showAddPanel && (
            <div className="border-b border-slate-800 bg-slate-800/30">
              <p className="px-6 pt-3 pb-2 text-xs text-slate-500">
                Ready documents not in this KB ({availableDocs.length}):
              </p>
              {availableDocs.length === 0 ? (
                <p className="px-6 pb-4 text-xs text-slate-600 italic">No available documents. Upload more on the Documents page.</p>
              ) : (
                <div className="px-6 pb-3 space-y-1 max-h-48 overflow-y-auto">
                  {availableDocs.map((doc) => (
                    <div key={doc.id} className="flex items-center gap-2 py-1.5">
                      <FileText className="w-3.5 h-3.5 text-slate-500 flex-shrink-0" />
                      <span className="text-xs text-slate-300 flex-1 truncate">{doc.originalName}</span>
                      <button
                        onClick={() => handleAdd(doc.id)}
                        disabled={adding === doc.id}
                        className="px-2 py-0.5 text-[10px] font-medium text-emerald-400 bg-emerald-500/10 hover:bg-emerald-500/20 rounded transition-all disabled:opacity-50"
                      >
                        {adding === doc.id ? <Loader2 className="w-3 h-3 animate-spin" /> : 'Add'}
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Existing KB docs */}
          {loadingDocs ? (
            <div className="p-6 space-y-2">
              {[1, 2, 3].map((i) => <div key={i} className="h-10 bg-slate-800 rounded-lg animate-pulse" />)}
            </div>
          ) : kbDocs.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-center">
              <FileText className="w-10 h-10 text-slate-700 mb-3" />
              <p className="text-slate-500 text-sm">No documents yet</p>
              <p className="text-slate-600 text-xs mt-1">Add documents from above to include them in this KB</p>
            </div>
          ) : (
            <div className="p-4 space-y-1">
              {kbDocs.map((doc) => (
                <div key={doc.id} className="flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-slate-800/50 transition-colors group">
                  <FileText className="w-4 h-4 text-slate-500 flex-shrink-0" />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm text-slate-300 truncate">{doc.originalName}</p>
                    <p className="text-xs text-slate-600">{doc.fileType.toUpperCase()} · {doc.chunkCount ?? 0} chunks</p>
                  </div>
                  <button
                    onClick={() => handleRemove(doc.id)}
                    disabled={removing === doc.id}
                    className="p-1.5 text-slate-600 hover:text-red-400 hover:bg-red-500/10 rounded-lg transition-all opacity-0 group-hover:opacity-100 disabled:opacity-50"
                  >
                    {removing === doc.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Trash2 className="w-3.5 h-3.5" />}
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Main Knowledge Page
// ---------------------------------------------------------------------------
export default function KnowledgePage() {
  const [kbs, setKbs] = useState<KnowledgeBase[]>([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [detailKb, setDetailKb] = useState<KnowledgeBase | null>(null);

  const [newName, setNewName] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [editName, setEditName] = useState('');
  const [editDesc, setEditDesc] = useState('');

  const fetchKbs = () => {
    api.get('/api/knowledge-bases')
      .then((r) => setKbs(r.data))
      .finally(() => setLoading(false));
  };

  useEffect(() => { fetchKbs(); }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    try {
      await api.post('/api/knowledge-bases', { name: newName.trim(), description: newDesc.trim() });
      toast.success('Knowledge base created');
      setNewName(''); setNewDesc(''); setCreating(false);
      fetchKbs();
    } catch {
      toast.error('Failed to create knowledge base');
    }
  };

  const handleUpdate = async (id: number) => {
    try {
      await api.put(`/api/knowledge-bases/${id}`, { name: editName, description: editDesc });
      toast.success('Updated');
      setEditingId(null);
      fetchKbs();
    } catch {
      toast.error('Update failed');
    }
  };

  const handleDelete = async (id: number, name: string) => {
    if (!confirm(`Delete knowledge base "${name}"? Documents will not be deleted.`)) return;
    try {
      await api.delete(`/api/knowledge-bases/${id}`);
      setKbs((prev) => prev.filter((k) => k.id !== id));
      if (detailKb?.id === id) setDetailKb(null);
      toast.success('Deleted');
    } catch {
      toast.error('Failed to delete');
    }
  };

  const startEdit = (kb: KnowledgeBase) => {
    setEditingId(kb.id);
    setEditName(kb.name);
    setEditDesc(kb.description || '');
  };

  return (
    <>
      {detailKb && (
        <KbDetailDrawer
          kb={detailKb}
          onClose={() => setDetailKb(null)}
          onUpdated={fetchKbs}
        />
      )}

      <div className="p-8 space-y-6 animate-fade-in">
        <div className="flex items-end justify-between">
          <div>
            <h1 className="text-3xl font-bold text-slate-100">Knowledge Bases</h1>
            <p className="text-slate-400 mt-1">Organize documents into topic-specific collections</p>
          </div>
          <button
            id="create-kb-btn"
            onClick={() => setCreating(true)}
            className="flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-lg text-sm font-medium transition-all shadow-lg shadow-blue-500/20"
          >
            <Plus className="w-4 h-4" /> New Knowledge Base
          </button>
        </div>

        {/* Create form */}
        {creating && (
          <div className="bg-slate-900 border border-blue-500/30 rounded-2xl p-6 animate-fade-in">
            <h2 className="text-sm font-semibold text-slate-300 mb-4">New Knowledge Base</h2>
            <form onSubmit={handleCreate} className="space-y-3">
              <input
                autoFocus
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="e.g. HR Documents, Technical Specs..."
                className="w-full px-4 py-2.5 bg-slate-800 border border-slate-700 rounded-lg text-slate-100 placeholder-slate-500 focus:outline-none focus:border-blue-500 text-sm"
              />
              <input
                value={newDesc}
                onChange={(e) => setNewDesc(e.target.value)}
                placeholder="Optional description"
                className="w-full px-4 py-2.5 bg-slate-800 border border-slate-700 rounded-lg text-slate-100 placeholder-slate-500 focus:outline-none focus:border-blue-500 text-sm"
              />
              <div className="flex gap-2">
                <button type="submit" className="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-lg text-sm font-medium transition-all">Create</button>
                <button type="button" onClick={() => setCreating(false)} className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-lg text-sm font-medium transition-all">Cancel</button>
              </div>
            </form>
          </div>
        )}

        {/* Grid */}
        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-44 bg-slate-900 border border-slate-800 rounded-2xl animate-pulse" />
            ))}
          </div>
        ) : kbs.length === 0 && !creating ? (
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-20 text-center">
            <Database className="w-12 h-12 text-slate-700 mx-auto mb-3" />
            <p className="text-slate-400 font-medium">No knowledge bases yet</p>
            <p className="text-slate-600 text-sm mt-1">Create one to group related documents together</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {kbs.map((kb) => (
              <div
                key={kb.id}
                className="bg-slate-900 border border-slate-800 hover:border-slate-700 rounded-2xl p-5 transition-all group cursor-pointer"
                onClick={() => setDetailKb(kb)}
              >
                {editingId === kb.id ? (
                  <div className="space-y-2" onClick={(e) => e.stopPropagation()}>
                    <input
                      autoFocus
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                      className="w-full px-3 py-1.5 bg-slate-800 border border-slate-700 rounded-lg text-slate-100 text-sm focus:outline-none focus:border-blue-500"
                    />
                    <input
                      value={editDesc}
                      onChange={(e) => setEditDesc(e.target.value)}
                      className="w-full px-3 py-1.5 bg-slate-800 border border-slate-700 rounded-lg text-slate-400 text-sm focus:outline-none focus:border-blue-500"
                      placeholder="Description"
                    />
                    <div className="flex gap-2">
                      <button onClick={() => handleUpdate(kb.id)} className="p-1.5 bg-emerald-600/20 text-emerald-400 rounded-lg hover:bg-emerald-600/30 transition-all">
                        <Check className="w-4 h-4" />
                      </button>
                      <button onClick={() => setEditingId(null)} className="p-1.5 bg-slate-800 text-slate-400 rounded-lg hover:bg-slate-700 transition-all">
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="flex items-start justify-between mb-3">
                      <div className="w-10 h-10 bg-violet-500/10 rounded-xl flex items-center justify-center">
                        <Database className="w-5 h-5 text-violet-400" />
                      </div>
                      <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-all">
                        <button
                          onClick={(e) => { e.stopPropagation(); startEdit(kb); }}
                          className="p-1.5 text-slate-500 hover:text-blue-400 hover:bg-blue-500/10 rounded-lg transition-all"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={(e) => { e.stopPropagation(); handleDelete(kb.id, kb.name); }}
                          className="p-1.5 text-slate-500 hover:text-red-400 hover:bg-red-500/10 rounded-lg transition-all"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <h3 className="text-base font-semibold text-slate-100 group-hover:text-blue-300 transition-colors">{kb.name}</h3>
                    {kb.description && (
                      <p className="text-sm text-slate-500 mt-1 line-clamp-2">{kb.description}</p>
                    )}

                    <div className="flex items-center gap-4 mt-4 pt-3 border-t border-slate-800">
                      <div className="flex items-center gap-1.5 text-xs text-slate-500">
                        <FileText className="w-3.5 h-3.5" />
                        <span><span className="text-slate-300 font-medium">{kb.documentCount}</span> docs</span>
                      </div>
                      <div className="flex items-center gap-1.5 text-xs text-slate-500">
                        <Calendar className="w-3.5 h-3.5" />
                        <span>{new Date(kb.createdAt).toLocaleDateString('en', { month: 'short', day: 'numeric', year: 'numeric' })}</span>
                      </div>
                      <div className="ml-auto">
                        <ChevronRight className="w-3.5 h-3.5 text-slate-600 group-hover:text-slate-400 transition-colors" />
                      </div>
                    </div>
                  </>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </>
  );
}
