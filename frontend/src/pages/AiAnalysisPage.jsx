import React, { useState, useEffect } from 'react';
import {
  Sparkles,
  AlertTriangle,
  CheckCircle2,
  TrendingUp,
  Tags,
  Lightbulb,
  Play,
  FileJson,
} from 'lucide-react';
import { api } from '../api/client';
import { CategoryBadge, SentimentBadge, StatusBadge } from '../components/ui/Badges';

export function AiAnalysisPage({ dataSource, refreshTrigger, onNotify, onDataUpdated, onNavigate }) {
  const [aiStatus, setAiStatus] = useState(null);
  const [responses, setResponses] = useState([]);
  const [selectedId, setSelectedId] = useState('');
  const [analyzingSingle, setAnalyzingSingle] = useState(false);
  const [singleResult, setSingleResult] = useState(null);

  // Ad-hoc text analysis
  const [customFeedback, setCustomFeedback] = useState('');
  const [customSuggestions, setCustomSuggestions] = useState('');
  const [customDept, setCustomDept] = useState('Computer Science');
  const [analyzingCustom, setAnalyzingCustom] = useState(false);

  // Cohort Trend Analysis (Feature 5)
  const [trendLoading, setTrendLoading] = useState(false);
  const [trendResult, setTrendResult] = useState(null);

  // Batch processing
  const [batchLoading, setBatchLoading] = useState(false);

  const loadData = async () => {
    try {
      const [statusRes, respRes] = await Promise.all([
        api.getAiStatus(),
        api.getResponses({ source: dataSource }),
      ]);
      setAiStatus(statusRes);
      const list = respRes.responses || [];
      setResponses(list);
      if (!selectedId && list.length > 0) {
        setSelectedId(list[0].responseId);
        if (list[0].aiAnalysis) setSingleResult(list[0].aiAnalysis);
      }
    } catch (err) {
      onNotify?.('error', err.message);
    }
  };

  useEffect(() => {
    loadData();
  }, [dataSource, refreshTrigger]);

  const handleSelectResponse = (id) => {
    setSelectedId(id);
    const found = responses.find((r) => r.responseId === id);
    setSingleResult(found?.aiAnalysis || null);
  };

  const handleAnalyzeSelected = async () => {
    if (!selectedId) return;
    setAnalyzingSingle(true);
    try {
      const res = await api.analyzeResponse(selectedId);
      setSingleResult(res.response.aiAnalysis);
      setResponses((prev) => prev.map((r) => (r.responseId === selectedId ? res.response : r)));
      onNotify?.('success', `Gemini analysed ${selectedId} in ${res.meta?.latencyMs || 0}ms.`);
      onDataUpdated?.();
    } catch (err) {
      onNotify?.('error', err.message);
    } finally {
      setAnalyzingSingle(false);
    }
  };

  const handleAnalyzeCustom = async (e) => {
    e.preventDefault();
    if (!customFeedback.trim()) return;
    setAnalyzingCustom(true);
    try {
      const res = await api.analyzeText({
        department: customDept,
        studentFeedback: customFeedback,
        suggestions: customSuggestions,
      });
      setSingleResult(res.analysis);
      onNotify?.('success', `Custom text analysed via Gemini (${res.meta?.latencyMs || 0}ms).`);
    } catch (err) {
      onNotify?.('error', err.message);
    } finally {
      setAnalyzingCustom(false);
    }
  };

  const handleRunTrends = async () => {
    setTrendLoading(true);
    try {
      const res = await api.generateTrendAnalysis({ source: dataSource });
      setTrendResult(res);
      onNotify?.('success', `Trend analysis completed across ${res.meta?.analyzedCount || 0} responses.`);
    } catch (err) {
      onNotify?.('error', err.message);
    } finally {
      setTrendLoading(false);
    }
  };

  const handleBatchPending = async () => {
    setBatchLoading(true);
    try {
      const res = await api.batchProcessPending({ source: dataSource, includeFailed: true });
      onNotify?.(
        res.failed > 0 ? 'warning' : 'success',
        `Batch complete: ${res.succeeded} succeeded, ${res.failed} failed out of ${res.attempted} queued.`
      );
      loadData();
      onDataUpdated?.();
    } catch (err) {
      onNotify?.('error', err.message);
    } finally {
      setBatchLoading(false);
    }
  };

  const selectedRecord = responses.find((r) => r.responseId === selectedId);
  const pendingCount = responses.filter(
    (r) => !r.isIncomplete && !r.isInvalid && !r.isDuplicate && (r.processingStatus === 'Pending' || r.processingStatus === 'AI Failed')
  ).length;

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* Gemini API Readiness Banner */}
      <div
        className={`glass-card p-4 flex flex-wrap items-center justify-between gap-4 border-l-4 ${
          aiStatus?.configured ? 'border-l-emerald-500' : 'border-l-amber-500'
        }`}
      >
        <div className="flex items-center gap-3">
          {aiStatus?.configured ? (
            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
          ) : (
            <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0" />
          )}
          <div>
            <p className="text-sm font-bold text-slate-900">
              {aiStatus?.configured ? `Google Gemini API Connected (${aiStatus.model})` : 'Gemini API Key Not Configured'}
            </p>
            <p className="text-xs text-slate-600">{aiStatus?.message}</p>
          </div>
        </div>
        <div className="flex items-center gap-2.5">
          {!aiStatus?.configured && (
            <button onClick={() => onNavigate('integration')} className="btn-secondary !py-2 !px-3 !text-xs">
              Configure API Key
            </button>
          )}
          <button onClick={handleBatchPending} disabled={batchLoading || pendingCount === 0} className="btn-primary !py-2 !px-3.5 !text-xs">
            <Sparkles className={`w-3.5 h-3.5 ${batchLoading ? 'animate-spin' : ''}`} />
            {batchLoading ? 'Processing Queue...' : `Batch Analyse Pending (${pendingCount})`}
          </button>
        </div>
      </div>

      {/* Individual Response Analysis + Ad-hoc Analyzer */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <div className="glass-card p-6 space-y-4">
          <div>
            <h3 className="text-base font-bold text-slate-900">Analyse Stored Student Response</h3>
            <p className="text-xs text-slate-500">
              Runs Gemini classification, sentiment, summarisation, keyword extraction, and recommendations, and saves results.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row gap-2.5">
            <select
              value={selectedId}
              onChange={(e) => handleSelectResponse(e.target.value)}
              className="input-field flex-1"
            >
              {responses.map((r) => (
                <option key={r.responseId} value={r.responseId}>
                  {r.responseId} — {r.studentName || 'Unnamed'} ({r.processingStatus})
                </option>
              ))}
            </select>
            <button onClick={handleAnalyzeSelected} disabled={analyzingSingle || !selectedId} className="btn-primary shrink-0">
              <Play className="w-4 h-4" />
              {analyzingSingle ? 'Running Gemini...' : 'Run AI Analysis'}
            </button>
          </div>

          {selectedRecord && (
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200/80 space-y-2 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-bold text-slate-900">
                  {selectedRecord.studentName} • {selectedRecord.department} ({selectedRecord.registrationType})
                </span>
                <StatusBadge status={selectedRecord.processingStatus} />
              </div>
              <p className="text-slate-700 leading-relaxed">{selectedRecord.studentFeedback || 'No feedback text'}</p>
              {selectedRecord.suggestions && (
                <p className="text-slate-500">
                  <strong>Suggestion:</strong> {selectedRecord.suggestions}
                </p>
              )}
              {selectedRecord.lastError && (
                <p className="text-rose-600 font-medium">Last Error: {selectedRecord.lastError}</p>
              )}
            </div>
          )}

          {/* Ad-Hoc Test Analyzer */}
          <form onSubmit={handleAnalyzeCustom} className="pt-4 border-t border-slate-100 space-y-3">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Or Test Custom Feedback Text with Gemini
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <select
                value={customDept}
                onChange={(e) => setCustomDept(e.target.value)}
                className="input-field !py-2 !text-xs"
              >
                <option>Computer Science</option>
                <option>Data Science</option>
                <option>Electrical Engineering</option>
                <option>Mechanical Engineering</option>
                <option>Business Administration</option>
              </select>
              <input
                type="text"
                placeholder="Optional suggestion..."
                value={customSuggestions}
                onChange={(e) => setCustomSuggestions(e.target.value)}
                className="input-field !py-2 !text-xs"
              />
            </div>
            <textarea
              rows={2}
              placeholder="Paste any student feedback here to inspect live Gemini structured JSON output..."
              value={customFeedback}
              onChange={(e) => setCustomFeedback(e.target.value)}
              className="input-field text-xs"
            />
            <button type="submit" disabled={analyzingCustom || !customFeedback.trim()} className="btn-secondary !py-2 !text-xs">
              <Sparkles className="w-3.5 h-3.5 text-violet-600" />
              {analyzingCustom ? 'Analysing Text...' : 'Analyse Custom Text'}
            </button>
          </form>
        </div>

        {/* Structured JSON & Visual AI Output Panel */}
        <div className="glass-card p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <FileJson className="w-5 h-5 text-violet-600" />
              <div>
                <h3 className="text-base font-bold text-slate-900">Structured AI Output</h3>
                <p className="text-xs text-slate-500">Classification, Sentiment, Summary, Keywords, Topics & Recommendations</p>
              </div>
            </div>
            {singleResult?.aiSource && (
              <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-violet-50 text-violet-700 border border-violet-200">
                {singleResult.aiSource === 'gemini_api' ? 'Live Gemini API' : 'Sample Baseline'}
              </span>
            )}
          </div>

          {singleResult ? (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-2.5">
                <CategoryBadge category={singleResult.category} />
                <SentimentBadge sentiment={singleResult.sentiment} />
              </div>

              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-2">
                <p className="text-slate-800">
                  <strong>Summary:</strong> {singleResult.summary}
                </p>
                <div className="flex flex-wrap gap-1.5 items-center">
                  <strong className="text-slate-700">Keywords:</strong>
                  {(singleResult.keywords || []).map((k) => (
                    <span key={k} className="px-2 py-0.5 rounded-md bg-white border border-slate-200 text-indigo-700 font-medium">
                      {k}
                    </span>
                  ))}
                </div>
                <div className="flex flex-wrap gap-1.5 items-center">
                  <strong className="text-slate-700">Important Topics:</strong>
                  {(singleResult.importantTopics || []).map((t) => (
                    <span key={t} className="px-2 py-0.5 rounded-md bg-violet-100/70 text-violet-800 font-medium">
                      {t}
                    </span>
                  ))}
                </div>
              </div>

              <pre className="p-4 rounded-xl bg-navy-900 text-emerald-300 text-xs font-mono overflow-x-auto leading-relaxed">
                {JSON.stringify(
                  {
                    category: singleResult.category,
                    sentiment: singleResult.sentiment,
                    summary: singleResult.summary,
                    keywords: singleResult.keywords || [],
                    importantTopics: singleResult.importantTopics || [],
                    recommendations: singleResult.recommendations || [],
                  },
                  null,
                  2
                )}
              </pre>
            </div>
          ) : (
            <div className="py-16 text-center text-xs text-slate-400">
              Select a response and click <strong>Run AI Analysis</strong> to inspect the structured Gemini JSON output.
            </div>
          )}
        </div>
      </div>

      {/* Feature 5 & 6: Cohort Trend Analysis & AI Recommendations */}
      <div className="glass-card p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-navy-700 to-violet-600 text-white flex items-center justify-center">
              <TrendingUp className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">Cohort Trend Analysis & AI Recommendations</h3>
              <p className="text-xs text-slate-500">
                Synthesises common complaints, repeated suggestions, frequent issues, positive observations, and improvements via Gemini API.
              </p>
            </div>
          </div>

          <button onClick={handleRunTrends} disabled={trendLoading} className="btn-primary">
            <Sparkles className={`w-4 h-4 ${trendLoading ? 'animate-spin' : ''}`} />
            {trendLoading ? 'Synthesising Cohort Trends...' : 'Generate AI Trend Analysis'}
          </button>
        </div>

        {trendResult ? (
          <div className="space-y-4">
            <div className="p-4 rounded-xl bg-gradient-to-r from-indigo-50 to-violet-50 border border-violet-200 text-sm text-slate-800">
              <strong className="text-navy-800 block mb-1">Executive Summary ({trendResult.meta.analyzedCount} Responses • {trendResult.meta.model})</strong>
              {trendResult.trends.executiveSummary}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 text-xs">
              {[
                { title: 'Common Complaints', items: trendResult.trends.commonComplaints, color: 'border-rose-200 bg-rose-50/50', icon: AlertTriangle },
                { title: 'Repeated Suggestions', items: trendResult.trends.repeatedSuggestions, color: 'border-amber-200 bg-amber-50/50', icon: Lightbulb },
                { title: 'Frequently Mentioned Issues', items: trendResult.trends.frequentlyMentionedIssues, color: 'border-orange-200 bg-orange-50/50', icon: Tags },
                { title: 'Positive Observations', items: trendResult.trends.positiveObservations, color: 'border-emerald-200 bg-emerald-50/50', icon: CheckCircle2 },
                { title: 'Areas Requiring Improvement', items: trendResult.trends.areasRequiringImprovement, color: 'border-indigo-200 bg-indigo-50/50', icon: TrendingUp },
                { title: 'AI Recommendations', items: trendResult.trends.recommendations, color: 'border-violet-200 bg-violet-50/50', icon: Sparkles },
              ].map((box) => {
                const Icon = box.icon;
                return (
                  <div key={box.title} className={`p-4 rounded-xl border ${box.color} space-y-2`}>
                    <div className="flex items-center gap-2 font-bold text-slate-900">
                      <Icon className="w-4 h-4 text-slate-700" />
                      <span>{box.title}</span>
                    </div>
                    <ul className="list-disc list-inside space-y-1 text-slate-700">
                      {(box.items || []).map((it, idx) => (
                        <li key={idx}>{it}</li>
                      ))}
                    </ul>
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="py-10 text-center text-xs text-slate-400 border border-dashed border-slate-200 rounded-xl">
            Click <strong>Generate AI Trend Analysis</strong> to run Gemini across your active student responses.
          </div>
        )}
      </div>
    </div>
  );
}
