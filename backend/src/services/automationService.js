import { v4 as uuidv4 } from 'uuid';
import { getEnvConfig } from '../config/env.js';
import { validateResponse } from './validationService.js';
import { analyzeSingleResponse } from './geminiService.js';
import {
  getCredentialsDiagnostics,
  fetchSheetResponses,
  appendSheetResponse,
  updateSheetResponse,
  deleteSheetResponse,
} from './googleSheetsService.js';
import {
  getAllLocalResponses,
  getLiveResponses,
  saveLiveResponses,
  getSampleResponses,
  upsertLocalResponse,
  deleteLocalResponse,
  appendAutomationLog,
  getAutomationLogs,
} from './storageService.js';

/**
 * Fetches unified responses while strictly keeping sample data separated by `source`.
 * If Google Sheets is connected and syncFromSheets=true, pulls fresh rows from Sheets into live cache.
 */
export async function getResponsesDataset({ source = 'all', syncFromSheets = false } = {}) {
  const diag = getCredentialsDiagnostics();
  let sheetsSynced = false;
  let sheetsError = null;

  if (syncFromSheets && diag.configured && source !== 'sample') {
    try {
      const sheetRows = await fetchSheetResponses();
      // Preserve any local live responses that weren't in sheet yet or replace sheet-backed cache
      const existingLive = getLiveResponses().filter((r) => r.source !== 'google_sheets');
      saveLiveResponses([...sheetRows, ...existingLive]);
      sheetsSynced = true;
    } catch (err) {
      sheetsError = err.message;
    }
  }

  const responses = getAllLocalResponses(source);
  return {
    responses,
    sheetsSynced,
    sheetsError,
    counts: {
      total: responses.length,
      sample: getSampleResponses().length,
      live: getLiveResponses().length,
    },
  };
}

/**
 * Runs the full validation -> storage -> AI processing -> Sheets sync pipeline for a submission.
 */
export async function processNewSubmission(rawPayload, options = {}) {
  const cfg = getEnvConfig();
  const {
    source = 'google_form_webhook',
    autoProcessAI = cfg.automation.autoProcessOnSubmit,
    skipDuplicateBlock = !cfg.automation.duplicatePrevention,
    simulateAiFailure = false,
  } = options;

  const existingAll = source === 'sample' ? getSampleResponses() : getLiveResponses();
  const validation = validateResponse(rawPayload, existingAll);

  const generatedId =
    validation.normalized.responseId ||
    `${source === 'sample' ? 'SMP' : source === 'google_sheets' ? 'GS' : 'GF'}-${uuidv4().slice(0, 6).toUpperCase()}`;

  const baseRecord = {
    ...validation.normalized,
    responseId: generatedId,
    source,
    processingStatus: validation.isValid ? 'Pending' : 'Flagged',
    validationStatus: validation.validationStatus,
    validationIssues: validation.validationIssues,
    isDuplicate: validation.isDuplicate,
    isIncomplete: validation.isIncomplete,
    isInvalid: validation.isInvalid,
    duplicateOf: validation.duplicateOf,
    aiAnalysis: null,
    processedAt: null,
    retryCount: 0,
    lastError: null,
  };

  // Persist initial submission BEFORE AI processing so original data is never lost
  upsertLocalResponse(baseRecord);

  // If Google Sheets is connected and submission isn't sample-only, append to Google Sheets
  const sheetsDiag = getCredentialsDiagnostics();
  let storedInSheets = false;
  if (sheetsDiag.configured && source !== 'sample') {
    try {
      await appendSheetResponse(baseRecord);
      storedInSheets = true;
    } catch (sheetErr) {
      appendAutomationLog({
        action: 'SHEETS_APPEND',
        responseId: baseRecord.responseId,
        status: 'Failed',
        message: `Failed to append to Google Sheets: ${sheetErr.message}`,
      });
    }
  }

  if (!validation.isValid) {
    appendAutomationLog({
      action: 'FORM_SUBMIT_VALIDATION',
      responseId: baseRecord.responseId,
      status: 'Flagged',
      message: `Validation flagged as ${validation.validationStatus}: ${validation.validationIssues.join('; ')}`,
    });

    if (validation.isDuplicate && !skipDuplicateBlock) {
      return {
        record: baseRecord,
        storedInSheets,
        aiProcessed: false,
        aiError: null,
      };
    }

    return {
      record: baseRecord,
      storedInSheets,
      aiProcessed: false,
      aiError: null,
    };
  }

  // Valid record -> optionally run AI processing
  if (!autoProcessAI) {
    appendAutomationLog({
      action: 'FORM_SUBMIT_QUEUED',
      responseId: baseRecord.responseId,
      status: 'Pending',
      message: 'Valid response stored and queued for manual/batch AI processing.',
    });
    return {
      record: baseRecord,
      storedInSheets,
      aiProcessed: false,
      aiError: null,
    };
  }

  const aiResult = await runAiAnalysisForRecord(baseRecord, { simulateAiFailure });
  return {
    record: aiResult.record,
    storedInSheets,
    aiProcessed: aiResult.success,
    aiError: aiResult.error,
  };
}

