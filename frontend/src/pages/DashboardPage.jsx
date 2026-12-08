import React, { useState, useEffect } from 'react';
import {
  FileText,
  CheckCircle2,
  Clock,
  AlertTriangle,
  Copy,
  Smile,
  Frown,
  Meh,
  Sparkles,
  Download,
  RefreshCw,
  ArrowRight,
  Calendar,
  Activity,
} from 'lucide-react';
import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Tooltip,
  Legend,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  BarChart,
  Bar,
} from 'recharts';
import { api } from '../api/client';
import { StatusBadge, SentimentBadge, SourceBadge, CategoryBadge } from '../components/ui/Badges';

const PIE_COLORS = ['#1e3a8a', '#7c3aed', '#0ea5e9', '#10b981', '#f59e0b', '#ec4899', '#64748b'];
const SENTIMENT_COLORS = {
  Positive: '#10b981',
  Negative: '#f43f5e',
  Neutral: '#64748b',
};

export function DashboardPage({ dataSource, onNavigate, refreshTrigger, onNotify, onBatchAi, batchProcessing }) {
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  const loadAnalytics = async () => {
    setLoading(true);
    try {
      const data = await api.getAnalytics({
        source: dataSource,
        startDate,
        endDate,
      });
      setAnalytics(data);
    } catch (err) {
      onNotify?.('error', err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAnalytics();
  }, [dataSource, startDate, endDate, refreshTrigger]);

  const applyPreset = (days) => {
    if (!days) {
      setStartDate('');
      setEndDate('');
      return;
    }
    const end = new Date();
    const start = new Date();
    start.setDate(end.getDate() - days);
    setStartDate(start.toISOString().slice(0, 10));
    setEndDate(end.toISOString().slice(0, 10));
  };

  const handleExportCsv = async () => {
    try {
      const csv = await api.exportCsv({ source: dataSource, startDate, endDate });
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `forminsight-dashboard-${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
      URL.revokeObjectURL(url);
      onNotify?.('success', 'Exported response dataset to CSV.');
    } catch (err) {
      onNotify?.('error', err.message);
    }
  };

  const stats = analytics?.stats || {};
  const charts = analytics?.charts || {};

  const statCards = [
    { label: 'Total Responses', value: stats.totalResponses ?? 0, icon: FileText, tone: 'from-navy-700 to-indigo-600' },
    { label: 'Processed Responses', value: stats.processedResponses ?? 0, icon: CheckCircle2, tone: 'from-emerald-600 to-teal-500' },
    { label: 'Pending Responses', value: stats.pendingResponses ?? 0, icon: Clock, tone: 'from-amber-500 to-orange-500' },
    { label: 'Incomplete Responses', value: stats.incompleteResponses ?? 0, icon: AlertTriangle, tone: 'from-rose-500 to-pink-600' },
    { label: 'Duplicate Responses', value: stats.duplicateResponses ?? 0, icon: Copy, tone: 'from-orange-500 to-amber-600' },
    { label: 'Positive Feedback', value: stats.positiveFeedback ?? 0, icon: Smile, tone: 'from-emerald-500 to-green-600' },
    { label: 'Negative Feedback', value: stats.negativeFeedback ?? 0, icon: Frown, tone: 'from-rose-600 to-red-600' },
    { label: 'Neutral Feedback', value: stats.neutralFeedback ?? 0, icon: Meh, tone: 'from-slate-600 to-slate-700' },
  ];

  const totalForProgress = Math.max(stats.totalResponses || 1, 1);

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* Header Controls & Date Filters */}
      <div className="glass-card p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-600 mr-1">
            <Calendar className="w-4 h-4 text-violet-600" />
            <span>Date Filter:</span>
          </div>
          <button onClick={() => applyPreset(null)} className="btn-secondary !py-1.5 !px-3 !text-xs">
            All Time
          </button>
          <button onClick={() => applyPreset(7)} className="btn-secondary !py-1.5 !px-3 !text-xs">
            Last 7 Days
          </button>
          <button onClick={() => applyPreset(30)} className="btn-secondary !py-1.5 !px-3 !text-xs">
            Last 30 Days
          </button>
          <input
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className="input-field !w-auto !py-1.5 !px-2.5 !text-xs"
            aria-label="Start date"
          />
          <span className="text-xs text-slate-400">to</span>
          <input
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            className="input-field !w-auto !py-1.5 !px-2.5 !text-xs"
            aria-label="End date"
          />
        </div>

        {/* Quick Actions */}
        <div className="flex flex-wrap items-center gap-2">
          <button onClick={() => onNavigate('integration')} className="btn-secondary !py-2 !px-3 !text-xs">
            Connect Google Form
          </button>
          <button onClick={handleExportCsv} className="btn-secondary !py-2 !px-3 !text-xs">
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </button>
          <button onClick={onBatchAi} disabled={batchProcessing} className="btn-primary !py-2 !px-3.5 !text-xs">
            <Sparkles className="w-3.5 h-3.5" />
            {batchProcessing ? 'Running Gemini AI...' : 'Process Pending with AI'}
          </button>
        </div>
      </div>

      {/* 8 Required Stat Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-4 gap-4">
        {statCards.map((card) => {
          const Icon = card.icon;
          return (
            <div key={card.label} className="glass-card-hover p-5 flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">{card.label}</p>
                <p className="text-2xl sm:text-3xl font-extrabold text-slate-900 mt-1.5">
                  {loading ? '—' : card.value}
                </p>
              </div>
              <div
                className={`w-11 h-11 rounded-2xl bg-gradient-to-br ${card.tone} text-white flex items-center justify-center shadow-md`}
              >
                <Icon className="w-5 h-5" />
              </div>
            </div>
          );
        })}
      </div>

      {/* Charts Row 1: Category Pie + Sentiment Doughnut + Processing Status */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* 1. Response Category Distribution – Pie Chart */}
        <div className="glass-card p-5">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h3 className="text-sm font-bold text-slate-900">Response Category Distribution</h3>
              <p className="text-xs text-slate-500">AI-classified feedback categories</p>
            </div>
          </div>
          <div className="h-64">
            {(charts.categoryDistribution || []).length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={charts.categoryDistribution}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    outerRadius={80}
                    label={({ percent }) => `${Math.round(percent * 100)}%`}
                  >
                    {charts.categoryDistribution.map((entry, idx) => (
                      <Cell key={entry.name} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                  <Legend wrapperStyle={{ fontSize: '11px' }} />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-xs text-slate-400">
                No AI-categorised responses in current filter.
              </div>
            )}
          </div>
        </div>

        {/* 2. Sentiment Distribution – Doughnut Chart */}
        <div className="glass-card p-5">
          <div className="mb-3">
            <h3 className="text-sm font-bold text-slate-900">Sentiment Distribution</h3>
            <p className="text-xs text-slate-500">Positive, Negative & Neutral feedback ratio</p>
          </div>
          <div className="h-64">
            {stats.analyzedTotal > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={charts.sentimentDistribution}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={52}
                    outerRadius={82}
                    paddingAngle={4}
                  >
                    {(charts.sentimentDistribution || []).map((entry) => (
                      <Cell key={entry.name} fill={SENTIMENT_COLORS[entry.name] || '#64748b'} />
                    ))}
                  </Pie>
                  <Tooltip />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-xs text-slate-400">
                Run AI analysis to generate sentiment distribution.
              </div>
            )}
          </div>
        </div>

        {/* Processing Status & Activity Overview */}
        <div className="glass-card p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-sm font-bold text-slate-900">Processing Status</h3>
                <p className="text-xs text-slate-500">Pipeline throughput & quality health</p>
              </div>
              <Activity className="w-4 h-4 text-violet-600" />
            </div>
            <div className="space-y-3.5">
              {[
                { label: 'Processed', count: analytics?.statusCounts?.Processed ?? 0, bar: 'bg-emerald-500' },
                { label: 'Pending Queue', count: analytics?.statusCounts?.Pending ?? 0, bar: 'bg-amber-500' },
                { label: 'Flagged (Incomplete / Dup / Invalid)', count: analytics?.statusCounts?.Flagged ?? 0, bar: 'bg-rose-500' },
                { label: 'AI Failed (Retry Ready)', count: analytics?.statusCounts?.['AI Failed'] ?? 0, bar: 'bg-red-600' },
              ].map((item) => {
                const pct = Math.round((item.count / totalForProgress) * 100);
                return (
                  <div key={item.label}>
                    <div className="flex justify-between text-xs font-medium mb-1">
                      <span className="text-slate-700">{item.label}</span>
                      <span className="text-slate-900 font-bold">
                        {item.count} ({pct}%)
                      </span>
                    </div>
                    <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                      <div className={`h-full ${item.bar} rounded-full transition-all duration-500`} style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="mt-5 pt-4 border-t border-slate-100 flex items-center justify-between">
            <div>
              <p className="text-[11px] text-slate-500 uppercase font-semibold">Avg Experience Rating</p>
              <p className="text-xl font-extrabold text-navy-700">{stats.averageRating || '0.00'} / 5.0</p>
            </div>
            <button onClick={() => onNavigate('automation')} className="btn-secondary !py-1.5 !px-3 !text-xs">
              Automation Logs <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Charts Row 2: Monthly Trends Line Chart + Department-wise Bar Chart + Registration Statistics Bar Chart */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        {/* 3. Monthly Response Trends – Line Chart */}
        <div className="glass-card p-5">
          <div className="mb-3">
            <h3 className="text-sm font-bold text-slate-900">Monthly Response Trends</h3>
            <p className="text-xs text-slate-500">Total vs processed submissions over time</p>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={charts.monthlyTrends || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: '11px' }} />
                <Line type="monotone" dataKey="total" name="Total" stroke="#1e3a8a" strokeWidth={2.5} dot={{ r: 4 }} />
                <Line type="monotone" dataKey="processed" name="Processed" stroke="#7c3aed" strokeWidth={2.5} dot={{ r: 4 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* 4. Department-wise Responses – Bar Chart */}
        <div className="glass-card p-5">
          <div className="mb-3">
            <h3 className="text-sm font-bold text-slate-900">Department-wise Responses</h3>
            <p className="text-xs text-slate-500">Submission volume across academic departments</p>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={charts.departmentWise || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="department" tick={{ fontSize: 10 }} interval={0} angle={-15} textAnchor="end" height={50} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="count" name="Responses" fill="#4f46e5" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* 5. Registration Statistics – Bar Chart */}
        <div className="glass-card p-5">
          <div className="mb-3">
            <h3 className="text-sm font-bold text-slate-900">Registration Statistics</h3>
            <p className="text-xs text-slate-500">Breakdown by registration / inquiry type</p>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={charts.registrationStats || []} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11 }} />
                <YAxis type="category" dataKey="type" width={120} tick={{ fontSize: 10 }} />
                <Tooltip />
                <Bar dataKey="count" name="Submissions" fill="#7c3aed" radius={[0, 6, 6, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Recent Submissions & Latest AI Insights */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Recent Submissions */}
        <div className="glass-card p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-bold text-slate-900">Recent Submissions</h3>
              <p className="text-xs text-slate-500">Latest student form entries & status</p>
            </div>
            <button onClick={() => onNavigate('responses')} className="text-xs font-semibold text-violet-700 hover:underline">
              View All
            </button>
          </div>
          <div className="space-y-3">
            {(analytics?.recentSubmissions || []).map((item) => (
              <div
                key={item.responseId}
                className="p-3.5 rounded-xl bg-slate-50/80 border border-slate-100 flex items-start justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-bold text-slate-900">{item.studentName || 'Unnamed'}</span>
                    <span className="text-[11px] font-mono text-slate-400">{item.responseId}</span>
                    <SourceBadge source={item.source} />
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {item.department || 'No Dept'} • {item.registrationType || 'General'} •{' '}
                    {new Date(item.timestamp).toLocaleDateString()}
                  </p>
                  <p className="text-xs text-slate-700 mt-1.5 line-clamp-2">
                    {item.studentFeedback || <span className="italic text-slate-400">No feedback text provided</span>}
                  </p>
                </div>
                <div className="flex flex-col items-end gap-1.5 shrink-0">
                  <StatusBadge status={item.processingStatus} />
                  {item.aiAnalysis?.sentiment && <SentimentBadge sentiment={item.aiAnalysis.sentiment} />}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Latest AI Insights */}
        <div className="glass-card p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-bold text-slate-900">Latest AI Insights</h3>
              <p className="text-xs text-slate-500">Recent summaries & automated recommendations</p>
            </div>
            <button onClick={() => onNavigate('ai-analysis')} className="text-xs font-semibold text-violet-700 hover:underline">
              Open AI Lab
            </button>
          </div>
          <div className="space-y-3">
            {(analytics?.latestAiInsights || []).length > 0 ? (
              analytics.latestAiInsights.map((ins) => (
                <div
                  key={ins.responseId}
                  className="p-3.5 rounded-xl bg-gradient-to-br from-white to-violet-50/50 border border-violet-100"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                    <div className="flex items-center gap-2">
                      <CategoryBadge category={ins.category} />
                      <SentimentBadge sentiment={ins.sentiment} />
                    </div>
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                      {ins.aiSource === 'gemini_api' ? 'Gemini API Live' : 'Sample Baseline'}
                    </span>
                  </div>
                  <p className="text-xs text-slate-800 font-medium leading-relaxed">{ins.summary}</p>
                  {ins.recommendations?.[0] && (
                    <p className="text-[11px] text-violet-800 mt-2 bg-violet-100/60 px-2.5 py-1.5 rounded-lg">
                      <span className="font-bold">Recommendation:</span> {ins.recommendations[0]}
                    </p>
                  )}
                </div>
              ))
            ) : (
              <div className="text-center py-10 text-xs text-slate-400">
                No AI insights generated yet for this filter.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
