import { getEnvConfig } from '../config/env.js';

export const ALLOWED_CATEGORIES = [
  'Student Registration',
  'Academic Feedback',
  'General Feedback',
  'Technical Issues',
  'Event Feedback',
  'Suggestions',
  'Other',
];

export const ALLOWED_SENTIMENTS = ['Positive', 'Negative', 'Neutral'];

export function getGeminiStatus() {
  const cfg = getEnvConfig();
  const configured = Boolean(cfg.geminiApiKey && cfg.geminiApiKey.trim().length > 10);
  return {
    configured,
    model: cfg.geminiModel || 'gemini-2.5-flash',
    keyPreview: configured ? `${cfg.geminiApiKey.slice(0, 4)}••••${cfg.geminiApiKey.slice(-4)}` : null,
    message: configured
      ? `Gemini API key is configured (model: ${cfg.geminiModel})`
      : 'GEMINI_API_KEY is not configured in backend environment. Add it to backend/.env or Integration Settings to run live AI analysis.',
  };
}

function extractJsonFromText(rawText) {
  if (!rawText || typeof rawText !== 'string') {
    throw new Error('Empty response received from Gemini API');
  }
  let cleaned = rawText.trim();
  // Strip optional markdown code fences
  const fenceMatch = cleaned.match(/```(?:json)?\s*([\s\S]*?)\s*```/i);
  if (fenceMatch) {
    cleaned = fenceMatch[1].trim();
  }
  // Extract first JSON object/array if surrounding prose exists
  const firstBrace = cleaned.indexOf('{');
  const lastBrace = cleaned.lastIndexOf('}');
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    cleaned = cleaned.slice(firstBrace, lastBrace + 1);
  }
  return JSON.parse(cleaned);
}

async function callGeminiRaw(promptText, { expectJson = true, overrideApiKey = null, modelOverride = null } = {}) {
  const cfg = getEnvConfig();
  const apiKey = overrideApiKey !== null ? overrideApiKey : cfg.geminiApiKey;
  const model = modelOverride || cfg.geminiModel || 'gemini-2.5-flash';

  if (!apiKey || !apiKey.trim()) {
    const err = new Error('Google Gemini API key is missing. Configure GEMINI_API_KEY in backend/.env.');
    err.code = 'GEMINI_NOT_CONFIGURED';
    err.statusCode = 503;
    throw err;
  }

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
  const startedAt = Date.now();

  const body = {
    contents: [
      {
        role: 'user',
        parts: [{ text: promptText }],
      },
    ],
    generationConfig: {
      temperature: 0.2,
      ...(expectJson ? { responseMimeType: 'application/json' } : {}),
    },
  };

  let response;
  try {
    response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey.trim(),
      },
      body: JSON.stringify(body),
    });
  } catch (networkErr) {
    const err = new Error(`Network failure reaching Gemini API: ${networkErr.message}`);
    err.code = 'GEMINI_NETWORK_ERROR';
    err.statusCode = 502;
    throw err;
  }

  const latencyMs = Date.now() - startedAt;
  const payload = await response.json().catch(() => null);

  if (!response.ok) {
    const apiMessage = payload?.error?.message || `Gemini API returned HTTP ${response.status}`;
    const err = new Error(apiMessage);
    err.code = 'GEMINI_API_ERROR';
    err.statusCode = response.status >= 400 && response.status < 600 ? response.status : 502;
    err.details = payload?.error || null;
    throw err;
  }

  const candidateText =
    payload?.candidates?.[0]?.content?.parts
      ?.map((p) => p.text || '')
      .join('\n')
      .trim() || '';

  if (!candidateText) {
    const finishReason = payload?.candidates?.[0]?.finishReason || 'UNKNOWN';
    const err = new Error(`Gemini returned no text output (finishReason: ${finishReason})`);
    err.code = 'GEMINI_EMPTY_RESPONSE';
    err.statusCode = 502;
    throw err;
  }

  return {
    text: candidateText,
    latencyMs,
    model,
    usageMetadata: payload?.usageMetadata || null,
  };
}

export async function testGeminiConnection() {
  const result = await callGeminiRaw('Respond with JSON: {"ok": true, "service": "Gemini"}', { expectJson: true });
  const parsed = extractJsonFromText(result.text);
  return {
    connected: true,
    model: result.model,
    latencyMs: result.latencyMs,
    response: parsed,
  };
}

function normalizeCategory(raw) {
  if (!raw) return 'Other';
  const match = ALLOWED_CATEGORIES.find((c) => c.toLowerCase() === String(raw).trim().toLowerCase());
  return match || 'Other';
}

function normalizeSentiment(raw) {
  if (!raw) return 'Neutral';
  const match = ALLOWED_SENTIMENTS.find((s) => s.toLowerCase() === String(raw).trim().toLowerCase());
  return match || 'Neutral';
}

