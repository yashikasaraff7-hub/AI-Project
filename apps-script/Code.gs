/**
 * FormInsight AI — Google Apps Script Automation
 * ---------------------------------------------
 * Handles automatic collection, validation, duplicate detection,
 * backend webhook dispatch, Gemini AI enrichment, retry handling,
 * Google Sheets column updates, and execution logging.
 *
 * SETUP:
 * 1. Open your Google Form -> Responses -> Link to Sheets (or open the linked Google Sheet).
 * 2. Go to Extensions -> Apps Script and paste this code into Code.gs.
 * 3. In Project Settings -> Script Properties, add:
 *      - FORMINSIGHT_API_URL: e.g., https://your-backend-domain/api/webhook/form-submit
 *      - WEBHOOK_SECRET: must match APPS_SCRIPT_WEBHOOK_SECRET in backend/.env
 *      - OPTIONAL_GEMINI_API_KEY: (only needed if running standalone without backend)
 * 4. Run `installFormSubmitTrigger()` once and authorize permissions.
 */

var SYSTEM_HEADERS = [
  'Response ID',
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

function getScriptConfig_() {
  var props = PropertiesService.getScriptProperties();
  return {
    apiUrl: props.getProperty('FORMINSIGHT_API_URL') || '',
    webhookSecret: props.getProperty('WEBHOOK_SECRET') || 'forminsight-webhook-secret-change-me',
    geminiApiKey: props.getProperty('OPTIONAL_GEMINI_API_KEY') || '',
    sheetName: props.getProperty('TARGET_SHEET_NAME') || 'Form Responses 1',
  };
}

/**
 * Run this function ONCE from the Apps Script editor to install the onFormSubmit trigger.
 */
function installFormSubmitTrigger() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var triggers = ScriptApp.getProjectTriggers();
  for (var i = 0; i < triggers.length; i++) {
    if (triggers[i].getHandlerFunction() === 'onFormSubmit') {
      ScriptApp.deleteTrigger(triggers[i]);
    }
  }
  ScriptApp.newTrigger('onFormSubmit').forSpreadsheet(ss).onFormSubmit().create();
  ensureSystemColumns_(ss.getActiveSheet());
  logExecution_(ss, 'TRIGGER_INSTALL', 'N/A', 'Success', 'Installed onFormSubmit trigger and verified system headers.');
}

/**
 * Triggered automatically whenever a student submits the Google Form.
 */
function onFormSubmit(e) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var cfg = getScriptConfig_();
  var sheet = (e && e.range) ? e.range.getSheet() : ss.getSheetByName(cfg.sheetName) || ss.getActiveSheet();
  var rowNumber = (e && e.range) ? e.range.getRow() : sheet.getLastRow();

  ensureSystemColumns_(sheet);
  var headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0];
  var rowValues = sheet.getRange(rowNumber, 1, 1, headers.length).getValues()[0];

  var record = mapRowToPayload_(headers, rowValues, rowNumber);
  if (!record.responseId) {
    record.responseId = 'GF-' + Utilities.getUuid().slice(0, 8).toUpperCase();
    writeCellByHeader_(sheet, headers, rowNumber, 'Response ID', record.responseId);
  }

  // Step 1: Validate completeness & format
  var validation = validatePayload_(sheet, headers, rowNumber, record);
  writeCellByHeader_(sheet, headers, rowNumber, 'Validation Status', validation.status);
  writeCellByHeader_(sheet, headers, rowNumber, 'Validation Issues', validation.issues.join('; '));

  if (!validation.isValid) {
    writeCellByHeader_(sheet, headers, rowNumber, 'Processing Status', 'Flagged');
    logExecution_(ss, 'ON_FORM_SUBMIT', record.responseId, 'Flagged', validation.issues.join('; '));
    return;
  }

  // Step 2: Dispatch to FormInsight AI Backend with retry handling
  writeCellByHeader_(sheet, headers, rowNumber, 'Processing Status', 'Processing');

  if (!cfg.apiUrl) {
    writeCellByHeader_(sheet, headers, rowNumber, 'Processing Status', 'Pending');
    logExecution_(
      ss,
      'ON_FORM_SUBMIT',
      record.responseId,
      'Pending',
      'FORMINSIGHT_API_URL Script Property not set; stored in sheet as Pending.'
    );
    return;
  }

  var maxAttempts = 3;
  var lastError = '';
  for (var attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      var res = UrlFetchApp.fetch(cfg.apiUrl, {
        method: 'post',
        contentType: 'application/json',
        headers: {
          'x-webhook-secret': cfg.webhookSecret,
        },
        payload: JSON.stringify(record),
        muteHttpExceptions: true,
      });

      var code = res.getResponseCode();
      var body = JSON.parse(res.getContentText() || '{}');

      if (code >= 200 && code < 300 && body.success) {
        var ai = (body.record && body.record.aiAnalysis) || {};
        writeCellByHeader_(sheet, headers, rowNumber, 'Processing Status', body.processingStatus || 'Processed');
        writeCellByHeader_(sheet, headers, rowNumber, 'AI Category', ai.category || '');
        writeCellByHeader_(sheet, headers, rowNumber, 'Sentiment', ai.sentiment || '');
        writeCellByHeader_(sheet, headers, rowNumber, 'AI Summary', ai.summary || '');
        writeCellByHeader_(sheet, headers, rowNumber, 'Keywords', (ai.keywords || []).join(', '));
        writeCellByHeader_(sheet, headers, rowNumber, 'Important Topics', (ai.importantTopics || []).join(', '));
        writeCellByHeader_(sheet, headers, rowNumber, 'Recommendations', (ai.recommendations || []).join('; '));
        writeCellByHeader_(sheet, headers, rowNumber, 'Processed At', new Date().toISOString());

        logExecution_(ss, 'WEBHOOK_SYNC', record.responseId, 'Success', 'Synced and analysed on attempt ' + attempt);
        return;
      }

      lastError = 'HTTP ' + code + ': ' + (body.error || res.getContentText());
    } catch (err) {
      lastError = err.message;
    }

    if (attempt < maxAttempts) {
      Utilities.sleep(1000 * attempt);
    }
  }

  // Preserve original Google Form row even if AI/backend fails
  writeCellByHeader_(sheet, headers, rowNumber, 'Processing Status', 'AI Failed');
  logExecution_(ss, 'WEBHOOK_SYNC', record.responseId, 'Failed', 'All ' + maxAttempts + ' retries failed: ' + lastError);
}

