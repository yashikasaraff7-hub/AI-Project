const API_BASE = '/api';

async function request(path, options = {}) {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
    ...options,
  });

  const contentType = res.headers.get('content-type') || '';
  if (contentType.includes('text/csv')) {
    if (!res.ok) throw new Error('Failed to export CSV');
    return res.text();
  }

  const data = await res.json().catch(() => null);
  if (!res.ok || (data && data.success === false)) {
    const err = new Error(data?.error || `Request failed with status ${res.status}`);
    err.code = data?.code;
    err.status = res.status;
    err.data = data;
    throw err;
  }
  return data;
}

function buildQuery(params = {}) {
  const qs = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== '' && v !== 'all') {
      qs.set(k, v);
    } else if (k === 'source' && v) {
      qs.set(k, v);
    } else if (k === 'sync' && v) {
      qs.set(k, v);
    }
  });
  const str = qs.toString();
  return str ? `?${str}` : '';
}

export const api = {
  // Analytics
  getAnalytics: (params) => request(`/analytics${buildQuery(params)}`),

  // Responses
  getResponses: (params) => request(`/responses${buildQuery(params)}`),
  getResponseById: (id) => request(`/responses/${encodeURIComponent(id)}`),
  createResponse: (payload) =>
    request('/responses', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateResponse: (id, payload) =>
    request(`/responses/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  deleteResponse: (id) =>
    request(`/responses/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),
  exportCsv: (params) => request(`/responses/export/csv${buildQuery(params)}`),
  resetSampleData: () => request('/responses/reset-sample', { method: 'POST' }),

  // AI & Prompt Engineering
  getAiStatus: () => request('/ai/status'),
  testAiConnection: () => request('/ai/test-connection', { method: 'POST' }),
  analyzeResponse: (id) => request(`/ai/analyze/${encodeURIComponent(id)}`, { method: 'POST' }),
  analyzeText: (payload) =>
    request('/ai/analyze-text', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  batchProcessPending: (payload = {}) =>
    request('/ai/batch-process', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  generateTrendAnalysis: (payload = {}) =>
    request('/ai/trends', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getPrompts: () => request('/prompts'),
  updatePrompt: (id, payload) =>
    request(`/prompts/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  resetPrompts: () => request('/prompts/reset', { method: 'POST' }),
  executePrompt: (id, payload) =>
    request(`/prompts/${encodeURIComponent(id)}/execute`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  // Integrations
  getIntegrationStatus: () => request('/integrations/status'),
  updateIntegrationConfig: (payload) =>
    request('/integrations/config', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  syncGoogleSheets: () => request('/integrations/sheets/sync', { method: 'POST' }),
  simulateFormWebhook: (payload) =>
    request('/webhook/form-submit', {
      method: 'POST',
      headers: { 'x-internal-simulator': 'true' },
      body: JSON.stringify(payload),
    }),

  // Automation
  getAutomationStatus: () => request('/automation/status'),
  updateAutomationSettings: (payload) =>
    request('/automation/settings', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
  runPendingAutomation: (payload = {}) =>
    request('/automation/run-pending', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  clearAutomationLogs: () => request('/automation/logs', { method: 'DELETE' }),

  // Testing & Validation
  getTestCases: () => request('/testing/cases'),
  runTestCase: (testId) => request(`/testing/run/${encodeURIComponent(testId)}`, { method: 'POST' }),
};
