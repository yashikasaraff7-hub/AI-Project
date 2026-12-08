import React, { useState, useEffect } from 'react';
import {
  TerminalSquare,
  Play,
  Save,
  RotateCcw,
  CheckCircle2,
  XCircle,
  Clock,
  Columns2,
} from 'lucide-react';
import { api } from '../api/client';
import { StatusBadge } from '../components/ui/Badges';

export function PromptEngineeringPage({ dataSource, refreshTrigger, onNotify }) {
  const [prompts, setPrompts] = useState([]);
  const [history, setHistory] = useState([]);
  const [responses, setResponses] = useState([]);
  const [selectedPromptId, setSelectedPromptId] = useState('prompt_classification');
  const [editableTemplate, setEditableTemplate] = useState('');

  // Inputs for Prompt 1 & 2 vs Prompt 3
  const [selectedResponseId, setSelectedResponseId] = useState('');
  const [customInputText, setCustomInputText] = useState('');

  // Execution states
  const [execStatus, setExecStatus] = useState('Idle');
  const [execError, setExecError] = useState('');
  const [latestResult, setLatestResult] = useState(null);
  const [saving, setSaving] = useState(false);

  // Side-by-side comparison
  const [compareLeftId, setCompareLeftId] = useState('');
  const [compareRightId, setCompareRightId] = useState('');

  const loadData = async () => {
    try {
      const [promptRes, respRes] = await Promise.all([
        api.getPrompts(),
        api.getResponses({ source: dataSource }),
      ]);
      const pList = promptRes.prompts || [];
      setPrompts(pList);
      setHistory(promptRes.history || []);
      const rList = respRes.responses || [];
      setResponses(rList);

      const current = pList.find((p) => p.id === selectedPromptId) || pList[0];
      if (current) setEditableTemplate(current.template);
      if (!selectedResponseId && rList.length > 0) {
        setSelectedResponseId(rList[0].responseId);
      }
      if ((promptRes.history || []).length >= 2) {
        setCompareLeftId(promptRes.history[0].id);
        setCompareRightId(promptRes.history[1].id);
      } else if ((promptRes.history || []).length === 1) {
        setCompareLeftId(promptRes.history[0].id);
      }
    } catch (err) {
      onNotify?.('error', err.message);
    }
  };

  useEffect(() => {
    loadData();
  }, [dataSource, refreshTrigger]);

  const handleSelectPrompt = (id) => {
    setSelectedPromptId(id);
    const p = prompts.find((item) => item.id === id);
    if (p) setEditableTemplate(p.template);
    setExecStatus('Idle');
    setExecError('');
  };

  const handleSavePrompt = async () => {
    setSaving(true);
    try {
      const res = await api.updatePrompt(selectedPromptId, { template: editableTemplate });
      setPrompts(res.prompts);
      onNotify?.('success', 'Prompt template saved.');
    } catch (err) {
      onNotify?.('error', err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleResetPrompts = async () => {
    try {
      const res = await api.resetPrompts();
      setPrompts(res.prompts);
      const current = res.prompts.find((p) => p.id === selectedPromptId);
      if (current) setEditableTemplate(current.template);
      onNotify?.('success', 'Prompts reset to default templates.');
    } catch (err) {
      onNotify?.('error', err.message);
    }
  };

  const handleExecutePrompt = async () => {
    setExecStatus('Running');
    setExecError('');
    setLatestResult(null);
    try {
      const res = await api.executePrompt(selectedPromptId, {
        customTemplate: editableTemplate,
        responseId: selectedResponseId,
        customInputText: customInputText.trim() || undefined,
        source: dataSource,
        expectJson: true,
      });
      setLatestResult(res.result);
      setHistory(res.history || []);
      if (res.history?.length >= 2) {
        setCompareLeftId(res.history[0].id);
        setCompareRightId(res.history[1].id);
      }
      setExecStatus('Success');
      onNotify?.('success', `Prompt executed via Gemini (${res.result.qualityMetrics.latencyMs}ms).`);
    } catch (err) {
      setExecStatus('Failed');
      setExecError(err.message);
      onNotify?.('error', err.message);
      loadData();
    }
  };

  const currentPrompt = prompts.find((p) => p.id === selectedPromptId);
  const leftRun = history.find((h) => h.id === compareLeftId);
  const rightRun = history.find((h) => h.id === compareRightId);

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* Prompt Tabs */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {prompts.map((p) => {
          const active = p.id === selectedPromptId;
          return (
            <button
              key={p.id}
              onClick={() => handleSelectPrompt(p.id)}
              className={`glass-card p-4 text-left transition-all ${
                active ? 'ring-2 ring-violet-600 bg-gradient-to-br from-white to-violet-50/70' : 'hover:border-violet-200'
              }`}
            >
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-[11px] font-extrabold uppercase tracking-wider text-violet-700">{p.name}</span>
                <span className="px-2 py-0.5 rounded bg-slate-100 text-[10px] font-mono text-slate-600">
                  {p.variable}
                </span>
              </div>
              <p className="text-sm font-bold text-slate-900">{p.title}</p>
              <p className="text-xs text-slate-500 mt-1 line-clamp-2">{p.description}</p>
            </button>
          );
        })}
      </div>

      {/* Prompt Editor & Live Gemini Output */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        {/* Left: Prompt Editor & Input Binding */}
        <div className="glass-card p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <TerminalSquare className="w-5 h-5 text-violet-600" />
              <h3 className="text-base font-bold text-slate-900">{currentPrompt?.name || 'Prompt Editor'}</h3>
            </div>
            <div className="flex items-center gap-2">
              <button onClick={handleResetPrompts} className="btn-secondary !py-1.5 !px-3 !text-xs">
                <RotateCcw className="w-3.5 h-3.5" /> Reset Defaults
              </button>
              <button onClick={handleSavePrompt} disabled={saving} className="btn-secondary !py-1.5 !px-3 !text-xs">
                <Save className="w-3.5 h-3.5" /> {saving ? 'Saving...' : 'Save Prompt'}
              </button>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Editable Prompt Template (supports <code className="font-mono">{currentPrompt?.variable}</code>)
            </label>
            <textarea
              rows={10}
              value={editableTemplate}
              onChange={(e) => setEditableTemplate(e.target.value)}
              className="input-field font-mono text-xs leading-relaxed"
            />
          </div>

          {currentPrompt?.variable === '{{response}}' ? (
            <div className="space-y-3 pt-2 border-t border-slate-100">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Bind Stored Student Response to <code className="font-mono">{'{{response}}'}</code>
                </label>
                <select
                  value={selectedResponseId}
                  onChange={(e) => setSelectedResponseId(e.target.value)}
                  className="input-field text-xs"
                >
                  {responses.map((r) => (
                    <option key={r.responseId} value={r.responseId}>
                      {r.responseId} — {r.studentName} ({r.department})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Or Override with Custom Response Text
                </label>
                <textarea
                  rows={2}
                  placeholder="Leave blank to use selected response above..."
                  value={customInputText}
                  onChange={(e) => setCustomInputText(e.target.value)}
                  className="input-field text-xs"
                />
              </div>
            </div>
          ) : (
            <div className="p-3.5 rounded-xl bg-indigo-50/70 border border-indigo-200 text-xs text-indigo-900">
              This cohort report prompt automatically binds up to 30 responses from your active dataset (
              <strong>{dataSource}</strong>).
            </div>
          )}

          <div className="flex items-center justify-between pt-2">
            <div className="flex items-center gap-2 text-xs">
              <span className="font-semibold text-slate-500">Execution Status:</span>
              {execStatus === 'Running' && (
                <span className="inline-flex items-center gap-1 text-indigo-700 font-bold">
                  <Clock className="w-3.5 h-3.5 animate-spin" /> Running Gemini...
                </span>
              )}
              {execStatus === 'Success' && (
                <span className="inline-flex items-center gap-1 text-emerald-700 font-bold">
                  <CheckCircle2 className="w-3.5 h-3.5" /> Success
                </span>
              )}
              {execStatus === 'Failed' && (
                <span className="inline-flex items-center gap-1 text-rose-700 font-bold">
                  <XCircle className="w-3.5 h-3.5" /> Failed
                </span>
              )}
              {execStatus === 'Idle' && <span className="text-slate-400 font-medium">Ready</span>}
            </div>

            <button onClick={handleExecutePrompt} disabled={execStatus === 'Running'} className="btn-primary">
              <Play className="w-4 h-4" />
              {execStatus === 'Running' ? 'Executing...' : 'Execute Prompt'}
            </button>
          </div>
        </div>

        {/* Right: Generated Output & Quality/Relevance Metrics */}
        <div className="glass-card p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-base font-bold text-slate-900">Gemini Generated Output</h3>
              <p className="text-xs text-slate-500">Live response inspection & structural quality check</p>
            </div>
            {latestResult?.model && (
              <span className="px-2.5 py-1 rounded-full bg-violet-50 text-violet-700 text-xs font-bold border border-violet-200">
                {latestResult.model}
              </span>
            )}
          </div>

          {execError && (
            <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800">
              <strong>Execution Error:</strong> {execError}
            </div>
          )}

          {latestResult ? (
            <div className="space-y-4">
              {/* Quality & Relevance Diagnostics */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs">
                  <p className="text-slate-400 font-medium">Structure</p>
                  <p className="font-bold text-slate-900 mt-0.5">{latestResult.qualityMetrics.structureStatus}</p>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs">
                  <p className="text-slate-400 font-medium">JSON Keys</p>
                  <p className="font-bold text-slate-900 mt-0.5">{latestResult.qualityMetrics.keyCount}</p>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs">
                  <p className="text-slate-400 font-medium">Latency</p>
                  <p className="font-bold text-slate-900 mt-0.5">{latestResult.qualityMetrics.latencyMs} ms</p>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs">
                  <p className="text-slate-400 font-medium">Tokens / Words</p>
                  <p className="font-bold text-slate-900 mt-0.5">
                    {latestResult.qualityMetrics.totalTokens ?? '—'} / {latestResult.qualityMetrics.wordCount}w
                  </p>
                </div>
              </div>

              <pre className="p-4 rounded-xl bg-navy-900 text-emerald-300 text-xs font-mono overflow-x-auto max-h-[380px] leading-relaxed">
                {latestResult.parsedJson
                  ? JSON.stringify(latestResult.parsedJson, null, 2)
                  : latestResult.rawOutput}
              </pre>
            </div>
          ) : (
            <div className="py-20 text-center text-xs text-slate-400 border border-dashed border-slate-200 rounded-xl">
              Execute a prompt to view live Gemini output and quality metrics.
            </div>
          )}
        </div>
      </div>

      {/* Compare Prompt Results Side-by-Side */}
      <div className="glass-card p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Columns2 className="w-5 h-5 text-indigo-700" />
            <div>
              <h3 className="text-base font-bold text-slate-900">Compare Prompt Execution Results</h3>
              <p className="text-xs text-slate-500">Select any two prompt runs from execution history to compare outputs and quality</p>
            </div>
          </div>
        </div>

        {history.length === 0 ? (
          <p className="text-xs text-slate-400 py-6 text-center">
            No prompt runs recorded yet. Execute prompts above to compare results here.
          </p>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {[
              { label: 'Run A', selected: compareLeftId, setter: setCompareLeftId, run: leftRun },
              { label: 'Run B', selected: compareRightId, setter: setCompareRightId, run: rightRun },
            ].map((slot) => (
              <div key={slot.label} className="p-4 rounded-xl bg-slate-50 border border-slate-200/80 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-slate-700">{slot.label}</span>
                  <select
                    value={slot.selected}
                    onChange={(e) => slot.setter(e.target.value)}
                    className="input-field !py-1.5 !text-xs flex-1"
                  >
                    <option value="">Select an execution run...</option>
                    {history.map((h) => (
                      <option key={h.id} value={h.id}>
                        {h.promptName} — {h.inputSummary} ({h.status})
                      </option>
                    ))}
                  </select>
                </div>

                {slot.run ? (
                  <div className="space-y-2 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <StatusBadge status={slot.run.status} />
                      {slot.run.qualityMetrics && (
                        <span className="text-slate-500 font-medium">
                          {slot.run.qualityMetrics.structureStatus} • {slot.run.qualityMetrics.latencyMs}ms •{' '}
                          {slot.run.qualityMetrics.wordCount} words
                        </span>
                      )}
                    </div>
                    <pre className="p-3 rounded-xl bg-navy-900 text-slate-100 text-[11px] font-mono overflow-x-auto max-h-60">
                      {slot.run.error
                        ? `ERROR: ${slot.run.error}`
                        : slot.run.parsedJson
                          ? JSON.stringify(slot.run.parsedJson, null, 2)
                          : slot.run.rawOutput}
                    </pre>
                  </div>
                ) : (
                  <p className="text-xs text-slate-400 py-8 text-center">Select a run to compare.</p>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
