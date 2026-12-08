import { google } from 'googleapis';
import fs from 'fs';
import { getEnvConfig } from '../config/env.js';

export const SYSTEM_COLUMNS = [
  'Response ID',
  'Timestamp',
  'Student Name',
  'Email Address',
  'Student ID',
  'Department',
  'Year of Study',
  'Registration Type',
  'Experience Rating',
  'Student Feedback',
  'Suggestions for Improvement',
  'Processing Status',
  'Validation Status',
  'Validation Issues',
  'AI Category',
  'Sentiment',
  'AI Summary',
  'Keywords',
  'Important Topics',
  'Recommendations',
  'Processed At',
];

function columnIndexToLetter(index) {
  let letter = '';
  let n = index + 1;
  while (n > 0) {
    const rem = (n - 1) % 26;
    letter = String.fromCharCode(65 + rem) + letter;
    n = Math.floor((n - 1) / 26);
  }
  return letter;
}

export function getCredentialsDiagnostics() {
  const cfg = getEnvConfig();
  const hasSpreadsheetId = Boolean(cfg.spreadsheetId && cfg.spreadsheetId.trim());
  const hasCredentialsFile = Boolean(cfg.credentialsPath && fs.existsSync(cfg.credentialsPath));
  const hasInlineServiceAccount = Boolean(cfg.serviceAccountEmail && cfg.privateKey);
  const hasAuth = hasCredentialsFile || hasInlineServiceAccount;

  return {
    configured: hasSpreadsheetId && hasAuth,
    hasSpreadsheetId,
    hasAuth,
    authMethod: hasCredentialsFile
      ? 'service_account_json_file'
      : hasInlineServiceAccount
        ? 'service_account_env_vars'
        : 'none',
    spreadsheetId: cfg.spreadsheetId || '',
    sheetName: cfg.sheetName || 'Form Responses 1',
    googleFormUrl: cfg.googleFormUrl || '',
    serviceAccountEmail: cfg.serviceAccountEmail || '',
    missing: [
      !hasSpreadsheetId ? 'GOOGLE_SPREADSHEET_ID' : null,
      !hasAuth ? 'GOOGLE_SERVICE_ACCOUNT_EMAIL & GOOGLE_PRIVATE_KEY (or GOOGLE_CREDENTIALS_PATH)' : null,
    ].filter(Boolean),
  };
}

async function getSheetsClient() {
  const cfg = getEnvConfig();
  const diag = getCredentialsDiagnostics();
  if (!diag.configured) {
    const err = new Error(`Google Sheets is not configured. Missing: ${diag.missing.join(', ')}`);
    err.code = 'SHEETS_NOT_CONFIGURED';
    err.statusCode = 400;
    err.diagnostics = diag;
    throw err;
  }

  let auth;
  if (diag.authMethod === 'service_account_json_file') {
    auth = new google.auth.GoogleAuth({
      keyFile: cfg.credentialsPath,
      scopes: ['https://www.googleapis.com/auth/spreadsheets'],
    });
  } else {
    auth = new google.auth.JWT({
      email: cfg.serviceAccountEmail,
      key: cfg.privateKey,
      scopes: ['https://www.googleapis.com/auth/spreadsheets'],
    });
  }

  const sheets = google.sheets({ version: 'v4', auth });
  return { sheets, cfg };
}

