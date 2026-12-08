import React, { useState, useEffect } from 'react';
import { FlaskConical, Play, CheckCircle2, XCircle, Clock } from 'lucide-react';
import { api } from '../api/client';
import { StatusBadge } from '../components/ui/Badges';

export function TestingValidationPage({ onNotify }) {
  const [testCases, setTestCases] = useState([]);
  const [resultsMap, setResultsMap] = useState({});
  const [runningId, setRunningId] = useState(null);
  const [runningAll, setRunningAll] = useState(false);

  useEffect(() => {
    api
      .getTestCases()
      .then((res) => setTestCases(res.tests || []))
      .catch((err) => onNotify?.('error', err.message));
  }, []);

  const handleRunOne = async (testId) => {
    setRunningId(testId);
    try {
      const res = await api.runTestCase(testId);
      setResultsMap((prev) => ({ ...prev, [testId]: res.result }));
      onNotify?.(
        res.result.status === 'Passed' ? 'success' : 'warning',
        `${testId} (${res.result.scenario}): ${res.result.status}`
      );
    } catch (err) {
      onNotify?.('error', err.message);
    } finally {
      setRunningId(null);
    }
  };

  const handleRunAll = async () => {
    setRunningAll(true);
    try {
      const res = await api.runTestCase('ALL');
      const nextMap = {};
      for (const r of res.results || []) {
        nextMap[r.id] = r;
      }
      setResultsMap(nextMap);
      onNotify?.(
        res.failed === 0 ? 'success' : 'warning',
        `Test Suite Complete: ${res.passed}/${res.total} passed (${res.passRate}%).`
      );
    } catch (err) {
      onNotify?.('error', err.message);
    } finally {
      setRunningAll(false);
    }
  };

  const executedResults = Object.values(resultsMap);
  const passedCount = executedResults.filter((r) => r.status === 'Passed').length;
  const failedCount = executedResults.filter((r) => r.status === 'Failed').length;
  const passRate = executedResults.length ? Math.round((passedCount / executedResults.length) * 100) : 0;

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* Header & Summary */}
      <div className="glass-card p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-navy-800 to-violet-600 text-white flex items-center justify-center shadow">
            <FlaskConical className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base font-bold text-slate-900">Automated Validation & Resilience Test Suite</h3>
            <p className="text-xs text-slate-500">
              Executes real validation, duplicate detection, persistence, and Gemini API error-handling assertions on the backend.
            </p>
          </div>
        </div>

        <button onClick={handleRunAll} disabled={runningAll} className="btn-primary">
          <Play className={`w-4 h-4 ${runningAll ? 'animate-pulse' : ''}`} />
          {runningAll ? 'Running All 5 Tests...' : 'Run All 5 Tests'}
        </button>
      </div>

      {/* Real Calculated Scoreboard */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="glass-card p-4">
          <p className="text-[11px] font-bold uppercase text-slate-500">Executed Scenarios</p>
          <p className="text-2xl font-extrabold text-slate-900 mt-1">
            {executedResults.length} / {testCases.length}
          </p>
        </div>
        <div className="glass-card p-4">
          <p className="text-[11px] font-bold uppercase text-emerald-700">Passed</p>
          <p className="text-2xl font-extrabold text-emerald-700 mt-1 flex items-center gap-2">
            {passedCount} <CheckCircle2 className="w-5 h-5" />
          </p>
        </div>
        <div className="glass-card p-4">
          <p className="text-[11px] font-bold uppercase text-rose-700">Failed</p>
          <p className="text-2xl font-extrabold text-rose-700 mt-1 flex items-center gap-2">
            {failedCount} <XCircle className="w-5 h-5" />
          </p>
        </div>
        <div className="glass-card p-4">
          <p className="text-[11px] font-bold uppercase text-indigo-700">Actual Pass Rate</p>
          <p className="text-2xl font-extrabold text-indigo-700 mt-1">
            {executedResults.length ? `${passRate}%` : '—'}
          </p>
        </div>
      </div>

      {/* Test Cases Table */}
      <div className="glass-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase text-[11px] tracking-wider">
                <th className="py-3.5 px-4 font-bold">Test Case ID</th>
                <th className="py-3.5 px-4 font-bold">Test Scenario</th>
                <th className="py-3.5 px-4 font-bold min-w-[220px]">Input</th>
                <th className="py-3.5 px-4 font-bold min-w-[200px]">Expected Result</th>
                <th className="py-3.5 px-4 font-bold min-w-[220px]">Actual Result</th>
                <th className="py-3.5 px-4 font-bold">Pass/Fail Status</th>
                <th className="py-3.5 px-4 font-bold text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {testCases.map((tc) => {
                const res = resultsMap[tc.id];
                const isRunning = runningId === tc.id || runningAll;
                return (
                  <tr key={tc.id} className="align-top hover:bg-slate-50/70">
                    <td className="py-4 px-4 font-mono font-bold text-navy-700 whitespace-nowrap">{tc.id}</td>
                    <td className="py-4 px-4">
                      <p className="font-bold text-slate-900">{tc.scenario}</p>
                      <p className="text-[11px] text-slate-500 mt-0.5">{tc.description}</p>
                    </td>
                    <td className="py-4 px-4">
                      <pre className="p-2.5 rounded-lg bg-slate-900 text-slate-100 text-[10px] font-mono overflow-x-auto max-w-[260px]">
                        {JSON.stringify(res?.input || tc.sampleInput, null, 2)}
                      </pre>
                    </td>
                    <td className="py-4 px-4 text-slate-700 leading-relaxed">{tc.expectedResult}</td>
                    <td className="py-4 px-4">
                      {isRunning ? (
                        <span className="inline-flex items-center gap-1.5 text-indigo-600 font-semibold">
                          <Clock className="w-3.5 h-3.5 animate-spin" /> Executing...
                        </span>
                      ) : res ? (
                        <div className="space-y-1">
                          <p className="text-slate-800 leading-relaxed">{res.actualResult}</p>
                          <p className="text-[10px] text-slate-400">Duration: {res.durationMs}ms</p>
                        </div>
                      ) : (
                        <span className="text-slate-400 italic">Not executed yet</span>
                      )}
                    </td>
                    <td className="py-4 px-4 whitespace-nowrap">
                      {res ? <StatusBadge status={res.status} /> : <span className="text-slate-400">—</span>}
                    </td>
                    <td className="py-4 px-4 text-right whitespace-nowrap">
                      <button
                        onClick={() => handleRunOne(tc.id)}
                        disabled={isRunning}
                        className="btn-secondary !py-1.5 !px-3 !text-xs"
                      >
                        <Play className="w-3 h-3 text-violet-600" />
                        Run Test
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
