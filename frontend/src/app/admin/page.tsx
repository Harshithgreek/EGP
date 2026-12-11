'use client';

import { useEffect, useState } from 'react';
import api from '@/lib/api';
import toast from 'react-hot-toast';
import {
  Users, FileText, Database, MessageSquare, Shield, Clock,
  ThumbsUp, ThumbsDown, TrendingUp, RefreshCw, ChevronDown, Loader2,
  UserCheck, UserX, AlertCircle,
} from 'lucide-react';
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  BarChart, Bar,
} from 'recharts';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------
interface AdminStats {
  totalUsers: number;
  totalDocuments: number;
  totalKnowledgeBases: number;
  totalQueries: number;
  totalResponses: number;
  pendingDocuments: number;
  processingDocuments: number;
  adminUsers: number;
  regularUsers: number;
  activeUsers: number;
  avgResponseTimeMs: number;
  questionsOverTime: Array<{ date: string; questions: number }>;
}

interface FeedbackStats {
  totalFeedback: number;
  helpfulCount: number;
  unhelpfulCount: number;
  helpfulPercentage: number;
}

interface UserRecord {
  id: number;
  name: string;
  email: string;
  role: string;
  enabled: boolean;
  createdAt: string;
}

// ---------------------------------------------------------------------------
// Admin Page
// ---------------------------------------------------------------------------
export default function AdminPage() {
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [feedbackStats, setFeedbackStats] = useState<FeedbackStats | null>(null);
  const [users, setUsers] = useState<UserRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [updatingUserId, setUpdatingUserId] = useState<number | null>(null);

  const fetchAll = () => {
    setLoading(true);
    Promise.all([
      api.get('/api/admin/stats'),
      api.get('/api/admin/users'),
      api.get('/api/admin/feedback-stats'),
    ]).then(([statsRes, usersRes, feedbackRes]) => {
      setStats(statsRes.data);
      setUsers(usersRes.data);
      setFeedbackStats(feedbackRes.data);
    }).catch(() => {
      toast.error('Failed to load admin data');
    }).finally(() => setLoading(false));
  };

  useEffect(() => { fetchAll(); }, []);

  const handleRoleToggle = async (user: UserRecord) => {
    const newRole = user.role === 'ADMIN' ? 'USER' : 'ADMIN';
    if (!confirm(`Change ${user.name}'s role to ${newRole}?`)) return;
    setUpdatingUserId(user.id);
    try {
      const { data } = await api.patch(`/api/admin/users/${user.id}/role`, { role: newRole });
      setUsers((prev) => prev.map((u) => u.id === user.id ? { ...u, ...data } : u));
      toast.success(`${user.name} is now ${newRole}`);
    } catch (err: any) {
      toast.error(err.response?.data?.error || 'Failed to change role');
    } finally {
      setUpdatingUserId(null);
    }
  };

  const handleStatusToggle = async (user: UserRecord) => {
    const action = user.enabled ? 'disable' : 'enable';
    if (!confirm(`${action.charAt(0).toUpperCase() + action.slice(1)} ${user.name}'s account?`)) return;
    setUpdatingUserId(user.id);
    try {
      const { data } = await api.patch(`/api/admin/users/${user.id}/status`, { enabled: !user.enabled });
      setUsers((prev) => prev.map((u) => u.id === user.id ? { ...u, ...data } : u));
      toast.success(`${user.name}'s account ${action}d`);
    } catch (err: any) {
      toast.error(err.response?.data?.error || `Failed to ${action} account`);
    } finally {
      setUpdatingUserId(null);
    }
  };

  const statCards = stats ? [
    { label: 'Total Users',        value: stats.totalUsers,           icon: Users,          color: 'text-blue-400',    bg: 'bg-blue-500/10' },
    { label: 'Active Users',       value: stats.activeUsers,          icon: UserCheck,      color: 'text-emerald-400', bg: 'bg-emerald-500/10' },
    { label: 'Total Documents',    value: stats.totalDocuments,       icon: FileText,       color: 'text-violet-400',  bg: 'bg-violet-500/10' },
    { label: 'Knowledge Bases',    value: stats.totalKnowledgeBases,  icon: Database,       color: 'text-amber-400',   bg: 'bg-amber-500/10' },
    { label: 'AI Queries',         value: stats.totalQueries,         icon: MessageSquare,  color: 'text-blue-400',    bg: 'bg-blue-500/10' },
    { label: 'Avg Response',       value: stats.avgResponseTimeMs > 0 ? `${(stats.avgResponseTimeMs / 1000).toFixed(1)}s` : '—', icon: Clock, color: 'text-slate-400', bg: 'bg-slate-500/10' },
  ] : [];

  return (
    <div className="p-8 space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-violet-500/10 rounded-xl flex items-center justify-center">
            <Shield className="w-5 h-5 text-violet-400" />
          </div>
          <div>
            <h1 className="text-3xl font-bold text-slate-100">Admin Panel</h1>
            <p className="text-slate-400 text-sm mt-0.5">Platform overview and user management</p>
          </div>
        </div>
        <button
          onClick={fetchAll}
          className="flex items-center gap-2 px-3 py-2 text-sm text-slate-400 hover:text-slate-200 bg-slate-800 hover:bg-slate-700 rounded-lg transition-all"
        >
          <RefreshCw className="w-4 h-4" /> Refresh
        </button>
      </div>

      {/* Stat cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
        {loading ? (
          [1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className="h-28 bg-slate-900 border border-slate-800 rounded-2xl animate-pulse" />
          ))
        ) : statCards.map((card) => {
          const Icon = card.icon;
          return (
            <div key={card.label} className="bg-slate-900 border border-slate-800 rounded-2xl p-4 hover:border-slate-700 transition-colors">
              <div className={`w-8 h-8 ${card.bg} rounded-xl flex items-center justify-center mb-3`}>
                <Icon className={`w-4 h-4 ${card.color}`} />
              </div>
              <p className="text-[11px] text-slate-500 font-medium leading-tight">{card.label}</p>
              <p className="text-2xl font-bold text-slate-100 mt-1">
                {typeof card.value === 'number' ? card.value.toLocaleString() : card.value}
              </p>
            </div>
          );
        })}
      </div>

      {/* Feedback Analytics + Document Status */}
      {!loading && stats && feedbackStats && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {/* Feedback analytics */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5">
            <div className="flex items-center gap-2 mb-4">
              <ThumbsUp className="w-4 h-4 text-emerald-400" />
              <h3 className="text-sm font-semibold text-slate-300">AI Feedback</h3>
            </div>
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-sm text-slate-400">Total Feedback</span>
                <span className="text-sm font-semibold text-slate-200">{feedbackStats.totalFeedback}</span>
              </div>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <ThumbsUp className="w-3.5 h-3.5 text-emerald-400" />
                  <span className="text-sm text-slate-400">Helpful</span>
                </div>
                <span className="text-sm font-semibold text-emerald-400">{feedbackStats.helpfulCount}</span>
              </div>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <ThumbsDown className="w-3.5 h-3.5 text-red-400" />
                  <span className="text-sm text-slate-400">Not Helpful</span>
                </div>
                <span className="text-sm font-semibold text-red-400">{feedbackStats.unhelpfulCount}</span>
              </div>
              <div className="pt-2 border-t border-slate-800">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs text-slate-500">Satisfaction Rate</span>
                  <span className="text-sm font-bold text-emerald-400">{feedbackStats.helpfulPercentage}%</span>
                </div>
                <div className="w-full bg-slate-800 rounded-full h-1.5">
                  <div
                    className="bg-emerald-500 h-1.5 rounded-full transition-all"
                    style={{ width: `${feedbackStats.helpfulPercentage}%` }}
                  />
                </div>
              </div>
            </div>
          </div>

          {/* User breakdown */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5">
            <h3 className="text-sm font-semibold text-slate-400 mb-4">User Breakdown</h3>
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-sm text-slate-400">Admin users</span>
                <span className="text-sm font-semibold text-violet-400">{stats.adminUsers}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-sm text-slate-400">Regular users</span>
                <span className="text-sm font-semibold text-blue-400">{stats.regularUsers}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-sm text-slate-400">Active</span>
                <span className="text-sm font-semibold text-emerald-400">{stats.activeUsers}</span>
              </div>
            </div>
          </div>

          {/* Document status */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5">
            <h3 className="text-sm font-semibold text-slate-400 mb-4">Document Status</h3>
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-sm text-slate-400">Pending</span>
                <span className="text-sm font-semibold text-amber-400">{stats.pendingDocuments}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-sm text-slate-400">Processing</span>
                <span className="text-sm font-semibold text-blue-400">{stats.processingDocuments}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-sm text-slate-400">Total</span>
                <span className="text-sm font-semibold text-slate-200">{stats.totalDocuments}</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Queries Over Time Chart */}
      {!loading && stats && stats.questionsOverTime.length > 0 && (
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6">
          <div className="flex items-center gap-2 mb-6">
            <TrendingUp className="w-4 h-4 text-blue-400" />
            <h2 className="text-sm font-semibold text-slate-300">AI Queries Over Time</h2>
            <span className="text-xs text-slate-500 ml-auto">Last 30 days · Platform-wide</span>
          </div>
          <ResponsiveContainer width="100%" height={200}>
            <LineChart data={stats.questionsOverTime}>
              <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
              <XAxis
                dataKey="date"
                stroke="#475569"
                tick={{ fill: '#64748b', fontSize: 11 }}
                tickFormatter={(d) => new Date(d).toLocaleDateString('en', { month: 'short', day: 'numeric' })}
              />
              <YAxis stroke="#475569" tick={{ fill: '#64748b', fontSize: 11 }} />
              <Tooltip
                contentStyle={{ background: '#1e293b', border: '1px solid #334155', borderRadius: '8px', color: '#f1f5f9' }}
                labelFormatter={(d) => new Date(String(d)).toLocaleDateString('en', { month: 'long', day: 'numeric' })}
              />
              <Line type="monotone" dataKey="questions" stroke="#3b82f6" strokeWidth={2} dot={{ fill: '#3b82f6', r: 3 }} activeDot={{ r: 5 }} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}

      {/* Users Table */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-800 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-slate-300 uppercase tracking-wider">All Users</h2>
          <span className="text-xs text-slate-500">{users.length} user{users.length !== 1 ? 's' : ''}</span>
        </div>
        {loading ? (
          <div className="p-6 space-y-3">
            {[1, 2, 3].map((i) => <div key={i} className="h-12 bg-slate-800 rounded-xl animate-pulse" />)}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-800">
                  <th className="px-6 py-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wider">User</th>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wider">Email</th>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wider">Role</th>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wider">Status</th>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wider">Joined</th>
                  <th className="px-6 py-3 text-right text-xs font-semibold text-slate-500 uppercase tracking-wider">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800">
                {users.map((u) => (
                  <tr key={u.id} className="hover:bg-slate-800/40 transition-colors">
                    <td className="px-6 py-3">
                      <div className="flex items-center gap-3">
                        <div className={`w-7 h-7 rounded-full flex items-center justify-center text-white text-xs font-bold
                          ${u.enabled ? 'bg-gradient-to-br from-blue-500 to-violet-600' : 'bg-slate-700'}`}>
                          {u.name.charAt(0).toUpperCase()}
                        </div>
                        <span className={`font-medium ${u.enabled ? 'text-slate-200' : 'text-slate-500'}`}>{u.name}</span>
                      </div>
                    </td>
                    <td className="px-6 py-3 text-slate-400">{u.email}</td>
                    <td className="px-6 py-3">
                      <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium ${
                        u.role === 'ADMIN' ? 'bg-violet-500/10 text-violet-400' : 'bg-blue-500/10 text-blue-400'
                      }`}>
                        {u.role === 'ADMIN' && <Shield className="w-3 h-3" />}
                        {u.role}
                      </span>
                    </td>
                    <td className="px-6 py-3">
                      <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium ${
                        u.enabled ? 'bg-emerald-500/10 text-emerald-400' : 'bg-red-500/10 text-red-400'
                      }`}>
                        {u.enabled ? <UserCheck className="w-3 h-3" /> : <UserX className="w-3 h-3" />}
                        {u.enabled ? 'Active' : 'Disabled'}
                      </span>
                    </td>
                    <td className="px-6 py-3 text-slate-500 text-xs">
                      {new Date(u.createdAt).toLocaleDateString('en', { month: 'short', day: 'numeric', year: 'numeric' })}
                    </td>
                    <td className="px-6 py-3">
                      <div className="flex items-center gap-2 justify-end">
                        {updatingUserId === u.id ? (
                          <Loader2 className="w-4 h-4 text-slate-500 animate-spin" />
                        ) : (
                          <>
                            <button
                              onClick={() => handleRoleToggle(u)}
                              className="px-2 py-1 text-xs font-medium text-slate-400 bg-slate-800 hover:bg-slate-700 hover:text-slate-200 rounded-lg transition-all"
                              title={`Switch to ${u.role === 'ADMIN' ? 'USER' : 'ADMIN'}`}
                            >
                              {u.role === 'ADMIN' ? '→ USER' : '→ ADMIN'}
                            </button>
                            <button
                              onClick={() => handleStatusToggle(u)}
                              className={`px-2 py-1 text-xs font-medium rounded-lg transition-all ${
                                u.enabled
                                  ? 'text-red-400 bg-red-500/10 hover:bg-red-500/20'
                                  : 'text-emerald-400 bg-emerald-500/10 hover:bg-emerald-500/20'
                              }`}
                              title={u.enabled ? 'Disable account' : 'Enable account'}
                            >
                              {u.enabled ? 'Disable' : 'Enable'}
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
