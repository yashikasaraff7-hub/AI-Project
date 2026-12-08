import {
  getResponsesDataset,
  processNewSubmission,
  removeResponseEverywhere,
} from '../services/automationService.js';
import {
  getAllLocalResponses,
  upsertLocalResponse,
  resetSampleResponses,
} from '../services/storageService.js';
import { filterResponses } from '../services/analyticsService.js';
import { validateResponse } from '../services/validationService.js';

export async function listResponses(req, res, next) {
  try {
    const {
      search,
      department,
      category,
      sentiment,
      startDate,
      endDate,
      status,
      source = 'all',
      sync = 'false',
    } = req.query;

    const dataset = await getResponsesDataset({
      source,
      syncFromSheets: sync === 'true',
    });

    const filtered = filterResponses(dataset.responses, {
      search,
      department,
      category,
      sentiment,
      startDate,
      endDate,
      status,
      source,
    });

    const sorted = [...filtered].sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));

    res.json({
      success: true,
      count: sorted.length,
      counts: dataset.counts,
      sheetsSynced: dataset.sheetsSynced,
      sheetsError: dataset.sheetsError,
      responses: sorted,
    });
  } catch (err) {
    next(err);
  }
}

export async function getResponseById(req, res, next) {
  try {
    const { id } = req.params;
    const all = getAllLocalResponses('all');
    const found = all.find((r) => r.responseId === id);
    if (!found) {
      return res.status(404).json({ success: false, error: `Response ${id} not found.` });
    }
    res.json({ success: true, response: found });
  } catch (err) {
    next(err);
  }
}

export async function createResponse(req, res, next) {
  try {
    const { source = 'manual_entry', autoProcessAI = true, ...payload } = req.body;
    const result = await processNewSubmission(payload, {
      source,
      autoProcessAI,
    });

    res.status(201).json({
      success: true,
      response: result.record,
      storedInSheets: result.storedInSheets,
      aiProcessed: result.aiProcessed,
      aiError: result.aiError,
    });
  } catch (err) {
    next(err);
  }
}

export async function updateResponse(req, res, next) {
  try {
    const { id } = req.params;
    const all = getAllLocalResponses('all');
    const existing = all.find((r) => r.responseId === id);
    if (!existing) {
      return res.status(404).json({ success: false, error: `Response ${id} not found.` });
    }

    const merged = { ...existing, ...req.body, responseId: id };
    const validation = validateResponse(merged, all);

    const updated = {
      ...merged,
      ...validation.normalized,
      validationStatus: validation.validationStatus,
      validationIssues: validation.validationIssues,
      isIncomplete: validation.isIncomplete,
      isInvalid: validation.isInvalid,
      isDuplicate: validation.isDuplicate,
      duplicateOf: validation.duplicateOf,
    };

    upsertLocalResponse(updated);
    res.json({ success: true, response: updated });
  } catch (err) {
    next(err);
  }
}

export async function deleteResponse(req, res, next) {
  try {
    const { id } = req.params;
    const result = await removeResponseEverywhere(id);
    if (!result.deleted) {
      return res.status(404).json({ success: false, error: `Response ${id} not found.` });
    }
    res.json({ success: true, ...result });
  } catch (err) {
    next(err);
  }
}

export async function exportResponsesCsv(req, res, next) {
  try {
    const { search, department, category, sentiment, startDate, endDate, status, source = 'all' } = req.query;
    const all = getAllLocalResponses(source);
    const filtered = filterResponses(all, {
      search,
      department,
      category,
      sentiment,
      startDate,
      endDate,
      status,
      source,
    });

    const escapeCsv = (val) => {
      const str = String(val ?? '');
      if (str.includes(',') || str.includes('"') || str.includes('\n')) {
        return `"${str.replace(/"/g, '""')}"`;
      }
      return str;
    };

    const headers = [
      'Response ID',
      'Source',
      'Timestamp',
      'Student Name',
      'Email',
      'Student ID',
      'Department',
      'Year of Study',
      'Registration Type',
      'Experience Rating',
      'Student Feedback',
      'Suggestions',
      'Processing Status',
      'Validation Status',
      'AI Category',
      'Sentiment',
      'AI Summary',
      'Keywords',
    ];

    const lines = [headers.map(escapeCsv).join(',')];
    for (const r of filtered) {
      lines.push(
        [
          r.responseId,
          r.source,
          r.timestamp,
          r.studentName,
          r.email,
          r.studentId,
          r.department,
          r.yearOfStudy,
          r.registrationType,
          r.experienceRating,
          r.studentFeedback,
          r.suggestions,
          r.processingStatus,
          r.validationStatus,
          r.aiAnalysis?.category || '',
          r.aiAnalysis?.sentiment || '',
          r.aiAnalysis?.summary || '',
          (r.aiAnalysis?.keywords || []).join('; '),
        ]
          .map(escapeCsv)
          .join(',')
      );
    }

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="forminsight-responses.csv"');
    res.send(lines.join('\n'));
  } catch (err) {
    next(err);
  }
}

export async function resetSampleDataset(req, res, next) {
  try {
    const data = resetSampleResponses();
    res.json({ success: true, count: data.length, responses: data });
  } catch (err) {
    next(err);
  }
}