export async function checkConnectionStatus() {
  const diag = getCredentialsDiagnostics();
  if (!diag.configured) {
    return {
      connected: false,
      authorized: false,
      status: 'not_configured',
      message: `Missing required Google Sheets configuration: ${diag.missing.join(', ')}`,
      ...diag,
      checkedAt: new Date().toISOString(),
    };
  }

  try {
    const { sheets, cfg } = await getSheetsClient();
    const meta = await sheets.spreadsheets.get({
      spreadsheetId: cfg.spreadsheetId,
      includeGridData: false,
    });

    const sheetTitles = (meta.data.sheets || []).map((s) => s.properties?.title).filter(Boolean);
    const targetSheetExists = sheetTitles.includes(cfg.sheetName);

    let rowCount = 0;
    let headers = [];
    if (targetSheetExists) {
      const range = `'${cfg.sheetName}'!A1:Z`;
      const valuesRes = await sheets.spreadsheets.values.get({
        spreadsheetId: cfg.spreadsheetId,
        range,
      });
      const rows = valuesRes.data.values || [];
      headers = rows[0] || [];
      rowCount = Math.max(0, rows.length - 1);
    }

    return {
      connected: true,
      authorized: true,
      status: targetSheetExists ? 'connected' : 'sheet_tab_not_found',
      spreadsheetTitle: meta.data.properties?.title || 'Untitled Spreadsheet',
      spreadsheetUrl: meta.data.spreadsheetUrl || '',
      availableSheets: sheetTitles,
      targetSheetExists,
      rowCount,
      headers,
      message: targetSheetExists
        ? `Authorized and connected to "${meta.data.properties?.title}" (${rowCount} rows in "${cfg.sheetName}")`
        : `Connected to spreadsheet "${meta.data.properties?.title}", but tab "${cfg.sheetName}" was not found. Available tabs: ${sheetTitles.join(', ')}`,
      ...diag,
      checkedAt: new Date().toISOString(),
    };
  } catch (err) {
    return {
      connected: false,
      authorized: false,
      status: 'auth_or_api_error',
      message: err.response?.data?.error?.message || err.message,
      ...diag,
      checkedAt: new Date().toISOString(),
    };
  }
}