export async function analyzeSingleResponse(responseRecord, options = {}) {
  const prompt = `You are FormInsight AI, an academic analytics engine analysing university student Google Form submissions.

Analyse the following student response and return ONLY valid JSON matching this exact schema:
{
  "category": "one of: Student Registration, Academic Feedback, General Feedback, Technical Issues, Event Feedback, Suggestions, Other",
  "sentiment": "one of: Positive, Negative, Neutral",
  "summary": "concise 1-2 sentence summary of the response",
  "keywords": ["3 to 6 concise keywords"],
  "importantTopics": ["1 to 3 high-level themes"],
  "recommendations": ["1 to 3 actionable university recommendations"]
}

Student Response Data:
- Student Name: ${responseRecord.studentName || 'N/A'}
- Department: ${responseRecord.department || 'N/A'}
- Year of Study: ${responseRecord.yearOfStudy || 'N/A'}
- Registration Type: ${responseRecord.registrationType || 'N/A'}
- Experience Rating (1-5): ${responseRecord.experienceRating ?? 'N/A'}
- Student Feedback: ${responseRecord.studentFeedback || 'N/A'}
- Suggestions for Improvement: ${responseRecord.suggestions || 'N/A'}`;

  const raw = await callGeminiRaw(prompt, {
    expectJson: true,
    overrideApiKey: options.overrideApiKey ?? null,
  });

  let parsed;
  try {
    parsed = extractJsonFromText(raw.text);
  } catch (parseErr) {
    const err = new Error(`Invalid JSON returned by Gemini API: ${parseErr.message}`);
    err.code = 'GEMINI_INVALID_JSON';
    err.statusCode = 502;
    err.rawText = raw.text;
    throw err;
  }

  if (!parsed || typeof parsed !== 'object' || !parsed.summary) {
    const err = new Error('Gemini JSON response was missing required fields (e.g., summary).');
    err.code = 'GEMINI_INVALID_SCHEMA';
    err.statusCode = 502;
    err.rawText = raw.text;
    throw err;
  }

  return {
    analysis: {
      category: normalizeCategory(parsed.category),
      sentiment: normalizeSentiment(parsed.sentiment),
      summary: String(parsed.summary).trim(),
      keywords: Array.isArray(parsed.keywords) ? parsed.keywords.map((k) => String(k).trim()).filter(Boolean) : [],
      importantTopics: Array.isArray(parsed.importantTopics)
        ? parsed.importantTopics.map((t) => String(t).trim()).filter(Boolean)
        : [],
      recommendations: Array.isArray(parsed.recommendations)
        ? parsed.recommendations.map((r) => String(r).trim()).filter(Boolean)
        : [],
      aiSource: 'gemini_api',
    },
    meta: {
      model: raw.model,
      latencyMs: raw.latencyMs,
      usageMetadata: raw.usageMetadata,
    },
  };
}

export async function analyzeCohortTrends(responses) {
  if (!responses || responses.length === 0) {
    const err = new Error('No responses provided for trend analysis.');
    err.code = 'NO_DATA';
    err.statusCode = 400;
    throw err;
  }

  const condensed = responses.slice(0, 60).map((r) => ({
    id: r.responseId,
    dept: r.department,
    regType: r.registrationType,
    rating: r.experienceRating,
    feedback: r.studentFeedback,
    suggestions: r.suggestions,
  }));

  const prompt = `You are FormInsight AI. Perform a holistic trend and recommendation analysis across these ${condensed.length} student form submissions.

Return ONLY valid JSON with this exact schema:
{
  "commonComplaints": ["list of recurring complaints"],
  "repeatedSuggestions": ["list of repeated student suggestions"],
  "frequentlyMentionedIssues": ["list of frequent operational or technical issues"],
  "positiveObservations": ["list of things students praised"],
  "areasRequiringImprovement": ["prioritized improvement areas"],
  "recommendations": ["concrete action items for university administration"],
  "executiveSummary": "3-4 sentence executive synthesis"
}

Submissions:
${JSON.stringify(condensed, null, 2)}`;

  const raw = await callGeminiRaw(prompt, { expectJson: true });
  let parsed;
  try {
    parsed = extractJsonFromText(raw.text);
  } catch (parseErr) {
    const err = new Error(`Invalid JSON returned by Gemini during trend analysis: ${parseErr.message}`);
    err.code = 'GEMINI_INVALID_JSON';
    err.statusCode = 502;
    throw err;
  }

  return {
    trends: {
      commonComplaints: Array.isArray(parsed.commonComplaints) ? parsed.commonComplaints : [],
      repeatedSuggestions: Array.isArray(parsed.repeatedSuggestions) ? parsed.repeatedSuggestions : [],
      frequentlyMentionedIssues: Array.isArray(parsed.frequentlyMentionedIssues) ? parsed.frequentlyMentionedIssues : [],
      positiveObservations: Array.isArray(parsed.positiveObservations) ? parsed.positiveObservations : [],
      areasRequiringImprovement: Array.isArray(parsed.areasRequiringImprovement) ? parsed.areasRequiringImprovement : [],
      recommendations: Array.isArray(parsed.recommendations) ? parsed.recommendations : [],
      executiveSummary: String(parsed.executiveSummary || ''),
    },
    meta: {
      analyzedCount: condensed.length,
      model: raw.model,
      latencyMs: raw.latencyMs,
      usageMetadata: raw.usageMetadata,
    },
  };
}

export async function executeCustomPrompt(renderedPrompt, { expectJson = true } = {}) {
  const raw = await callGeminiRaw(renderedPrompt, { expectJson });
  let parsedJson = null;
  let validJson = false;

  try {
    parsedJson = extractJsonFromText(raw.text);
    validJson = true;
  } catch {
    validJson = false;
  }

  // Honest, deterministic output quality & structure evaluation
  const charCount = raw.text.length;
  const wordCount = raw.text.split(/\s+/).filter(Boolean).length;
  const keyCount = parsedJson && typeof parsedJson === 'object' ? Object.keys(parsedJson).length : 0;

  let structureStatus = 'Unstructured Text';
  if (validJson && keyCount >= 3) structureStatus = 'Well-Structured JSON';
  else if (validJson) structureStatus = 'Valid JSON (Minimal Keys)';

  return {
    rawOutput: raw.text,
    parsedJson,
    validJson,
    qualityMetrics: {
      structureStatus,
      keyCount,
      wordCount,
      charCount,
      latencyMs: raw.latencyMs,
      totalTokens: raw.usageMetadata?.totalTokenCount ?? null,
    },
    model: raw.model,
  };
}
