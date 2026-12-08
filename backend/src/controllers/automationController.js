import { saveRuntimeConfig } from '../config/env.js';
import {
  getAutomationOverview,
  processPendingQueue,
} from '../services/automationService.js';
import { clearAutomationLogs } from '../services/storageService.js';

export function getAutomation(req, res) {
  res.json({
    success: true,
    ...getAutomationOverview(),
  });
}

export function updateAutomation(req, res) {
  const { autoProcessOnSubmit, duplicatePrevention, autoRetryFailed, maxRetries, triggerActive } = req.body || {};
  const partial = { automation: {} };

  if (autoProcessOnSubmit !== undefined) partial.automation.autoProcessOnSubmit = Boolean(autoProcessOnSubmit);
  if (duplicatePrevention !== undefined) partial.automation.duplicatePrevention = Boolean(duplicatePrevention);
  if (autoRetryFailed !== undefined) partial.automation.autoRetryFailed = Boolean(autoRetryFailed);
  if (maxRetries !== undefined) partial.automation.maxRetries = Number(maxRetries) || 3;
  if (triggerActive !== undefined) partial.automation.triggerActive = Boolean(triggerActive);

  saveRuntimeConfig(partial);
  res.json({
    success: true,
    ...getAutomationOverview(),
  });
}

export async function triggerPendingAutomation(req, res, next) {
  try {
    const { includeFailed = true, source = 'all' } = req.body || {};
    const queueResult = await processPendingQueue({ source, includeFailed });
    res.json({
      success: true,
      queueResult,
      overview: getAutomationOverview(),
    });
  } catch (err) {
    next(err);
  }
}

export function clearLogs(req, res) {
  clearAutomationLogs();
  res.json({
    success: true,
    ...getAutomationOverview(),
  });
}
