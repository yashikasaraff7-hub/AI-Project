import express from 'express';
import {
  listResponses,
  getResponseById,
  createResponse,
  updateResponse,
  deleteResponse,
  exportResponsesCsv,
  resetSampleDataset,
} from '../controllers/responsesController.js';
import {
  getAiStatus,
  verifyAiConnection,
  analyzeById,
  analyzeAdHoc,
  batchAnalyzePending,
  generateTrendAnalysis,
  listPrompts,
  updatePromptTemplate,
  resetAllPromptTemplates,
  runPromptTemplate,
} from '../controllers/aiController.js';
import {
  getIntegrationStatus,
  updateIntegrationConfig,
  syncFromGoogleSheets,
  receiveAppsScriptWebhook,
} from '../controllers/integrationsController.js';
import { getAnalytics } from '../controllers/analyticsController.js';
import {
  getAutomation,
  updateAutomation,
  triggerPendingAutomation,
  clearLogs,
} from '../controllers/automationController.js';
import { listTests, executeTest } from '../controllers/testingController.js';
import { verifyWebhookSecret } from '../middleware/webhookAuth.js';

const router = express.Router();

// Health check
router.get('/health', (_req, res) => {
  res.json({ success: true, service: 'FormInsight AI API', timestamp: new Date().toISOString() });
});

// Responses CRUD & Export
router.get('/responses', listResponses);
router.get('/responses/export/csv', exportResponsesCsv);
router.post('/responses/reset-sample', resetSampleDataset);
router.get('/responses/:id', getResponseById);
router.post('/responses', createResponse);
router.put('/responses/:id', updateResponse);
router.delete('/responses/:id', deleteResponse);

// AI Analysis & Prompt Engineering
router.get('/ai/status', getAiStatus);
router.post('/ai/test-connection', verifyAiConnection);
router.post('/ai/analyze/:id', analyzeById);
router.post('/ai/analyze-text', analyzeAdHoc);
router.post('/ai/batch-process', batchAnalyzePending);
router.post('/ai/trends', generateTrendAnalysis);

router.get('/prompts', listPrompts);
router.put('/prompts/:id', updatePromptTemplate);
router.post('/prompts/reset', resetAllPromptTemplates);
router.post('/prompts/:id/execute', runPromptTemplate);

// Google Forms & Google Sheets Integration + Apps Script Webhook
router.get('/integrations/status', getIntegrationStatus);
router.post('/integrations/config', updateIntegrationConfig);
router.post('/integrations/sheets/sync', syncFromGoogleSheets);
router.post('/webhook/form-submit', verifyWebhookSecret, receiveAppsScriptWebhook);

// Analytics
router.get('/analytics', getAnalytics);

// Automation
router.get('/automation/status', getAutomation);
router.put('/automation/settings', updateAutomation);
router.post('/automation/run-pending', triggerPendingAutomation);
router.delete('/automation/logs', clearLogs);

// Testing & Validation
router.get('/testing/cases', listTests);
router.post('/testing/run/:testId', executeTest);

export default router;
