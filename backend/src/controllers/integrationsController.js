import { getEnvConfig, saveRuntimeConfig } from '../config/env.js';
import {
  checkConnectionStatus,
  fetchSheetResponses,
} from '../services/googleSheetsService.js';
import { getGeminiStatus } from '../services/geminiService.js';
import { processNewSubmission } from '../services/automationService.js';
import { getLiveResponses, saveLiveResponses, appendAutomationLog } from '../services/storageService.js';
import { validateResponse } from '../services/validationService.js';

export async function getIntegrationStatus(req, res, next) {
  try {
    const cfg = getEnvConfig();
    const sheetsStatus = await checkConnectionStatus();
    const geminiStatus = getGeminiStatus();

    res.json({
      success: true,
      sheets: sheetsStatus,
      gemini: geminiStatus,
      config: {
        googleFormUrl: cfg.googleFormUrl,
        spreadsheetId: cfg.spreadsheetId,
        sheetName: cfg.sheetName,
        serviceAccountEmail: cfg.serviceAccountEmail,
        hasPrivateKey: Boolean(cfg.privateKey),
        hasCredentialsPath: Boolean(cfg.credentialsPath),
        credentialsPath: cfg.credentialsPath,
        geminiModel: cfg.geminiModel,
        webhookEndpoint: '/api/webhook/form-submit',
        webhookSecretConfigured: Boolean(cfg.webhookSecret),
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function updateIntegrationConfig(req, res, next) {
  try {
    const {
      googleFormUrl,
      spreadsheetId,
      sheetName,
      serviceAccountEmail,
      privateKey,
      credentialsPath,
      geminiApiKey,
      geminiModel,
      webhookSecret,
    } = req.body || {};

    const updates = {};
    if (googleFormUrl !== undefined) updates.googleFormUrl = String(googleFormUrl).trim();
    if (spreadsheetId !== undefined) updates.spreadsheetId = String(spreadsheetId).trim();
    if (sheetName !== undefined) updates.sheetName = String(sheetName).trim() || 'Form Responses 1';
    if (serviceAccountEmail !== undefined) updates.serviceAccountEmail = String(serviceAccountEmail).trim();
    if (privateKey !== undefined && String(privateKey).trim()) {
      updates.privateKey = String(privateKey).replace(/\\n/g, '\n');
    }
    if (credentialsPath !== undefined) updates.credentialsPath = String(credentialsPath).trim();
    if (geminiApiKey !== undefined && String(geminiApiKey).trim()) {
      updates.geminiApiKey = String(geminiApiKey).trim();
    }
    if (geminiModel !== undefined && String(geminiModel).trim()) {
      updates.geminiModel = String(geminiModel).trim();
    }
    if (webhookSecret !== undefined && String(webhookSecret).trim()) {
      updates.webhookSecret = String(webhookSecret).trim();
    }

    saveRuntimeConfig(updates);

    const sheetsStatus = await checkConnectionStatus();
    const geminiStatus = getGeminiStatus();

    res.json({
      success: true,
      message: 'Integration configuration updated.',
      sheets: sheetsStatus,
      gemini: geminiStatus,
    });
  } catch (err) {
    next(err);
  }
}

export async function syncFromGoogleSheets(req, res, next) {
  try {
    const sheetRows = await fetchSheetResponses();
    const existingLive = getLiveResponses().filter((r) => r.source !== 'google_sheets');

    // Run validation pass over fetched sheet rows
    const validatedRows = [];
    for (const row of sheetRows) {
      const validation = validateResponse(row, validatedRows);
      validatedRows.push({
        ...row,
        validationStatus: validation.validationStatus,
        validationIssues: validation.validationIssues,
        isIncomplete: validation.isIncomplete,
        isInvalid: validation.isInvalid,
        isDuplicate: validation.isDuplicate,
        duplicateOf: validation.duplicateOf,
        processingStatus:
          row.aiAnalysis && row.aiAnalysis.category
            ? 'Processed'
            : validation.isValid
              ? row.processingStatus || 'Pending'
              : 'Flagged',
      });
    }

    saveLiveResponses([...validatedRows, ...existingLive]);

    appendAutomationLog({
      action: 'SHEETS_SYNC',
      responseId: 'BATCH',
      status: 'Success',
      message: `Fetched and synchronized ${validatedRows.length} rows from Google Sheets.`,
    });

    res.json({
      success: true,
      syncedCount: validatedRows.length,
      responses: validatedRows,
    });
  } catch (err) {
    appendAutomationLog({
      action: 'SHEETS_SYNC',
      responseId: 'BATCH',
      status: 'Failed',
      message: err.message,
    });
    next(err);
  }
}

export async function receiveAppsScriptWebhook(req, res, next) {
  try {
    const payload = req.body || {};
    const result = await processNewSubmission(payload, {
      source: 'google_form_webhook',
    });

    res.status(201).json({
      success: true,
      message: 'Google Form submission received and processed.',
      responseId: result.record.responseId,
      validationStatus: result.record.validationStatus,
      processingStatus: result.record.processingStatus,
      storedInSheets: result.storedInSheets,
      aiProcessed: result.aiProcessed,
      aiError: result.aiError,
      record: result.record,
    });
  } catch (err) {
    next(err);
  }
}