function normalizeHeader(h) {
  return String(h || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

function mapRowToResponse(headers, row, rowIndex, spreadsheetId) {
  const getByHeader = (...candidates) => {
    for (const candidate of candidates) {
      const target = normalizeHeader(candidate);
      const idx = headers.findIndex((h) => normalizeHeader(h) === target);
      if (idx >= 0 && row[idx] !== undefined) {
        return String(row[idx]).trim();
      }
    }
    return '';
  };

  const responseId = getByHeader('Response ID', 'responseId') || `GS-ROW-${rowIndex + 2}`;
  const rawTimestamp = getByHeader('Timestamp', 'Submission Date', 'timestamp');
  const parsedDate = rawTimestamp ? new Date(rawTimestamp) : null;
  const timestamp = parsedDate && !Number.isNaN(parsedDate.getTime()) ? parsedDate.toISOString() : new Date().toISOString();

  const rawRating = getByHeader('Experience Rating', 'Rating');
  const ratingNum = rawRating === '' ? null : Number(rawRating);

  const aiCategory = getByHeader('AI Category', 'Category');
  const sentiment = getByHeader('Sentiment');
  const aiSummary = getByHeader('AI Summary', 'Summary');
  const keywordsRaw = getByHeader('Keywords');
  const topicsRaw = getByHeader('Important Topics', 'Topics');
  const recsRaw = getByHeader('Recommendations');
  const processedAt = getByHeader('Processed At');
  const processingStatus = getByHeader('Processing Status') || (aiCategory ? 'Processed' : 'Pending');
  const validationStatus = getByHeader('Validation Status') || 'Valid';
  const validationIssuesRaw = getByHeader('Validation Issues');

  const hasAI = Boolean(aiCategory || sentiment || aiSummary);

  return {
    responseId,
    sheetRowNumber: rowIndex + 2,
    spreadsheetId,
    source: 'google_sheets',
    timestamp,
    studentName: getByHeader('Student Name', 'Name'),
    email: getByHeader('Email Address', 'Email').toLowerCase(),
    studentId: getByHeader('Student ID', 'ID').toUpperCase(),
    department: getByHeader('Department'),
    yearOfStudy: getByHeader('Year of Study', 'Year'),
    registrationType: getByHeader('Registration Type'),
    experienceRating: Number.isNaN(ratingNum) ? rawRating : ratingNum,
    studentFeedback: getByHeader('Student Feedback', 'Feedback'),
    suggestions: getByHeader('Suggestions for Improvement', 'Suggestions'),
    processingStatus,
    validationStatus,
    validationIssues: validationIssuesRaw ? validationIssuesRaw.split(';').map((s) => s.trim()).filter(Boolean) : [],
    isDuplicate: validationStatus === 'Duplicate',
    isIncomplete: validationStatus === 'Incomplete',
    isInvalid: validationStatus === 'Invalid',
    aiAnalysis: hasAI
      ? {
          category: aiCategory || 'Other',
          sentiment: sentiment || 'Neutral',
          summary: aiSummary || '',
          keywords: keywordsRaw ? keywordsRaw.split(',').map((s) => s.trim()).filter(Boolean) : [],
          importantTopics: topicsRaw ? topicsRaw.split(',').map((s) => s.trim()).filter(Boolean) : [],
          recommendations: recsRaw ? recsRaw.split(';').map((s) => s.trim()).filter(Boolean) : [],
          aiSource: 'google_sheets_stored',
        }
      : null,
    processedAt: processedAt || null,
  };
}

export async function ensureSheetHeaders() {
  const { sheets, cfg } = await getSheetsClient();
  const range = `'${cfg.sheetName}'!1:1`;
  const res = await sheets.spreadsheets.values.get({
    spreadsheetId: cfg.spreadsheetId,
    range,
  });

  const existingHeaders = (res.data.values && res.data.values[0]) || [];
  if (existingHeaders.length === 0) {
    await sheets.spreadsheets.values.update({
      spreadsheetId: cfg.spreadsheetId,
      range: `'${cfg.sheetName}'!A1`,
      valueInputOption: 'RAW',
      requestBody: { values: [SYSTEM_COLUMNS] },
    });
    return SYSTEM_COLUMNS;
  }

  const normalizedExisting = new Set(existingHeaders.map(normalizeHeader));
  const missingCols = SYSTEM_COLUMNS.filter((col) => !normalizedExisting.has(normalizeHeader(col)));

  if (missingCols.length > 0) {
    const updatedHeaders = [...existingHeaders, ...missingCols];
    await sheets.spreadsheets.values.update({
      spreadsheetId: cfg.spreadsheetId,
      range: `'${cfg.sheetName}'!A1`,
      valueInputOption: 'RAW',
      requestBody: { values: [updatedHeaders] },
    });
    return updatedHeaders;
  }

  return existingHeaders;
}

export async function fetchSheetResponses() {
  const { sheets, cfg } = await getSheetsClient();
  const headers = await ensureSheetHeaders();
  const lastCol = columnIndexToLetter(Math.max(headers.length - 1, SYSTEM_COLUMNS.length - 1));
  const res = await sheets.spreadsheets.values.get({
    spreadsheetId: cfg.spreadsheetId,
    range: `'${cfg.sheetName}'!A1:${lastCol}`,
  });

  const rows = res.data.values || [];
  if (rows.length <= 1) return [];

  const headerRow = rows[0];
  const dataRows = rows.slice(1);
  return dataRows
    .filter((row) => row.some((cell) => String(cell || '').trim() !== ''))
    .map((row, idx) => mapRowToResponse(headerRow, row, idx, cfg.spreadsheetId));
}

function buildRowForHeaders(headers, record) {
  const ai = record.aiAnalysis || {};
  const valueMap = {
    responseid: record.responseId || '',
    timestamp: record.timestamp || new Date().toISOString(),
    studentname: record.studentName || '',
    emailaddress: record.email || '',
    email: record.email || '',
    studentid: record.studentId || '',
    department: record.department || '',
    yearofstudy: record.yearOfStudy || '',
    registrationtype: record.registrationType || '',
    experiencerating: record.experienceRating ?? '',
    studentfeedback: record.studentFeedback || '',
    suggestionsforimprovement: record.suggestions || '',
    suggestions: record.suggestions || '',
    processingstatus: record.processingStatus || 'Pending',
    validationstatus: record.validationStatus || 'Valid',
    validationissues: (record.validationIssues || []).join('; '),
    aicategory: ai.category || '',
    sentiment: ai.sentiment || '',
    aisummary: ai.summary || '',
    keywords: (ai.keywords || []).join(', '),
    importanttopics: (ai.importantTopics || []).join(', '),
    recommendations: (ai.recommendations || []).join('; '),
    processedat: record.processedAt || '',
  };

  return headers.map((h) => {
    const key = normalizeHeader(h);
    return valueMap[key] !== undefined ? valueMap[key] : '';
  });
}

export async function appendSheetResponse(record) {
  const { sheets, cfg } = await getSheetsClient();
  const headers = await ensureSheetHeaders();
  const rowValues = buildRowForHeaders(headers, record);

  await sheets.spreadsheets.values.append({
    spreadsheetId: cfg.spreadsheetId,
    range: `'${cfg.sheetName}'!A1`,
    valueInputOption: 'USER_ENTERED',
    insertDataOption: 'INSERT_ROWS',
    requestBody: { values: [rowValues] },
  });

  return record;
}

export async function updateSheetResponse(record) {
  const { sheets, cfg } = await getSheetsClient();
  const headers = await ensureSheetHeaders();
  const lastCol = columnIndexToLetter(headers.length - 1);
  const res = await sheets.spreadsheets.values.get({
    spreadsheetId: cfg.spreadsheetId,
    range: `'${cfg.sheetName}'!A1:${lastCol}`,
  });

  const rows = res.data.values || [];
  if (rows.length <= 1) return false;

  const headerRow = rows[0];
  const idColIdx = headerRow.findIndex((h) => normalizeHeader(h) === 'responseid');
  let targetRowNumber = record.sheetRowNumber || null;

  if (!targetRowNumber && idColIdx >= 0) {
    const foundIdx = rows.slice(1).findIndex((r) => String(r[idColIdx] || '').trim() === record.responseId);
    if (foundIdx >= 0) targetRowNumber = foundIdx + 2;
  }

  if (!targetRowNumber) return false;

  const rowValues = buildRowForHeaders(headerRow, record);
  await sheets.spreadsheets.values.update({
    spreadsheetId: cfg.spreadsheetId,
    range: `'${cfg.sheetName}'!A${targetRowNumber}:${lastCol}${targetRowNumber}`,
    valueInputOption: 'USER_ENTERED',
    requestBody: { values: [rowValues] },
  });

  return true;
}

export async function deleteSheetResponse(responseId) {
  const { sheets, cfg } = await getSheetsClient();
  const meta = await sheets.spreadsheets.get({ spreadsheetId: cfg.spreadsheetId });
  const sheetObj = (meta.data.sheets || []).find((s) => s.properties?.title === cfg.sheetName);
  if (!sheetObj) return false;

  const sheetId = sheetObj.properties.sheetId;
  const res = await sheets.spreadsheets.values.get({
    spreadsheetId: cfg.spreadsheetId,
    range: `'${cfg.sheetName}'!A1:Z`,
  });

  const rows = res.data.values || [];
  if (rows.length <= 1) return false;

  const headerRow = rows[0];
  const idColIdx = headerRow.findIndex((h) => normalizeHeader(h) === 'responseid');
  let targetIdx = -1;

  if (responseId.startsWith('GS-ROW-')) {
    const parsed = Number(responseId.replace('GS-ROW-', ''));
    if (Number.isFinite(parsed) && parsed >= 2 && parsed <= rows.length) {
      targetIdx = parsed - 1;
    }
  } else if (idColIdx >= 0) {
    const found = rows.slice(1).findIndex((r) => String(r[idColIdx] || '').trim() === responseId);
    if (found >= 0) targetIdx = found + 1;
  }

  if (targetIdx < 1) return false;

  await sheets.spreadsheets.batchUpdate({
    spreadsheetId: cfg.spreadsheetId,
    requestBody: {
      requests: [
        {
          deleteDimension: {
            range: {
              sheetId,
              dimension: 'ROWS',
              startIndex: targetIdx,
              endIndex: targetIdx + 1,
            },
          },
        },
      ],
    },
  });

  return true;
}
