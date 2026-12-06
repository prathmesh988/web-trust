'use strict';

const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const DATA_DIR = path.join(__dirname, '..', 'data');
const STORE_PATH = path.join(DATA_DIR, 'store.json');
const MAX_STORED_SCANS = 200;

function ensureStoreFile() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(STORE_PATH)) {
    fs.writeFileSync(STORE_PATH, JSON.stringify({ scans: [], feedback: [] }, null, 2), 'utf8');
  }
}

function readStore() {
  ensureStoreFile();
  try {
    const raw = fs.readFileSync(STORE_PATH, 'utf8');
    const parsed = JSON.parse(raw);
    return {
      scans: Array.isArray(parsed.scans) ? parsed.scans : [],
      feedback: Array.isArray(parsed.feedback) ? parsed.feedback : []
    };
  } catch {
    return { scans: [], feedback: [] };
  }
}

function writeStore(data) {
  ensureStoreFile();
  fs.writeFileSync(STORE_PATH, JSON.stringify(data, null, 2), 'utf8');
}

/**
 * Store only domain + verdict + metadata (never full URL or page text).
 */
function recordScan({ domain, verdict, score, reasons, source }) {
  const store = readStore();
  const entry = {
    scanId: crypto.randomUUID(),
    domain: String(domain || 'unknown'),
    verdict: String(verdict || 'safe'),
    score: Number(score) || 0,
    reasons: Array.isArray(reasons) ? reasons.slice(0, 10) : [],
    source: source === 'page' ? 'page' : 'url',
    timestamp: new Date().toISOString(),
    feedback: null
  };

  store.scans.unshift(entry);
  if (store.scans.length > MAX_STORED_SCANS) {
    store.scans = store.scans.slice(0, MAX_STORED_SCANS);
  }
  writeStore(store);
  return entry;
}

function getHistory(limit = 50) {
  const store = readStore();
  return store.scans.slice(0, limit);
}

function recordFeedback({ scanId, label, note }) {
  const store = readStore();
  const scan = store.scans.find((s) => s.scanId === scanId);
  const feedbackEntry = {
    id: crypto.randomUUID(),
    scanId,
    label,
    note: typeof note === 'string' ? note.slice(0, 300) : '',
    timestamp: new Date().toISOString()
  };

  if (scan) {
    scan.feedback = {
      label: feedbackEntry.label,
      note: feedbackEntry.note,
      timestamp: feedbackEntry.timestamp
    };
  }

  store.feedback.unshift(feedbackEntry);
  if (store.feedback.length > MAX_STORED_SCANS) {
    store.feedback = store.feedback.slice(0, MAX_STORED_SCANS);
  }
  writeStore(store);
  return { foundScan: Boolean(scan), feedback: feedbackEntry };
}

module.exports = {
  recordScan,
  getHistory,
  recordFeedback
};
