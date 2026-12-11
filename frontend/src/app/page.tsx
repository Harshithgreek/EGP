'use client';

import { useEffect, useState } from 'react';
import api from '@/lib/api';
import { useAuth } from '@/contexts/AuthContext';
import { FileText, Database, MessageSquare, Clock, TrendingUp } from 'lucide-react';
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
} from 'recharts';

interface DashboardStats {
  totalDocuments: number;
  totalKnowledgeBases: number;
  totalQuestions: number;
  avgResponseTimeMs: number;
  questionsOverTime: Array<{ date: string; questions: number }>;
}

export default function DashboardPage() {
  const { user } = useAuth();
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get('/api/dashboard/stats')
      .then((r) => setStats(r.data))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const statCards = stats ? [
    {
      label: 'Total Documents',
      value: stats.totalDocuments.toLocaleString(),
      icon: FileText,
      color: 'text-blue-400',
      bg: 'bg-blue-500/10',
    },
    {
      label: 'Knowledge Bases',
      value: stats.totalKnowledgeBases.toLocaleString(),
      icon: Database,
      color: 'text-violet-400',
      bg: 'bg-violet-500/10',
    },
    {
      label: 'Total Questions',
      value: stats.totalQuestions.toLocaleString(),
      icon: MessageSquare,
      color: 'text-emerald-400',
      bg: 'bg-emerald-500/10',
    },
    {
      label: 'Avg Response Time',
      value: stats.avgResponseTimeMs > 0 ? `${(stats.avgResponseTimeMs / 1000).toFixed(1)}s` : '—',
      icon: Clock,
      color: 'text-amber-400',
      bg: 'bg-amber-500/10',
    },
  ] : [];

  return (
    <div className="p-8 space-y-8 animate-fade-in">
      {/* Header */}
      <div className="flex items-end justify-between">
        <div>
          <h1 className="text-3xl font-bold text-slate-100">Dashboard</h1>
          <p className="text-slate-400 mt-1">
            Welcome back, <span className="text-slate-200 font-medium">{user?.name}</span>
          </p>
        </div>
      </div>

      {/* Stat Cards */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
          {[1,2,3,4].map((i) => (
            <div key={i} className="bg-slate-900 border border-slate-800 rounded-2xl p-6 animate-pulse">
              <div className="w-10 h-10 bg-slate-800 rounded-xl mb-4" />
              <div className="h-4 bg-slate-800 rounded w-24 mb-2" />
              <div className="h-8 bg-slate-800 rounded w-16" />
            </div>
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
          {statCards.map((card) => {
            const Icon = card.icon;
            return (
              <div key={card.label} className="bg-slate-900 border border-slate-800 rounded-2xl p-6 hover:border-slate-700 transition-colors">
                <div className={`w-10 h-10 ${card.bg} rounded-xl flex items-center justify-center mb-4`}>
                  <Icon className={`w-5 h-5 ${card.color}`} />
                </div>
                <p className="text-sm text-slate-400 font-medium">{card.label}</p>
                <p className="text-3xl font-bold text-slate-100 mt-1">{card.value}</p>
              </div>
            );
          })}
        </div>
      )}

      {/* Chart */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6">
        <div className="flex items-center gap-2 mb-6">
          <TrendingUp className="w-5 h-5 text-blue-400" />
          <h2 className="text-lg font-semibold text-slate-100">Questions Over Time</h2>
          <span className="text-xs text-slate-500 ml-auto">Last 30 days</span>
        </div>

        {loading ? (
          <div className="h-64 bg-slate-800 rounded-xl animate-pulse" />
        ) : stats?.questionsOverTime && stats.questionsOverTime.length > 0 ? (
          <ResponsiveContainer width="100%" height={260}>
            <LineChart data={stats.questionsOverTime}>
              <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
              <XAxis
                dataKey="date"
                stroke="#475569"
                tick={{ fill: '#64748b', fontSize: 12 }}
                tickFormatter={(d) => new Date(d).toLocaleDateString('en', { month: 'short', day: 'numeric' })}
              />
              <YAxis stroke="#475569" tick={{ fill: '#64748b', fontSize: 12 }} />
              <Tooltip
                contentStyle={{ background: '#1e293b', border: '1px solid #334155', borderRadius: '8px', color: '#f1f5f9' }}
                labelFormatter={(d) => new Date(String(d)).toLocaleDateString('en', { month: 'long', day: 'numeric' })}
              />
              <Line
                type="monotone"
                dataKey="questions"
                stroke="#3b82f6"
                strokeWidth={2}
                dot={{ fill: '#3b82f6', r: 3 }}
                activeDot={{ r: 5 }}
              />
            </LineChart>
          </ResponsiveContainer>
        ) : (
          <div className="h-64 flex items-center justify-center">
            <div className="text-center">
              <MessageSquare className="w-10 h-10 text-slate-700 mx-auto mb-3" />
              <p className="text-slate-500 text-sm">No questions yet. Start chatting to see data here.</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
