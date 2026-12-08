import React, { useState, useEffect } from 'react';
import {
  CheckCircle2,
  XCircle,
  AlertTriangle,
  RefreshCw,
  FileSpreadsheet,
  KeyRound,
  Send,
  Copy,
  Check,
  ExternalLink,
  Code2,
  ShieldCheck,
} from 'lucide-react';
import { api } from '../api/client';

const FORM_FIELDS_SCHEMA = [
  { num: 1, name: 'Student Name', type: 'Short Answer', required: true },
  { num: 2, name: 'Email Address', type: 'Short Answer (Email Validation)', required: true },
  { num: 3, name: 'Student ID', type: 'Short Answer', required: true },
  { num: 4, name: 'Department', type: 'Dropdown', required: true },
  { num: 5, name: 'Year of Study', type: 'Dropdown', required: true },
  { num: 6, name: 'Registration Type', type: 'Multiple Choice / Dropdown', required: true },
  { num: 7, name: 'Experience Rating', type: 'Linear Scale (1 to 5)', required: true },
  { num: 8, name: 'Student Feedback', type: 'Paragraph', required: true },
  { num: 9, name: 'Suggestions for Improvement', type: 'Paragraph', required: false },
];

export function GoogleFormIntegrationPage({ onNotify, onDataUpdated }) {
  const [status, setStatus] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [testingGemini, setTestingGemini] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);

  const [configForm, setConfigForm] = useState({
    googleFormUrl: '',
    spreadsheetId: '',
    sheetName: 'Form Responses 1',
    serviceAccountEmail: '',
    privateKey: '',
    credentialsPath: '',
    geminiApiKey: '',
    geminiModel: 'gemini-2.5-flash',
    webhookSecret: '',
  });

  const [submissionForm, setSubmissionForm] = useState({
    studentName: '',
    email: '',
    studentId: '',
    department: 'Computer Science',
    yearOfStudy: '3rd Year',
    registrationType: 'Course Registration',
    experienceRating: 5,
    studentFeedback: '',
    suggestions: '',
  });
  const [submittingForm, setSubmittingForm] = useState(false);
  const [lastWebhookResult, setLastWebhookResult] = useState(null);

  const fetchStatus = async () => {
    setLoading(true);
    try {
      const data = await api.getIntegrationStatus();
      setStatus(data);
      setConfigForm((prev) => ({
        ...prev,
        googleFormUrl: data.config?.googleFormUrl || '',
        spreadsheetId: data.config?.spreadsheetId || '',
        sheetName: data.config?.sheetName || 'Form Responses 1',
        serviceAccountEmail: data.config?.serviceAccountEmail || '',
        credentialsPath: data.config?.credentialsPath || '',
        geminiModel: data.config?.geminiModel || 'gemini-2.5-flash',
      }));
    } catch (err) {
      onNotify?.('error', err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStatus();
  }, []);

  const handleSaveConfig = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        googleFormUrl: configForm.googleFormUrl,
        spreadsheetId: configForm.spreadsheetId,
        sheetName: configForm.sheetName,
        serviceAccountEmail: configForm.serviceAccountEmail,
        credentialsPath: configForm.credentialsPath,
        geminiModel: configForm.geminiModel,
      };
      if (configForm.privateKey.trim()) payload.privateKey = configForm.privateKey;
      if (configForm.geminiApiKey.trim()) payload.geminiApiKey = configForm.geminiApiKey;
      if (configForm.webhookSecret.trim()) payload.webhookSecret = configForm.webhookSecret;

      const res = await api.updateIntegrationConfig(payload);
      setStatus((prev) => ({ ...prev, sheets: res.sheets, gemini: res.gemini }));
      setConfigForm((prev) => ({ ...prev, privateKey: '', geminiApiKey: '' }));
      onNotify?.('success', 'Integration settings saved and connection status verified.');
      onDataUpdated?.();
    } catch (err) {
      onNotify?.('error', err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleSyncSheets = async () => {
    setSyncing(true);
    try {
      const res = await api.syncGoogleSheets();
      onNotify?.('success', `Fetched and synchronised ${res.syncedCount} responses from Google Sheets.`);
      onDataUpdated?.();
      fetchStatus();
    } catch (err) {
      onNotify?.('error', err.message);
    } finally {
      setSyncing(false);
    }
  };

  const handleTestGemini = async () => {
    setTestingGemini(true);
    try {
      const res = await api.testAiConnection();
      onNotify?.('success', `Gemini API verified (${res.model}, ${res.latencyMs}ms).`);
    } catch (err) {
      onNotify?.('error', err.message);
    } finally {
      setTestingGemini(false);
    }
  };

  const handleSubmitForm = async (e) => {
    e.preventDefault();
    setSubmittingForm(true);
    setLastWebhookResult(null);
    try {
      const res = await api.simulateFormWebhook(submissionForm);
      setLastWebhookResult(res);
      onNotify?.(
        res.aiError ? 'warning' : 'success',
        res.aiError
          ? `Submission stored (${res.responseId}), but AI processing reported: ${res.aiError.message}`
          : `Submission ${res.responseId} collected, validated (${res.validationStatus}), and processed!`
      );
      onDataUpdated?.();
    } catch (err) {
      onNotify?.('error', err.message);
    } finally {
      setSubmittingForm(false);
    }
  };

  const appsScriptSnippet = `// Paste into Google Sheets -> Extensions -> Apps Script (see apps-script/Code.gs)
function onFormSubmit(e) {
  var props = PropertiesService.getScriptProperties();
  var apiUrl = props.getProperty('FORMINSIGHT_API_URL');
  var secret = props.getProperty('WEBHOOK_SECRET');
  // Validates row, prevents duplicates, dispatches to backend with 3 retries,
  // and writes AI Category, Sentiment, Summary & Recommendations back to Sheet.
}`;

  const copySnippet = () => {
    navigator.clipboard.writeText(appsScriptSnippet);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2000);
  };

  const sheetsConnected = status?.sheets?.connected;
  const geminiReady = status?.gemini?.configured;

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* Honest Live Authorization Diagnostics Banner */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="glass-card p-5 border-l-4 border-l-indigo-600">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-700 flex items-center justify-center">
                <FileSpreadsheet className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900">Google Sheets & Form Authorization</h3>
                <p className="text-xs text-slate-500">Live service account verification</p>
              </div>
            </div>
            {loading ? (
              <span className="text-xs text-slate-400">Checking...</span>
            ) : sheetsConnected ? (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                <CheckCircle2 className="w-3.5 h-3.5" /> Authorized
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-amber-50 text-amber-800 border border-amber-200">
                <XCircle className="w-3.5 h-3.5" /> Not Connected
              </span>
            )}
          </div>

          <div className="mt-4 p-3 rounded-xl bg-slate-50 border border-slate-200/80 text-xs text-slate-700">
            {status?.sheets?.message || 'Checking Google Sheets API credentials...'}
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-2.5">
            <button onClick={fetchStatus} disabled={loading} className="btn-secondary !py-2 !px-3 !text-xs">
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              Check Integration Status
            </button>
            <button
              onClick={handleSyncSheets}
              disabled={syncing || !sheetsConnected}
              className="btn-primary !py-2 !px-3.5 !text-xs"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} />
              {syncing ? 'Fetching Rows...' : 'Fetch & Refresh Sheet Responses'}
            </button>
            {configForm.googleFormUrl && (
              <a
                href={configForm.googleFormUrl}
                target="_blank"
                rel="noreferrer"
                className="btn-secondary !py-2 !px-3 !text-xs"
              >
                Open Form <ExternalLink className="w-3.5 h-3.5" />
              </a>
            )}
          </div>
        </div>

        {/* Gemini API Status Card */}
        <div className="glass-card p-5 border-l-4 border-l-violet-600">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-violet-50 text-violet-700 flex items-center justify-center">
                <KeyRound className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900">Google Gemini AI Integration</h3>
                <p className="text-xs text-slate-500">Server-side API key status (never exposed to browser)</p>
              </div>
            </div>
            {geminiReady ? (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                <ShieldCheck className="w-3.5 h-3.5" /> Key Configured
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-rose-50 text-rose-700 border border-rose-200">
                <AlertTriangle className="w-3.5 h-3.5" /> Missing Key
              </span>
            )}
          </div>

          <div className="mt-4 p-3 rounded-xl bg-slate-50 border border-slate-200/80 text-xs text-slate-700">
            {status?.gemini?.message}
            {status?.gemini?.keyPreview && (
              <span className="ml-2 font-mono text-slate-500">({status.gemini.keyPreview})</span>
            )}
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-2.5">
            <button
              onClick={handleTestGemini}
              disabled={testingGemini || !geminiReady}
              className="btn-primary !py-2 !px-3.5 !text-xs"
            >
              {testingGemini ? 'Verifying...' : 'Test Gemini API Connection'}
            </button>
          </div>
        </div>
      </div>

      {/* Configuration Form + Interactive Google Form Submission */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        {/* Configure Google Form, Sheets & Gemini */}
        <form onSubmit={handleSaveConfig} className="glass-card p-6 space-y-4">
          <div>
            <h3 className="text-base font-bold text-slate-900">Configure Google Form & Sheets Connection</h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Credentials are stored securely on the Node.js backend. Share your target Google Sheet with the Service Account email as Editor.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">Google Form URL</label>
              <input
                type="url"
                placeholder="https://docs.google.com/forms/d/e/.../viewform"
                value={configForm.googleFormUrl}
                onChange={(e) => setConfigForm({ ...configForm, googleFormUrl: e.target.value })}
                className="input-field"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Google Spreadsheet ID *
              </label>
              <input
                type="text"
                placeholder="e.g. 1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms"
                value={configForm.spreadsheetId}
                onChange={(e) => setConfigForm({ ...configForm, spreadsheetId: e.target.value })}
                className="input-field font-mono text-xs"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Sheet Tab Name</label>
              <input
                type="text"
                placeholder="Form Responses 1"
                value={configForm.sheetName}
                onChange={(e) => setConfigForm({ ...configForm, sheetName: e.target.value })}
                className="input-field"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Google Service Account Email
              </label>
              <input
                type="email"
                placeholder="forminsight-sa@your-project.iam.gserviceaccount.com"
                value={configForm.serviceAccountEmail}
                onChange={(e) => setConfigForm({ ...configForm, serviceAccountEmail: e.target.value })}
                className="input-field font-mono text-xs"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Service Account Private Key (leave blank to keep existing)
              </label>
              <textarea
                rows={2}
                placeholder="-----BEGIN PRIVATE KEY-----\n..."
                value={configForm.privateKey}
                onChange={(e) => setConfigForm({ ...configForm, privateKey: e.target.value })}
                className="input-field font-mono text-xs"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Or Service Account JSON Path (Backend)
              </label>
              <input
                type="text"
                placeholder="/path/to/service-account.json"
                value={configForm.credentialsPath}
                onChange={(e) => setConfigForm({ ...configForm, credentialsPath: e.target.value })}
                className="input-field font-mono text-xs"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Gemini Model</label>
              <select
                value={configForm.geminiModel}
                onChange={(e) => setConfigForm({ ...configForm, geminiModel: e.target.value })}
                className="input-field"
              >
                <option value="gemini-2.5-flash">gemini-2.5-flash (Recommended)</option>
                <option value="gemini-2.5-pro">gemini-2.5-pro</option>
                <option value="gemini-2.0-flash">gemini-2.0-flash</option>
              </select>
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Google Gemini API Key (stored on backend only — leave blank to keep existing)
              </label>
              <input
                type="password"
                placeholder="AIzaSy..."
                value={configForm.geminiApiKey}
                onChange={(e) => setConfigForm({ ...configForm, geminiApiKey: e.target.value })}
                className="input-field font-mono text-xs"
              />
            </div>
          </div>

          <div className="pt-2 flex justify-end">
            <button type="submit" disabled={saving} className="btn-primary">
              {saving ? 'Saving & Verifying...' : 'Save & Verify Integration'}
            </button>
          </div>
        </form>

        {/* Live Student Form Submission Simulator / Manual Entry */}
        <form onSubmit={handleSubmitForm} className="glass-card p-6 space-y-4">
          <div className="flex items-start justify-between">
            <div>
              <h3 className="text-base font-bold text-slate-900">Submit Student Form Response</h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Tests the exact 9-field Google Form payload through the live webhook pipeline (Validation → Sheets → Gemini AI).
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">1. Student Name *</label>
              <input
                type="text"
                placeholder="e.g. Maya Patel"
                value={submissionForm.studentName}
                onChange={(e) => setSubmissionForm({ ...submissionForm, studentName: e.target.value })}
                className="input-field"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">2. Email Address *</label>
              <input
                type="email"
                placeholder="maya.patel@university.edu"
                value={submissionForm.email}
                onChange={(e) => setSubmissionForm({ ...submissionForm, email: e.target.value })}
                className="input-field"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">3. Student ID *</label>
              <input
                type="text"
                placeholder="CS2026120"
                value={submissionForm.studentId}
                onChange={(e) => setSubmissionForm({ ...submissionForm, studentId: e.target.value })}
                className="input-field"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">4. Department *</label>
              <select
                value={submissionForm.department}
                onChange={(e) => setSubmissionForm({ ...submissionForm, department: e.target.value })}
                className="input-field"
              >
                <option>Computer Science</option>
                <option>Data Science</option>
                <option>Electrical Engineering</option>
                <option>Mechanical Engineering</option>
                <option>Civil Engineering</option>
                <option>Business Administration</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">5. Year of Study *</label>
              <select
                value={submissionForm.yearOfStudy}
                onChange={(e) => setSubmissionForm({ ...submissionForm, yearOfStudy: e.target.value })}
                className="input-field"
              >
                <option>1st Year</option>
                <option>2nd Year</option>
                <option>3rd Year</option>
                <option>4th Year</option>
                <option>Postgraduate</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">6. Registration Type *</label>
              <select
                value={submissionForm.registrationType}
                onChange={(e) => setSubmissionForm({ ...submissionForm, registrationType: e.target.value })}
                className="input-field"
              >
                <option>Course Registration</option>
                <option>Workshop Registration</option>
                <option>Event Participation</option>
                <option>Lab Access</option>
                <option>Seminar Registration</option>
                <option>General Inquiry</option>
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                7. Experience Rating (1–5) *
              </label>
              <div className="flex items-center gap-2">
                {[1, 2, 3, 4, 5].map((num) => (
                  <button
                    key={num}
                    type="button"
                    onClick={() => setSubmissionForm({ ...submissionForm, experienceRating: num })}
                    className={`w-10 h-9 rounded-xl text-sm font-bold border transition-all ${
                      Number(submissionForm.experienceRating) === num
                        ? 'bg-navy-800 text-white border-navy-800 shadow-sm'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    {num}
                  </button>
                ))}
              </div>
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">8. Student Feedback *</label>
              <textarea
                rows={2}
                placeholder="Describe student experience, registration feedback, or technical issues..."
                value={submissionForm.studentFeedback}
                onChange={(e) => setSubmissionForm({ ...submissionForm, studentFeedback: e.target.value })}
                className="input-field"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                9. Suggestions for Improvement
              </label>
              <input
                type="text"
                placeholder="Optional improvement suggestions..."
                value={submissionForm.suggestions}
                onChange={(e) => setSubmissionForm({ ...submissionForm, suggestions: e.target.value })}
                className="input-field"
              />
            </div>
          </div>

          <div className="flex items-center justify-between pt-2">
            <span className="text-[11px] text-slate-500">
              Stored in Live Dataset (separate from Sample Demo Data)
            </span>
            <button type="submit" disabled={submittingForm} className="btn-primary">
              <Send className="w-4 h-4" />
              {submittingForm ? 'Submitting & Processing...' : 'Submit via Webhook Pipeline'}
            </button>
          </div>

          {lastWebhookResult && (
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-1">
              <div className="font-bold text-slate-900">
                Pipeline Result: {lastWebhookResult.responseId} • Validation: {lastWebhookResult.validationStatus} •
                Status: {lastWebhookResult.processingStatus}
              </div>
              {lastWebhookResult.record?.aiAnalysis && (
                <div className="text-emerald-700">
                  Gemini AI: {lastWebhookResult.record.aiAnalysis.category} ({lastWebhookResult.record.aiAnalysis.sentiment})
                </div>
              )}
              {lastWebhookResult.aiError && (
                <div className="text-amber-700">
                  AI Note: {lastWebhookResult.aiError.message} (Response safely preserved!)
                </div>
              )}
            </div>
          )}
        </form>
      </div>

      {/* Supported Fields & Google Apps Script Setup Guide */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <div className="glass-card p-6">
          <h3 className="text-base font-bold text-slate-900 mb-1">Supported Google Form Schema (9 Fields)</h3>
          <p className="text-xs text-slate-500 mb-4">
            Create these exact question titles in your Google Form so Apps Script and Google Sheets API map every column automatically.
          </p>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 uppercase">
                  <th className="py-2 pr-3">#</th>
                  <th className="py-2 pr-3">Question Title</th>
                  <th className="py-2 pr-3">Form Field Type</th>
                  <th className="py-2">Required</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {FORM_FIELDS_SCHEMA.map((f) => (
                  <tr key={f.num}>
                    <td className="py-2.5 pr-3 font-mono text-slate-400">{f.num}</td>
                    <td className="py-2.5 pr-3 font-semibold text-slate-800">{f.name}</td>
                    <td className="py-2.5 pr-3 text-slate-600">{f.type}</td>
                    <td className="py-2.5">
                      {f.required ? (
                        <span className="px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 font-semibold">Yes</span>
                      ) : (
                        <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-600">Optional</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="glass-card p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Code2 className="w-5 h-5 text-violet-600" />
              <div>
                <h3 className="text-base font-bold text-slate-900">Google Apps Script Setup</h3>
                <p className="text-xs text-slate-500">Full trigger code located in <code className="font-mono">apps-script/Code.gs</code></p>
              </div>
            </div>
            <button onClick={copySnippet} className="btn-secondary !py-1.5 !px-3 !text-xs">
              {copiedCode ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
              {copiedCode ? 'Copied' : 'Copy Snippet'}
            </button>
          </div>

          <ol className="list-decimal list-inside space-y-1.5 text-xs text-slate-700 bg-slate-50 p-4 rounded-xl border border-slate-200/80">
            <li>Link your Google Form to a Google Sheet (<strong>Responses → Link to Sheets</strong>).</li>
            <li>Open the Google Sheet → <strong>Extensions → Apps Script</strong> and paste <code className="font-mono">apps-script/Code.gs</code>.</li>
            <li>Set Script Properties: <code className="font-mono">FORMINSIGHT_API_URL</code> (pointing to <code className="font-mono">/api/webhook/form-submit</code>) and <code className="font-mono">WEBHOOK_SECRET</code>.</li>
            <li>Run <code className="font-mono">installFormSubmitTrigger()</code> once and grant spreadsheet & external request permissions.</li>
            <li>Share the Google Sheet with your Service Account email as <strong>Editor</strong> and paste the Spreadsheet ID on the left.</li>
          </ol>

          <pre className="p-3.5 rounded-xl bg-navy-900 text-slate-100 text-[11px] font-mono overflow-x-auto leading-relaxed">
            {appsScriptSnippet}
          </pre>
        </div>
      </div>
    </div>
  );
}
