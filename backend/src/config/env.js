import dotenv from 'dotenv';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const backendRoot = path.resolve(__dirname, '../..');

dotenv.config({ path: path.join(backendRoot, '.env') });

const runtimeConfigPath = path.join(backendRoot, 'src/data/runtimeConfig.json');

const defaultRuntimeConfig = {
  googleFormUrl: process.env.GOOGLE_FORM_URL || '',
  spreadsheetId: process.env.GOOGLE_SPREADSHEET_ID || '',
  sheetName: process.env.GOOGLE_SHEET_NAME || 'Form Responses 1',
  serviceAccountEmail: process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL || '',
  privateKey: process.env.GOOGLE_PRIVATE_KEY ? process.env.GOOGLE_PRIVATE_KEY.replace(/\\n/g, '\n') : '',
  credentialsPath: process.env.GOOGLE_CREDENTIALS_PATH || '',
  geminiModel: process.env.GEMINI_MODEL || 'gemini-2.5-flash',
  webhookSecret: process.env.APPS_SCRIPT_WEBHOOK_SECRET || 'forminsight-webhook-secret-change-me',
  automation: {
    autoProcessOnSubmit: true,
    duplicatePrevention: true,
    autoRetryFailed: true,
    maxRetries: 3,
    triggerActive: true,
  },
};

export function loadRuntimeConfig() {
  try {
    if (fs.existsSync(runtimeConfigPath)) {
      const raw = fs.readFileSync(runtimeConfigPath, 'utf-8');
      const saved = JSON.parse(raw);
      return {
        ...defaultRuntimeConfig,
        ...saved,
        automation: {
          ...defaultRuntimeConfig.automation,
          ...(saved.automation || {}),
        },
      };
    }
  } catch (err) {
    console.warn('[Config] Failed to parse runtimeConfig.json, using defaults:', err.message);
  }
  return { ...defaultRuntimeConfig };
}

export function saveRuntimeConfig(partial) {
  const current = loadRuntimeConfig();
  const updated = {
    ...current,
    ...partial,
    automation: {
      ...current.automation,
      ...(partial.automation || {}),
    },
  };
  fs.writeFileSync(runtimeConfigPath, JSON.stringify(updated, null, 2), 'utf-8');
  return updated;
}

export function getEnvConfig() {
  const runtime = loadRuntimeConfig();
  return {
    port: Number(process.env.PORT) || 5001,
    nodeEnv: process.env.NODE_ENV || 'development',
    frontendUrl: process.env.FRONTEND_URL || 'http://localhost:5173',
    geminiApiKey: process.env.GEMINI_API_KEY || runtime.geminiApiKey || '',
    geminiModel: runtime.geminiModel || process.env.GEMINI_MODEL || 'gemini-2.5-flash',
    googleFormUrl: runtime.googleFormUrl || process.env.GOOGLE_FORM_URL || '',
    spreadsheetId: runtime.spreadsheetId || process.env.GOOGLE_SPREADSHEET_ID || '',
    sheetName: runtime.sheetName || process.env.GOOGLE_SHEET_NAME || 'Form Responses 1',
    serviceAccountEmail: runtime.serviceAccountEmail || process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL || '',
    privateKey: (runtime.privateKey || process.env.GOOGLE_PRIVATE_KEY || '').replace(/\\n/g, '\n'),
    credentialsPath: runtime.credentialsPath || process.env.GOOGLE_CREDENTIALS_PATH || '',
    webhookSecret: runtime.webhookSecret || process.env.APPS_SCRIPT_WEBHOOK_SECRET || 'forminsight-webhook-secret-change-me',
    automation: runtime.automation,
    backendRoot,
  };
}
