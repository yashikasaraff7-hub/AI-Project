import React, { useState, useEffect } from 'react';
import { Smile, Frown, Meh, Sparkles } from 'lucide-react';
import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Tooltip,
  Legend,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
} from 'recharts';
import { api } from '../api/client';
import { SentimentBadge, CategoryBadge, SourceBadge } from '../components/ui/Badges';

const SENTIMENT_COLORS = {
  Positive: '#10b981',
  Negative: '#f43f5e',
  Neutral: '#64748b',
};

export function SentimentAnalysisPage({ dataSource, refreshTrigger, onNotify, onDataUpdated }) {
  const [analytics, setAnalytics] = useState(null);
  const [responses, setResponses] = useState([]);
  const [sentimentFilter, setSentimentFilter] = useState('all');
  const [analyzingId, setAnalyzingId] = useState(null);

  const loadData = async () => {
    try {
      const [ana, resp] = await Promise.all([
        api.getAnalytics({ source: dataSource }),
        api.getResponses({ source: dataSource }),
      ]);
      setAnalytics(ana);
      setResponses(resp.responses || []);
    } catch (err) {
      onNotify?.('error', err.message);
    }
  };

  useEffect(() => {
    loadData();
  }, [dataSource, refreshTrigger]);

  const handleAnalyzeSentiment = async (id) => {
    setAnalyzingId(id);
    try {
      const res = await api.analyzeResponse(id);
      onNotify?.('success', `${id} sentiment -> ${res.response.aiAnalysis?.sentiment}`);
      loadData();
      onDataUpdated?.();
    } catch (err) {
      onNotify?.('error', err.message);
    } finally {
      setAnalyzingId(null);
    }
  };

  const stats = analytics?.stats || {};
  const sentimentDist = analytics?.charts?.sentimentDistribution || [];
  const deptSentiment = analytics?.charts?.departmentWise || [];

  const filteredResponses = responses.filter((r) => {
    if (sentimentFilter === 'all') return true;
    if (sentimentFilter === 'Unanalysed') return !r.aiAnalysis?.sentiment;
    return r.aiAnalysis?.sentiment === sentimentFilter;
  });

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* Sentiment KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {[
          {
            key: 'Positive',
            count: stats.positiveFeedback ?? 0,
            pct: sentimentDist.find((s) => s.name === 'Positive')?.percentage ?? 0,
            icon: Smile,
            cls: 'from-emerald-500 to-teal-600',
          },
          {
            key: 'Negative',
            count: stats.negativeFeedback ?? 0,
            pct: sentimentDist.find((s) => s.name === 'Negative')?.percentage ?? 0,
            icon: Frown,
            cls: 'from-rose-500 to-red-600',
          },
          {
            key: 'Neutral',
            count: stats.neutralFeedback ?? 0,
            pct: sentimentDist.find((s) => s.name === 'Neutral')?.percentage ?? 0,
            icon: Meh,
            cls: 'from-slate-500 to-slate-700',
          },
        ].map((card) => {
          const Icon = card.icon;
          const active = sentimentFilter === card.key;
          return (
            <button
              key={card.key}
              onClick={() => setSentimentFilter(active ? 'all' : card.key)}
              className={`glass-card-hover p-5 flex items-center justify-between text-left ${
                active ? 'ring-2 ring-violet-600' : ''
              }`}
            >
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-slate-500">{card.key} Feedback</p>
                <div className="flex items-baseline gap-2 mt-1">
                  <span className="text-3xl font-extrabold text-slate-900">{card.count}</span>
                  <span className="text-xs font-bold text-slate-500">({card.pct}% of analysed)</span>
                </div>
              </div>
              <div className={`w-12 h-12 rounded-2xl bg-gradient-to-br ${card.cls} text-white flex items-center justify-center shadow`}>
                <Icon className="w-6 h-6" />
              </div>
            </button>
          );
        })}
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="glass-card p-5">
          <h3 className="text-sm font-bold text-slate-900 mb-1">Overall Sentiment Ratio</h3>
          <p className="text-xs text-slate-500 mb-3">Percentage share across analysed student responses</p>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={sentimentDist} dataKey="value" nameKey="name" cx="50%" cy="50%" innerRadius={55} outerRadius={85}>
                  {sentimentDist.map((entry) => (
                    <Cell key={entry.name} fill={SENTIMENT_COLORS[entry.name] || '#64748b'} />
                  ))}
                </Pie>
                <Tooltip />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="glass-card p-5">
          <h3 className="text-sm font-bold text-slate-900 mb-1">Department-wise Sentiment Breakdown</h3>
          <p className="text-xs text-slate-500 mb-3">Positive vs Negative vs Neutral counts per department</p>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={deptSentiment}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="department" tick={{ fontSize: 10 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: '11px' }} />
                <Bar dataKey="positive" name="Positive" stackId="a" fill="#10b981" />
                <Bar dataKey="neutral" name="Neutral" stackId="a" fill="#64748b" />
                <Bar dataKey="negative" name="Negative" stackId="a" fill="#f43f5e" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Sentiment Response Feed */}
      <div className="glass-card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-sm font-bold text-slate-900">
            Student Feedback by Sentiment ({filteredResponses.length})
          </h3>
          <div className="flex flex-wrap gap-1.5">
            {['all', 'Positive', 'Negative', 'Neutral', 'Unanalysed'].map((f) => (
              <button
                key={f}
                onClick={() => setSentimentFilter(f)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all ${
                  sentimentFilter === f
                    ? 'bg-navy-800 text-white border-navy-800'
                    : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                }`}
              >
                {f === 'all' ? 'All' : f}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-3">
          {filteredResponses.map((r) => (
            <div key={r.responseId} className="p-4 rounded-xl bg-slate-50/80 border border-slate-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs font-bold text-slate-700">{r.responseId}</span>
                  <span className="text-sm font-bold text-slate-900">{r.studentName || 'Unnamed'}</span>
                  <span className="text-xs text-slate-500">({r.department} • Rating: {r.experienceRating ?? '—'}/5)</span>
                  <SourceBadge source={r.source} />
                </div>
                <p className="text-xs text-slate-700">{r.studentFeedback || 'No feedback text'}</p>
                {r.aiAnalysis?.summary && (
                  <p className="text-[11px] text-indigo-700 font-medium">AI Summary: {r.aiAnalysis.summary}</p>
                )}
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <CategoryBadge category={r.aiAnalysis?.category} />
                <SentimentBadge sentiment={r.aiAnalysis?.sentiment} />
                {!r.isIncomplete && !r.isInvalid && (
                  <button
                    onClick={() => handleAnalyzeSentiment(r.responseId)}
                    disabled={analyzingId === r.responseId}
                    className="btn-secondary !py-1.5 !px-2.5 !text-xs"
                    title="Analyse with Gemini"
                  >
                    <Sparkles className={`w-3.5 h-3.5 text-violet-600 ${analyzingId === r.responseId ? 'animate-spin' : ''}`} />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
