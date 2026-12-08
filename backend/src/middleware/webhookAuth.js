import { getEnvConfig } from '../config/env.js';

export function verifyWebhookSecret(req, res, next) {
  const cfg = getEnvConfig();
  const providedSecret = req.headers['x-webhook-secret'] || req.body?.webhookSecret;

  // Allow internal dashboard simulator requests explicitly marked with x-internal-simulator,
  // while strictly validating external Apps Script webhook calls against the configured secret.
  if (req.headers['x-internal-simulator'] === 'true') {
    return next();
  }

  if (cfg.webhookSecret && providedSecret !== cfg.webhookSecret) {
    return res.status(401).json({
      success: false,
      code: 'UNAUTHORIZED_WEBHOOK',
      error: 'Invalid or missing x-webhook-secret header for Apps Script webhook.',
    });
  }

  return next();
}
