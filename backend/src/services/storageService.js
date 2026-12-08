import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { SAMPLE_RESPONSES } from '../data/sampleResponses.js';
import { DEFAULT_PROMPTS } from '../data/defaultPrompts.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const dataDir = path.resolve(__dirname, '../data');

const SAMPLE_FILE = path.join(dataDir, 'sampleStore.json');
const LIVE_FILE = path.join(dataDir, 'liveStore.json');
const LOGS_FILE = path.join(dataDir, 'automationLogs.json');
const PROMPTS_FILE = path.join(dataDir, 'prompts.json');
const PROMPT_HISTORY_FILE = path.join(dataDir, 'promptHistory.json');

function readJsonFile(filePath, fallback) {
  try {
    if (!fs.existsSync(filePath)) {
      fs.writeFileSync(filePath, JSON.stringify(fallback, null, 2), 'utf-8');
      return JSON.parse(JSON.stringify(fallback));
    }
    const raw = fs.readFileSync(filePath, 'utf-8');
    return JSON.parse(raw);
  } catch (err) {
    console.error(`[Storage] Error reading ${path.basename(filePath)}:`, err.message);
    return JSON.parse(JSON.stringify(fallback));
  }
}

function writeJsonFile(filePath, data) {
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf-8');
}

export function getSampleResponses() {
  return readJsonFile(SAMPLE_FILE, SAMPLE_RESPONSES);
}

export function saveSampleResponses(list) {
  writeJsonFile(SAMPLE_FILE, list);
  return list;
}

export function resetSampleResponses() {
  writeJsonFile(SAMPLE_FILE, SAMPLE_RESPONSES);
  return JSON.parse(JSON.stringify(SAMPLE_RESPONSES));
}

export function getLiveResponses() {
  return readJsonFile(LIVE_FILE, []);
}

export function saveLiveResponses(list) {
  writeJsonFile(LIVE_FILE, list);
  return list;
}

export function getAllLocalResponses(sourceFilter = 'all') {
  const sample = getSampleResponses();
  const live = getLiveResponses();
  if (sourceFilter === 'sample') return sample;
  if (sourceFilter === 'live') return live;
  return [...live, ...sample];
}

export function upsertLocalResponse(record) {
  const isSample = record.source === 'sample';
  const list = isSample ? getSampleResponses() : getLiveResponses();
  const idx = list.findIndex((item) => item.responseId === record.responseId);
  if (idx >= 0) {
    list[idx] = { ...list[idx], ...record };
  } else {
    list.unshift(record);
  }
  if (isSample) saveSampleResponses(list);
  else saveLiveResponses(list);
  return record;
}

export function deleteLocalResponse(responseId) {
  const sample = getSampleResponses();
  const sampleIdx = sample.findIndex((item) => item.responseId === responseId);
  if (sampleIdx >= 0) {
    const [removed] = sample.splice(sampleIdx, 1);
    saveSampleResponses(sample);
    return { deleted: true, source: 'sample', record: removed };
  }

  const live = getLiveResponses();
  const liveIdx = live.findIndex((item) => item.responseId === responseId);
  if (liveIdx >= 0) {
    const [removed] = live.splice(liveIdx, 1);
    saveLiveResponses(live);
    return { deleted: true, source: removed.source || 'live', record: removed };
  }

  return { deleted: false };
}

export function getAutomationLogs() {
  return readJsonFile(LOGS_FILE, []);
}

export function appendAutomationLog(entry) {
  const logs = getAutomationLogs();
  const fullEntry = {
    id: `LOG-${Date.now()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`,
    timestamp: new Date().toISOString(),
    ...entry,
  };
  logs.unshift(fullEntry);
  const trimmed = logs.slice(0, 200);
  writeJsonFile(LOGS_FILE, trimmed);
  return fullEntry;
}

export function clearAutomationLogs() {
  writeJsonFile(LOGS_FILE, []);
  return [];
}

export function getPrompts() {
  return readJsonFile(PROMPTS_FILE, DEFAULT_PROMPTS);
}

export function savePrompts(prompts) {
  writeJsonFile(PROMPTS_FILE, prompts);
  return prompts;
}

export function resetPrompts() {
  writeJsonFile(PROMPTS_FILE, DEFAULT_PROMPTS);
  return JSON.parse(JSON.stringify(DEFAULT_PROMPTS));
}

export function getPromptHistory() {
  return readJsonFile(PROMPT_HISTORY_FILE, []);
}

export function appendPromptHistory(entry) {
  const history = getPromptHistory();
  history.unshift({
    id: `RUN-${Date.now()}-${Math.random().toString(36).slice(2, 5).toUpperCase()}`,
    timestamp: new Date().toISOString(),
    ...entry,
  });
  const trimmed = history.slice(0, 50);
  writeJsonFile(PROMPT_HISTORY_FILE, trimmed);
  return trimmed;
}
