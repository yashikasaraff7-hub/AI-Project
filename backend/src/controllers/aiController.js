import {
  getGeminiStatus,
  testGeminiConnection,
  analyzeSingleResponse,
  analyzeCohortTrends,
  executeCustomPrompt,
} from '../services/geminiService.js';
import {
  runAiAnalysisForRecord,
  processPendingQueue,
} from '../services/automationService.js';
import {
  getAllLocalResponses,
  getPrompts,
  savePrompts,
  resetPrompts,
  getPromptHistory,
  appendPromptHistory,
} from '../services/storageService.js';
import { filterResponses } from '../services/analyticsService.js';

export async function getAiStatus(req, res) {
  res.json({ success: true, ...getGeminiStatus() });
}

export async function verifyAiConnection(req, res, next) {
  try {
    const result = await testGeminiConnection();
    res.json({ success: true, ...result });
  } catch (err) {
    next(err);
  }
}

export async function analyzeById(req, res, next) {
  try {
    const { id } = req.params;
    const all = getAllLocalResponses('all');
    const record = all.find((r) => r.responseId === id);
    if (!record) {
      return res.status(404).json({ success: false, error: `Response ${id} not found.` });
    }

    const result = await runAiAnalysisForRecord(record);
    if (!result.success) {
      return res.status(result.error?.statusCode || 502).json({
        success: false,
        code: result.error?.code,
        error: result.error?.message,
        response: result.record,
      });
    }

    res.json({
      success: true,
      response: result.record,
      meta: result.meta,
    });
  } catch (err) {
    next(err);
  }
}

export async function analyzeAdHoc(req, res, next) {
  try {
    const { studentName, department, yearOfStudy, registrationType, experienceRating, studentFeedback, suggestions } =
      req.body;

    if (!studentFeedback || !String(studentFeedback).trim()) {
      return res.status(400).json({
        success: false,
        error: 'Student Feedback text is required for ad-hoc AI analysis.',
      });
    }

    const result = await analyzeSingleResponse({
      studentName,
      department,
      yearOfStudy,
      registrationType,
      experienceRating,
      studentFeedback,
      suggestions,
    });

    res.json({
      success: true,
      analysis: result.analysis,
      meta: result.meta,
    });
  } catch (err) {
    next(err);
  }
}

export async function batchAnalyzePending(req, res, next) {
  try {
    const { source = 'all', includeFailed = true, limit = 15 } = req.body || {};
    const result = await processPendingQueue({ source, includeFailed, limit });
    res.json({ success: true, ...result });
  } catch (err) {
    next(err);
  }
}

export async function generateTrendAnalysis(req, res, next) {
  try {
    const { source = 'all', department, category, startDate, endDate } = req.body || {};
    const all = getAllLocalResponses(source);
    const filtered = filterResponses(all, { source, department, category, startDate, endDate }).filter(
      (r) => r.studentFeedback && r.studentFeedback.trim().length > 0
    );

    const result = await analyzeCohortTrends(filtered);
    res.json({ success: true, ...result });
  } catch (err) {
    next(err);
  }
}

export async function listPrompts(req, res) {
  res.json({
    success: true,
    prompts: getPrompts(),
    history: getPromptHistory(),
  });
}

export async function updatePromptTemplate(req, res) {
  const { id } = req.params;
  const { template, title, description } = req.body;
  const prompts = getPrompts();
  const idx = prompts.findIndex((p) => p.id === id);

  if (idx < 0) {
    return res.status(404).json({ success: false, error: `Prompt ${id} not found.` });
  }

  prompts[idx] = {
    ...prompts[idx],
    ...(template !== undefined ? { template } : {}),
    ...(title !== undefined ? { title } : {}),
    ...(description !== undefined ? { description } : {}),
  };

  savePrompts(prompts);
  res.json({ success: true, prompt: prompts[idx], prompts });
}

export async function resetAllPromptTemplates(req, res) {
  const prompts = resetPrompts();
  res.json({ success: true, prompts });
}

export async function runPromptTemplate(req, res, next) {
  try {
    const { id } = req.params;
    const { customTemplate, responseId, customInputText, source = 'all', expectJson = true } = req.body || {};

    const prompts = getPrompts();
    const promptDef = prompts.find((p) => p.id === id);
    if (!promptDef) {
      return res.status(404).json({ success: false, error: `Prompt ${id} not found.` });
    }

    const templateToUse = customTemplate || promptDef.template;
    let renderedPrompt = templateToUse;
    let inputSummary = '';

    if (promptDef.variable === '{{responses}}') {
      const dataset = getAllLocalResponses(source)
        .filter((r) => r.studentFeedback && r.studentFeedback.trim())
        .slice(0, 30)
        .map((r) => ({
          id: r.responseId,
          department: r.department,
          registrationType: r.registrationType,
          rating: r.experienceRating,
          feedback: r.studentFeedback,
          suggestions: r.suggestions,
        }));
      renderedPrompt = templateToUse.replace('{{responses}}', JSON.stringify(dataset, null, 2));
      inputSummary = `${dataset.length} responses (${source})`;
    } else {
      let responseText = customInputText || '';
      if (!responseText && responseId) {
        const found = getAllLocalResponses('all').find((r) => r.responseId === responseId);
        if (found) {
          responseText = `Student: ${found.studentName} (${found.department}, ${found.registrationType}, Rating: ${found.experienceRating}/5)\nFeedback: ${found.studentFeedback}\nSuggestions: ${found.suggestions || 'None'}`;
          inputSummary = `${found.responseId} - ${found.studentName}`;
        }
      }
      if (!responseText) {
        return res.status(400).json({
          success: false,
          error: 'Please select a response or provide custom response text to execute this prompt.',
        });
      }
      if (!inputSummary) inputSummary = `Custom text (${responseText.slice(0, 50)}...)`;
      renderedPrompt = templateToUse.replace('{{response}}', responseText);
    }

    const result = await executeCustomPrompt(renderedPrompt, { expectJson });

    const history = appendPromptHistory({
      promptId: promptDef.id,
      promptName: promptDef.name,
      inputSummary,
      renderedPrompt,
      rawOutput: result.rawOutput,
      parsedJson: result.parsedJson,
      validJson: result.validJson,
      qualityMetrics: result.qualityMetrics,
      model: result.model,
      status: 'Success',
    });

    res.json({
      success: true,
      result,
      renderedPrompt,
      history,
    });
  } catch (err) {
    appendPromptHistory({
      promptId: req.params.id,
      promptName: req.params.id,
      inputSummary: 'Execution Failed',
      error: err.message,
      status: 'Failed',
    });
    next(err);
  }
}
