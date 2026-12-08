import React, { useState, useEffect } from 'react';
import { Tags, Sparkles, Filter } from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Cell,
} from 'recharts';
import { api } from '../api/client';
import { CategoryBadge, SentimentBadge, StatusBadge, SourceBadge } from '../components/ui/Badges';

const ALL_CATEGORIES = [
  'Student Registration',
  'Academic Feedback',
  'General Feedback',
  'Technical Issues',
  'Event Feedback',
  'Suggestions',
  'Other',
];

const BAR_COLORS = ['#1e3a8a', '#7c3aed', '#0ea5e9', '#ef4444', '#10b981', '#f59e0b', '#64748b'];

export function ResponseCategorisationPage({ dataSource, refreshTrigger, onNotify, onDataUpdated }) {
  const [responses, setResponses] = useState([]);
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [loading, setLoading] = useState(true);
  const [analyzingId, setAnalyzingId] = useState(null);

  const loadResponses = async () => {
    setLoading(true);
    try {
      const res = await api.getResponses({ source: dataSource });
      setResponses(res.responses || []);
    } catch (err) {
      onNotify?.('error', err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadResponses();
  }, [dataSource, refreshTrigger]);

  const handleClassify = async (id) => {
    setAnalyzingId(id);
    try {
      const res = await api.analyzeResponse(id);
      setResponses((prev) => prev.map((r) => (r.responseId === id ? res.response : r)));
      onNotify?.('success', `Classified ${id} as ${res.response.aiAnalysis?.category}`);
      onDataUpdated?.();
    } catch (err) {
      onNotify?.('error', err.message);
    } finally {
      setAnalyzingId(null);
    }
  };

  const categorySummary = ALL_CATEGORIES.map((cat, idx) => ({
    category: cat,
    count: responses.filter((r) => r.aiAnalysis?.category === cat).length,
    color: BAR_COLORS[idx % BAR_COLORS.length],
  }));

  const uncategorisedCount = responses.filter((r) => !r.aiAnalysis?.category).length;

  const displayed = responses.filter((r) => {
    if (selectedCategory === 'all') return true;
    if (selectedCategory === 'uncategorised') return !r.aiAnalysis?.category;
    return r.aiAnalysis?.category === selectedCategory;
  });

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* Category Cards Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-8 gap-3">
        {categorySummary.map((item) => {
          const active = selectedCategory === item.category;
          return (
            <button
              key={item.category}
              onClick={() => setSelectedCategory(active ? 'all' : item.category)}
              className={`glass-card p-3.5 text-left transition-all ${
                active ? 'ring-2 ring-violet-600 bg-violet-50/40' : 'hover:border-violet-200'
              }`}
            >
              <div className="flex items-center justify-between mb-1">
                <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: item.color }} />
                <span className="text-lg font-extrabold text-slate-900">{item.count}</span>
              </div>
              <p className="text-xs font-semibold text-slate-700 leading-tight">{item.category}</p>
            </button>
          );
        })}

        <button
          onClick={() => setSelectedCategory(selectedCategory === 'uncategorised' ? 'all' : 'uncategorised')}
          className={`glass-card p-3.5 text-left transition-all ${
            selectedCategory === 'uncategorised' ? 'ring-2 ring-amber-500 bg-amber-50/40' : 'hover:border-amber-200'
          }`}
        >
          <div className="flex items-center justify-between mb-1">
            <span className="w-2.5 h-2.5 rounded-full bg-amber-400" />
            <span className="text-lg font-extrabold text-amber-700">{uncategorisedCount}</span>
          </div>
          <p className="text-xs font-semibold text-slate-700 leading-tight">Uncategorised</p>
        </button>
      </div>

      {/* Category Distribution Bar Chart */}
      <div className="glass-card p-5">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="text-sm font-bold text-slate-900">Category Volume Breakdown</h3>
            <p className="text-xs text-slate-500">Click any category card above to filter responses below</p>
          </div>
          {selectedCategory !== 'all' && (
            <button onClick={() => setSelectedCategory('all')} className="btn-secondary !py-1.5 !px-3 !text-xs">
              <Filter className="w-3.5 h-3.5" /> Show All Categories
            </button>
          )}
        </div>
        <div className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={categorySummary}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="category" tick={{ fontSize: 11 }} />
              <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
              <Tooltip />
              <Bar dataKey="count" name="Responses" radius={[6, 6, 0, 0]}>
                {categorySummary.map((entry) => (
                  <Cell key={entry.category} fill={entry.color} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Filtered Responses List */}
      <div className="glass-card p-5 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Tags className="w-4 h-4 text-violet-600" />
            <h3 className="text-sm font-bold text-slate-900">
              {selectedCategory === 'all'
                ? `All Responses (${displayed.length})`
                : `${selectedCategory} (${displayed.length})`}
            </h3>
          </div>
        </div>

        {loading ? (
          <p className="text-xs text-slate-400 py-8 text-center">Loading categorised responses...</p>
        ) : displayed.length === 0 ? (
          <p className="text-xs text-slate-400 py-8 text-center">No responses in this category.</p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {displayed.map((r) => (
              <div key={r.responseId} className="p-4 rounded-xl bg-slate-50/80 border border-slate-200/80 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-bold text-slate-700">{r.responseId}</span>
                    <SourceBadge source={r.source} />
                  </div>
                  <div className="flex items-center gap-1.5">
                    <CategoryBadge category={r.aiAnalysis?.category} />
                    <SentimentBadge sentiment={r.aiAnalysis?.sentiment} />
                  </div>
                </div>
                <div>
                  <p className="text-sm font-bold text-slate-900">
                    {r.studentName || 'Unnamed'} <span className="font-normal text-xs text-slate-500">• {r.department}</span>
                  </p>
                  <p className="text-xs text-slate-700 mt-1">{r.studentFeedback || 'No feedback text'}</p>
                </div>
                <div className="flex items-center justify-between pt-2 border-t border-slate-200/60">
                  <StatusBadge status={r.processingStatus} />
                  {!r.isIncomplete && !r.isInvalid && (
                    <button
                      onClick={() => handleClassify(r.responseId)}
                      disabled={analyzingId === r.responseId}
                      className="btn-secondary !py-1 !px-2.5 !text-xs"
                    >
                      <Sparkles className={`w-3 h-3 text-violet-600 ${analyzingId === r.responseId ? 'animate-spin' : ''}`} />
                      {r.aiAnalysis ? 'Re-classify' : 'Classify with Gemini'}
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