/**
 * Runs Gemini AI analysis on a single stored response and updates local store + Google Sheets.
 * Never loses the original response if Gemini API fails.
 */
export async function runAiAnalysisForRecord(record, { simulateAiFailure = false } = {}) {
  try {
    const aiOutput = await analyzeSingleResponse(
      record,
      simulateAiFailure ? { overrideApiKey: 'INVALID_TEST_KEY_FOR_FAILURE_TEST' } : {}
    );

    const updated = {
      ...record,
      processingStatus: 'Processed',
      aiAnalysis: aiOutput.analysis,
      processedAt: new Date().toISOString(),
      lastError: null,
    };

    upsertLocalResponse(updated);

    // Sync AI results back to Google Sheets if this came from Sheets or Sheets is configured
    const sheetsDiag = getCredentialsDiagnostics();
    if (sheetsDiag.configured && updated.source !== 'sample') {
      try {
        await updateSheetResponse(updated);
      } catch (sheetErr) {
        appendAutomationLog({
          action: 'SHEETS_AI_SYNC',
          responseId: updated.responseId,
          status: 'Failed',
          message: `AI succeeded but Google Sheets update failed: ${sheetErr.message}`,
        });
      }
    }

    appendAutomationLog({
      action: 'AI_PROCESS',
      responseId: updated.responseId,
      status: 'Success',
      latencyMs: aiOutput.meta.latencyMs,
      message: `Processed via ${aiOutput.meta.model} -> ${updated.aiAnalysis.category} (${updated.aiAnalysis.sentiment})`,
    });

    return { success: true, record: updated, error: null, meta: aiOutput.meta };
  } catch (err) {
    const failedRecord = {
      ...record,
      processingStatus: 'AI Failed',
      retryCount: (record.retryCount || 0) + 1,
      lastError: err.message,
    };
    upsertLocalResponse(failedRecord);

    const sheetsDiag = getCredentialsDiagnostics();
    if (sheetsDiag.configured && failedRecord.source !== 'sample') {
      try {
        await updateSheetResponse(failedRecord);
      } catch {
        // Ignore secondary sync error on failure path
      }
    }

    appendAutomationLog({
      action: 'AI_PROCESS',
      responseId: failedRecord.responseId,
      status: 'Failed',
      message: err.message,
    });

    return {
      success: false,
      record: failedRecord,
      error: { code: err.code || 'AI_ERROR', message: err.message, statusCode: err.statusCode || 500 },
    };
  }
}

export async function processPendingQueue({ source = 'all', includeFailed = false, limit = 20 } = {}) {
  const all = getAllLocalResponses(source);
  const targets = all
    .filter((r) => {
      if (r.isIncomplete || r.isInvalid || r.isDuplicate) return false;
      if (r.processingStatus === 'Pending') return true;
      if (includeFailed && r.processingStatus === 'AI Failed') return true;
      return false;
    })
    .slice(0, limit);

  const results = [];
  for (const item of targets) {
    const res = await runAiAnalysisForRecord(item);
    results.push({
      responseId: item.responseId,
      success: res.success,
      error: res.error?.message || null,
      category: res.record.aiAnalysis?.category || null,
      sentiment: res.record.aiAnalysis?.sentiment || null,
    });
  }

  return {
    attempted: targets.length,
    succeeded: results.filter((r) => r.success).length,
    failed: results.filter((r) => !r.success).length,
    results,
  };
}

export async function removeResponseEverywhere(responseId) {
  const localResult = deleteLocalResponse(responseId);
  let deletedFromSheets = false;

  const sheetsDiag = getCredentialsDiagnostics();
  if (sheetsDiag.configured && localResult.record?.source === 'google_sheets') {
    try {
      deletedFromSheets = await deleteSheetResponse(responseId);
    } catch (err) {
      appendAutomationLog({
        action: 'SHEETS_DELETE',
        responseId,
        status: 'Failed',
        message: `Local record deleted, Sheets row deletion failed: ${err.message}`,
      });
    }
  }

  return {
    deleted: localResult.deleted || deletedFromSheets,
    deletedFromSheets,
  };
}

export function getAutomationOverview() {
  const cfg = getEnvConfig();
  const logs = getAutomationLogs();
  const all = getAllLocalResponses('all');

  const successfulExecutions = logs.filter((l) => l.status === 'Success').length;
  const failedExecutions = logs.filter((l) => l.status === 'Failed').length;
  const flaggedExecutions = logs.filter((l) => l.status === 'Flagged').length;
  const pendingResponses = all.filter((r) => r.processingStatus === 'Pending' || r.processingStatus === 'AI Failed').length;

  return {
    settings: cfg.automation,
    triggerStatus: cfg.automation.triggerActive ? 'Active' : 'Paused',
    lastExecution: logs[0]?.timestamp || null,
    successfulExecutions,
    failedExecutions,
    flaggedExecutions,
    pendingResponses,
    totalLogs: logs.length,
    logs,
  };
}
