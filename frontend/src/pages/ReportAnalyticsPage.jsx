import React, { useState, useEffect } from 'react';
import { BarChart3, Download, Sparkles, Printer, Hash } from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  AreaChart,
  Area,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import { api } from '../api/client';

const CATEGORIES = [
  'Student Registration',
  'Academic Feedback',
  'General Feedback',
  'Technical Issues',
  'Event Feedback',
  'Suggestions',
  'Other',
];

const COLORS = ['#1e3a8a', '#7c3aed', '#0ea5e9', '#10b981', '#f59e0b', '#ec4899', '#64748b'];

export function ReportAnalyticsPage({ dataSource, refreshTrigger, onNotify }) {
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);

  const [department, setDepartment] = useState('all');
  const [category, setCategory] = useState('all');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  const [aiReport, setAiReport] = useState(null);
  const [generatingAi, setGeneratingAi] = useState(false);

  const loadAnalytics = async () => {
    setLoading(true);
    try {
      const data = await api.getAnalytics({
        source: dataSource,
        department,
        category,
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
  }, [dataSource, department, category, startDate, endDate, refreshTrigger]);

  const handleGenerateAiReport = async () => {
    setGeneratingAi(true);
    try {
      const res = await api.generateTrendAnalysis({
        source: dataSource,
        department,
        category,
        startDate,
        endDate,
      });
      setAiReport(res);
      onNotify?.('success', 'AI Analytics Report generated via Gemini.');
    } catch (err) {
      onNotify?.('error', err.message);
    } finally {
      setGeneratingAi(false);
    }
  };

  const handleExportCsv = async () => {
    try {
      const csv = await api.exportCsv({ source: dataSource, department, category, startDate, endDate });
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `forminsight-analytics-report-${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
      URL.revokeObjectURL(url);
      onNotify?.('success', 'Analytics dataset exported to CSV.');
    } catch (err) {
      onNotify?.('error', err.message);
    }
  };

  const stats = analytics?.stats || {};
  const charts = analytics?.charts || {};
  const sentimentDist = charts.sentimentDistribution || [];
  const departments = analytics?.departments || [];

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* Filters & Report Export Bar */}
      <div className="glass-card p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <select value={department} onChange={(e) => setDepartment(e.target.value)} className="input-field !w-auto !py-2 !text-xs">
            <option value="all">All Departments</option>
            {departments.map((d) => (
              <option key={d} value={d}>{d}</option>
            ))}
          </select>

          <select value={category} onChange={(e) => setCategory(e.target.value)} className="input-field !w-auto !py-2 !text-xs">
            <option value="all">All Categories</option>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>

          <input
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className="input-field !w-auto !py-2 !text-xs"
          />
          <input
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            className="input-field !w-auto !py-2 !text-xs"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button onClick={() => window.print()} className="btn-secondary !py-2 !px-3 !text-xs">
            <Printer className="w-3.5 h-3.5" /> Print Report
          </button>
          <button onClick={handleExportCsv} className="btn-secondary !py-2 !px-3 !text-xs">
            <Download className="w-3.5 h-3.5" /> Export CSV
          </button>
          <button onClick={handleGenerateAiReport} disabled={generatingAi} className="btn-primary !py-2 !px-3.5 !text-xs">
            <Sparkles className={`w-3.5 h-3.5 ${generatingAi ? 'animate-spin' : ''}`} />
            {generatingAi ? 'Synthesising...' : 'Generate AI Insights'}
          </button>
        </div>
      </div>

      {/* Key Percentages & Totals */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="glass-card p-4">
          <p className="text-[11px] font-bold uppercase text-slate-500">Total Submissions</p>
          <p className="text-2xl font-extrabold text-slate-900 mt-1">{loading ? '—' : stats.totalResponses ?? 0}</p>
        </div>
        <div className="glass-card p-4">
          <p className="text-[11px] font-bold uppercase text-slate-500">Avg Experience Rating</p>
          <p className="text-2xl font-extrabold text-indigo-700 mt-1">{stats.averageRating || '0.00'} / 5</p>
        </div>
        {sentimentDist.map((s) => (
          <div key={s.name} className="glass-card p-4">
            <p className="text-[11px] font-bold uppercase text-slate-500">{s.name} Sentiment</p>
            <p className="text-2xl font-extrabold text-slate-900 mt-1">
              {s.percentage}% <span className="text-xs font-semibold text-slate-400">({s.value})</span>
            </p>
          </div>
        ))}
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="glass-card p-5">
          <h3 className="text-sm font-bold text-slate-900 mb-1">Feedback & Sentiment Trends Over Time</h3>
          <p className="text-xs text-slate-500 mb-3">Monthly total submissions vs positive & negative sentiment</p>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={charts.monthlyTrends || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: '11px' }} />
                <Area type="monotone" dataKey="total" name="Total" stroke="#1e3a8a" fill="#e0e7ff" />
                <Area type="monotone" dataKey="positive" name="Positive" stroke="#10b981" fill="#d1fae5" />
                <Area type="monotone" dataKey="negative" name="Negative" stroke="#f43f5e" fill="#ffe4e6" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="glass-card p-5">
          <h3 className="text-sm font-bold text-slate-900 mb-1">Response Categories Breakdown</h3>
          <p className="text-xs text-slate-500 mb-3">Distribution across AI-assigned classification buckets</p>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={charts.categoryDistribution || []}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  outerRadius={82}
                  label
                >
                  {(charts.categoryDistribution || []).map((entry, idx) => (
                    <Cell key={entry.name} fill={COLORS[idx % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: '11px' }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Department-wise Statistics Table + Registration Bar Chart */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <div className="glass-card p-5 overflow-x-auto">
          <div className="flex items-center gap-2 mb-3">
            <BarChart3 className="w-4 h-4 text-indigo-700" />
            <h3 className="text-sm font-bold text-slate-900">Department-wise Statistics</h3>
          </div>
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500 uppercase">
                <th className="py-2 pr-3">Department</th>
                <th className="py-2 pr-3">Total</th>
                <th className="py-2 pr-3">Positive</th>
                <th className="py-2 pr-3">Negative</th>
                <th className="py-2 pr-3">Neutral</th>
                <th className="py-2">Avg Rating</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {(charts.departmentWise || []).map((d) => (
                <tr key={d.department}>
                  <td className="py-2.5 pr-3 font-semibold text-slate-800">{d.department}</td>
                  <td className="py-2.5 pr-3 font-bold text-slate-900">{d.count}</td>
                  <td className="py-2.5 pr-3 text-emerald-700 font-semibold">{d.positive}</td>
                  <td className="py-2.5 pr-3 text-rose-700 font-semibold">{d.negative}</td>
                  <td className="py-2.5 pr-3 text-slate-600">{d.neutral}</td>
                  <td className="py-2.5 font-semibold text-indigo-700">{d.avgRating || '—'} / 5</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="glass-card p-5">
          <h3 className="text-sm font-bold text-slate-900 mb-1">Registration Statistics</h3>
          <p className="text-xs text-slate-500 mb-3">Submissions grouped by registration or inquiry type</p>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={charts.registrationStats || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="type" tick={{ fontSize: 10 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="count" name="Count" fill="#7c3aed" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Frequently Mentioned Keywords & AI-Generated Insights */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="glass-card p-5 space-y-3">
          <div className="flex items-center gap-2">
            <Hash className="w-4 h-4 text-violet-600" />
            <h3 className="text-sm font-bold text-slate-900">Frequently Mentioned Keywords</h3>
          </div>
          {(analytics?.topKeywords || []).length > 0 ? (
            <div className="flex flex-wrap gap-2">
              {analytics.topKeywords.map((kw) => (
                <span
                  key={kw.keyword}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-gradient-to-r from-slate-50 to-violet-50 border border-violet-200/80 text-xs font-semibold text-slate-800"
                >
                  <span>{kw.keyword}</span>
                  <span className="px-1.5 py-0.5 rounded-md bg-violet-600 text-white text-[10px] font-bold">
                    {kw.count}
                  </span>
                </span>
              ))}
            </div>
          ) : (
            <p className="text-xs text-slate-400">No keywords extracted yet for current filters.</p>
          )}
        </div>

        <div className="glass-card p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900">AI-Generated Cohort Insights</h3>
            {aiReport?.meta?.model && (
              <span className="text-[11px] font-semibold text-violet-700">{aiReport.meta.model}</span>
            )}
          </div>
          {aiReport ? (
            <div className="space-y-3 text-xs">
              <p className="p-3 rounded-xl bg-indigo-50/70 border border-indigo-200 text-slate-800 leading-relaxed">
                {aiReport.trends.executiveSummary}
              </p>
              <div>
                <p className="font-bold text-slate-800 mb-1">Key Recommendations:</p>
                <ul className="list-disc list-inside space-y-1 text-slate-700">
                  {(aiReport.trends.recommendations || []).map((rec, i) => (
                    <li key={i}>{rec}</li>
                  ))}
                </ul>
              </div>
            </div>
          ) : (
            <div className="space-y-2.5 text-xs">
              {(analytics?.latestAiInsights || []).slice(0, 3).map((ins) => (
                <div key={ins.responseId} className="p-3 rounded-xl bg-slate-50 border border-slate-200/80">
                  <span className="font-bold text-indigo-800">{ins.category}:</span> {ins.summary}
                </div>
              ))}
              <p className="text-[11px] text-slate-400 pt-1">
                Click <strong>Generate AI Insights</strong> above for a live Gemini synthesis of all filtered responses.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