function ensureSystemColumns_(sheet) {
  var lastCol = Math.max(sheet.getLastColumn(), 1);
  var headers = sheet.getRange(1, 1, 1, lastCol).getValues()[0];
  var normalized = headers.map(function (h) {
    return String(h || '').trim().toLowerCase();
  });

  var added = [];
  for (var i = 0; i < SYSTEM_HEADERS.length; i++) {
    if (normalized.indexOf(SYSTEM_HEADERS[i].toLowerCase()) === -1) {
      added.push(SYSTEM_HEADERS[i]);
    }
  }
  if (added.length > 0) {
    sheet.getRange(1, headers.length + 1, 1, added.length).setValues([added]);
  }
}

function writeCellByHeader_(sheet, headers, rowNumber, headerName, value) {
  var target = headerName.toLowerCase();
  for (var i = 0; i < headers.length; i++) {
    if (String(headers[i] || '').trim().toLowerCase() === target) {
      sheet.getRange(rowNumber, i + 1).setValue(value);
      return;
    }
  }
}

function mapRowToPayload_(headers, rowValues, rowNumber) {
  function getVal(names) {
    for (var n = 0; n < names.length; n++) {
      var target = names[n].toLowerCase();
      for (var i = 0; i < headers.length; i++) {
        if (String(headers[i] || '').trim().toLowerCase() === target) {
          return String(rowValues[i] !== undefined ? rowValues[i] : '').trim();
        }
      }
    }
    return '';
  }

  return {
    responseId: getVal(['Response ID']),
    sheetRowNumber: rowNumber,
    timestamp: getVal(['Timestamp']) || new Date().toISOString(),
    studentName: getVal(['Student Name']),
    email: getVal(['Email Address', 'Email']).toLowerCase(),
    studentId: getVal(['Student ID']).toUpperCase(),
    department: getVal(['Department']),
    yearOfStudy: getVal(['Year of Study']),
    registrationType: getVal(['Registration Type']),
    experienceRating: Number(getVal(['Experience Rating'])) || '',
    studentFeedback: getVal(['Student Feedback']),
    suggestions: getVal(['Suggestions for Improvement', 'Suggestions']),
  };
}

function validatePayload_(sheet, headers, currentRow, record) {
  var issues = [];
  var required = [
    ['studentName', 'Student Name'],
    ['email', 'Email Address'],
    ['studentId', 'Student ID'],
    ['department', 'Department'],
    ['yearOfStudy', 'Year of Study'],
    ['registrationType', 'Registration Type'],
    ['studentFeedback', 'Student Feedback'],
  ];

  var isIncomplete = false;
  for (var i = 0; i < required.length; i++) {
    if (!record[required[i][0]]) {
      isIncomplete = true;
      issues.push('Missing ' + required[i][1]);
    }
  }

  var isInvalid = false;
  var emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (record.email && !emailPattern.test(record.email)) {
    isInvalid = true;
    issues.push('Invalid Email Address');
  }
  if (record.experienceRating !== '' && (record.experienceRating < 1 || record.experienceRating > 5)) {
    isInvalid = true;
    issues.push('Experience Rating must be 1-5');
  }

  // Duplicate check against prior rows
  var isDuplicate = false;
  var allRows = sheet.getDataRange().getValues();
  for (var r = 1; r < allRows.length; r++) {
    if (r + 1 === currentRow) continue;
    var existing = mapRowToPayload_(headers, allRows[r], r + 1);
    var sameStudent =
      (record.email && existing.email === record.email) ||
      (record.studentId && existing.studentId === record.studentId);
    if (sameStudent && existing.registrationType === record.registrationType && existing.studentFeedback === record.studentFeedback) {
      isDuplicate = true;
      issues.push('Duplicate submission matching row ' + (r + 1));
      break;
    }
  }

  var status = 'Valid';
  if (isInvalid) status = 'Invalid';
  else if (isIncomplete) status = 'Incomplete';
  else if (isDuplicate) status = 'Duplicate';

  return {
    isValid: !isInvalid && !isIncomplete && !isDuplicate,
    status: status,
    issues: issues,
  };
}

function logExecution_(ss, action, responseId, status, message) {
  var logSheet = ss.getSheetByName('Automation_Logs');
  if (!logSheet) {
    logSheet = ss.insertSheet('Automation_Logs');
    logSheet.appendRow(['Timestamp', 'Action', 'Response ID', 'Status', 'Message']);
  }
  logSheet.appendRow([new Date().toISOString(), action, responseId, status, message]);
}
