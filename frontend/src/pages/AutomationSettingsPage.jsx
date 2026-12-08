import React, { useState, useEffect } from 'react';
import {
  Workflow,
  Play,
  Trash2,
  CheckCircle2,
  XCircle,
  Clock,
  Activity,
  ShieldCheck,
} from 'lucide-react';
import { api } from '../api/client';
import { StatusBadge } from '../components/ui/Badges';

const WORKFLOW_STEPS = [
  '1. Student submits Google Form',
  '2. Response stored in Google Sheets',
  '3. Apps Script onFormSubmit detects submission',
  '4. Payload validated (9 required fields & formats)',
  '5. Duplicate & incomplete records flagged',
  '6. Valid responses dispatched to AI queue',
  '7. Gemini AI analyses response (JSON)',
  '8. AI output written back to Google Sheets',
  '9. Dashboard & analytics refreshed',
  '10. Updated insights & recommendations live',
];

export function AutomationSettingsPage({ refreshTrigger, onNotify, onDataUpdated }) {
  const [overview, setOverview] = useState(null);
  const [loading, setLoading] = useState(true);
  const [runningQueue, setRunningQueue] = useState(false);

  const loadOverview = async () => {
    setLoading(true);
    try {
      const data = await api.getAutomationStatus();
      setOverview(data);
    } catch (err) {
      onNotify?.('error', err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadOverview();
  }, [refreshTrigger]);

  const handleToggleSetting = async (key, value) => {
    try {
      const res = await api.updateAutomationSettings({ [key]: value });
      setOverview(res);
      onNotify?.('success', `Updated automation setting (${key}).`);
    } catch (err) {
      onNotify?.('error', err.message);
    }
  };

  const handleRunPending = async () => {
    setRunningQueue(true);
    try {
      const res = await api.runPendingAutomation({ includeFailed: true });
      setOverview(res.overview);
      onNotify?.(
        res.queueResult.failed > 0 ? 'warning' : 'success',
        `Queue run complete: ${res.queueResult.succeeded} succeeded, ${res.queueResult.failed} failed.`
      );
      onDataUpdated?.();
    } catch (err) {
      onNotify?.('error', err.message);
    } finally {
      setRunningQueue(false);
    }
  };

  const handleClearLogs = async () => {
    try {
      const res = await api.clearAutomationLogs();
      setOverview(res);
      onNotify?.('success', 'Execution logs cleared.');
    } catch (err) {
      onNotify?.('error', err.message);
    }
  };

  const settings = overview?.settings || {};

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* KPI Metrics */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
        <div className="glass-card p-4">
          <p className="text-[11px] font-bold uppercase text-slate-500">Trigger Status</p>
          <p
            className={`text-xl font-extrabold mt-1 flex items-center gap-2 ${
              overview?.triggerStatus === 'Active' ? 'text-emerald-700' : 'text-amber-700'
            }`}
          >
            <Activity className="w-5 h-5" />
            {overview?.triggerStatus || '—'}
          </p>
        </div>
        <div className="glass-card p-4">
          <p className="text-[11px] font-bold uppercase text-slate-500">Last Execution</p>
          <p className="text-xs font-bold text-slate-800 mt-2">
            {overview?.lastExecution ? new Date(overview.lastExecution).toLocaleString() : 'No runs yet'}
          </p>
        </div>
        <div className="glass-card p-4">
          <p className="text-[11px] font-bold uppercase text-emerald-700">Successful Executions</p>
          <p className="text-2xl font-extrabold text-emerald-700 mt-1 flex items-center gap-2">
            {overview?.successfulExecutions ?? 0} <CheckCircle2 className="w-5 h-5" />
          </p>
        </div>
        <div className="glass-card p-4">
          <p className="text-[11px] font-bold uppercase text-rose-700">Failed Executions</p>
          <p className="text-2xl font-extrabold text-rose-700 mt-1 flex items-center gap-2">
            {overview?.failedExecutions ?? 0} <XCircle className="w-5 h-5" />
          </p>
        </div>
        <div className="glass-card p-4">
          <p className="text-[11px] font-bold uppercase text-amber-700">Pending Responses</p>
          <p className="text-2xl font-extrabold text-amber-700 mt-1 flex items-center gap-2">
            {overview?.pendingResponses ?? 0} <Clock className="w-5 h-5" />
          </p>
        </div>
      </div>

      {/* Automation Controls & 10-Step Pipeline */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <div className="glass-card p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-violet-600" />
              <h3 className="text-base font-bold text-slate-900">Trigger & Retry Controls</h3>
            </div>
            <button onClick={handleRunPending} disabled={runningQueue} className="btn-primary !py-2 !px-3.5 !text-xs">
              <Play className={`w-3.5 h-3.5 ${runningQueue ? 'animate-spin' : ''}`} />
              {runningQueue ? 'Processing Queue...' : 'Process Pending & Retry Failed'}
            </button>
          </div>

          <div className="space-y-3">
            {[
              {
                key: 'triggerActive',
                title: 'Apps Script Webhook Trigger Active',
                desc: 'Accepts real-time onFormSubmit notifications from Google Forms / Apps Script.',
              },
              {
                key: 'autoProcessOnSubmit',
                title: 'Automated Gemini AI Processing on Submit',
                desc: 'Automatically sends valid submissions for classification, sentiment, and summary.',
              },
              {
                key: 'duplicatePrevention',
                title: 'Duplicate Submission Prevention',
                desc: 'Flags duplicate Student ID / Email submissions and prevents redundant AI calls.',
              },
              {
                key: 'autoRetryFailed',
                title: 'Retry Handling for Failed AI Jobs',
                desc: 'Marks failed Gemini calls as AI Failed without losing original data and allows retries.',
              },
            ].map((item) => (
              <div
                key={item.key}
                className="flex items-center justify-between p-3.5 rounded-xl bg-slate-50 border border-slate-200/80 gap-4"
              >
                <div>
                  <p className="text-xs font-bold text-slate-900">{item.title}</p>
                  <p className="text-[11px] text-slate-500 mt-0.5">{item.desc}</p>
                </div>
                <button
                  onClick={() => handleToggleSetting(item.key, !settings[item.key])}
                  className={`w-12 h-6 rounded-full transition-colors p-0.5 shrink-0 ${
                    settings[item.key] ? 'bg-violet-600' : 'bg-slate-300'
                  }`}
                  aria-label={item.title}
                >
                  <div
                    className={`w-5 h-5 rounded-full bg-white shadow transition-transform ${
                      settings[item.key] ? 'translate-x-6' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* 10-Step Workflow Pipeline */}
        <div className="glass-card p-6 space-y-4">
          <div className="flex items-center gap-2">
            <Workflow className="w-5 h-5 text-indigo-700" />
            <div>
              <h3 className="text-base font-bold text-slate-900">End-to-End Automated Workflow</h3>
              <p className="text-xs text-slate-500">Google Forms → Apps Script → Backend Validation → Gemini AI → Google Sheets</p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {WORKFLOW_STEPS.map((step) => (
              <div
                key={step}
                className="p-2.5 rounded-xl bg-gradient-to-r from-slate-50 to-indigo-50/40 border border-slate-200/80 text-xs font-medium text-slate-800 flex items-center gap-2"
              >
                <span className="w-2 h-2 rounded-full bg-violet-600 shrink-0" />
                <span>{step}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Processing History & Execution Logs */}
      <div className="glass-card p-5 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold text-slate-900">Processing History & Execution Logs</h3>
            <p className="text-xs text-slate-500">Real-time audit trail of webhook events, AI jobs, and Sheets syncs</p>
          </div>
          <button onClick={handleClearLogs} className="btn-secondary !py-1.5 !px-3 !text-xs">
            <Trash2 className="w-3.5 h-3.5" /> Clear Logs
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500 uppercase text-[11px]">
                <th className="py-2.5 pr-4">Timestamp</th>
                <th className="py-2.5 pr-4">Action</th>
                <th className="py-2.5 pr-4">Response ID</th>
                <th className="py-2.5 pr-4">Status</th>
                <th className="py-2.5">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-slate-400">Loading execution logs...</td>
                </tr>
              ) : (overview?.logs || []).length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-slate-400">
                    No automation execution logs recorded yet. Submit a form or process pending responses to see logs.
                  </td>
                </tr>
              ) : (
                overview.logs.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50/70">
                    <td className="py-2.5 pr-4 text-slate-500 whitespace-nowrap">
                      {new Date(log.timestamp).toLocaleString()}
                    </td>
                    <td className="py-2.5 pr-4 font-mono font-bold text-slate-800">{log.action}</td>
                    <td className="py-2.5 pr-4 font-mono text-indigo-700">{log.responseId}</td>
                    <td className="py-2.5 pr-4">
                      <StatusBadge status={log.status} />
                    </td>
                    <td className="py-2.5 text-slate-700">{log.message}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
