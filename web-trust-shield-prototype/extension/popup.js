'use strict';

const API_BASE = 'http://localhost:3000';

const DEFAULT_STATUS = {
  implemented: [
    'Rule engine (dark-pattern DOM heuristics)',
    'URL heuristics',
    'Chrome extension (Manifest V3)',
    'Link-checker page (/app)',
    'Scan history (local JSON)'
  ],
  planned: [
    'Trained phishing classifier',
    'Trained dark-pattern text classifier',
    'React Native app',
    'Database'
  ]
};

let activeTab = null;
let currentResult = null;

function renderResult(result) {
  currentResult = result;
  const chip = document.getElementById('verdict-chip');
  const domainLabel = document.getElementById('domain-label');
  const scoreLabel = document.getElementById('score-label');
  const reasonsList = document.getElementById('reasons-list');
  const offlineNotice = document.getElementById('offline-notice');

  const verdict = result && result.verdict ? result.verdict : 'safe';
  chip.className = 'verdict-chip ' + verdict;
  chip.textContent = verdict;

  domainLabel.textContent = (result && result.domain) ? result.domain : 'Current tab';
  scoreLabel.textContent =
    result && typeof result.score === 'number'
      ? `Risk score: ${result.score}/100`
      : 'Risk score: --/100';

  offlineNotice.hidden = !(result && result.apiOffline);

  reasonsList.innerHTML = '';
  const reasons = (result && Array.isArray(result.reasons) && result.reasons.length > 0)
    ? result.reasons
    : ['No rule-based risk signals detected'];

  for (const r of reasons) {
    const li = document.createElement('li');
    li.textContent = r;
    reasonsList.appendChild(li);
  }
}

function renderStatus(statusData) {
  const implEl = document.getElementById('implemented-list');
  const planEl = document.getElementById('planned-list');
  implEl.innerHTML = '';
  planEl.innerHTML = '';

  for (const item of statusData.implemented || []) {
    const li = document.createElement('li');
    li.textContent = item;
    implEl.appendChild(li);
  }
  for (const item of statusData.planned || []) {
    const li = document.createElement('li');
    li.textContent = item;
    planEl.appendChild(li);
  }
}

function renderHistory(scans) {
  const list = document.getElementById('history-list');
  list.innerHTML = '';
  const topFive = (scans || []).slice(0, 5);
  if (topFive.length === 0) {
    const li = document.createElement('li');
    li.className = 'muted';
    li.textContent = 'No scans recorded yet.';
    list.appendChild(li);
    return;
  }

  for (const item of topFive) {
    const li = document.createElement('li');
    const dom = document.createElement('span');
    dom.textContent = item.domain || 'unknown';
    const chip = document.createElement('span');
    chip.className = 'verdict-chip ' + (item.verdict || 'safe');
    chip.style.fontSize = '11px';
    chip.style.padding = '2px 7px';
    chip.textContent = item.verdict || 'safe';
    li.appendChild(dom);
    li.appendChild(chip);
    list.appendChild(li);
  }
}

async function loadStatusAndHistory() {
  try {
    const [statusRes, histRes] = await Promise.all([
      fetch(`${API_BASE}/api/status`),
      fetch(`${API_BASE}/api/history`)
    ]);
    if (statusRes.ok) {
      renderStatus(await statusRes.json());
    } else {
      renderStatus(DEFAULT_STATUS);
    }
    if (histRes.ok) {
      const histData = await histRes.json();
      renderHistory(histData.scans || []);
    }
  } catch {
    renderStatus(DEFAULT_STATUS);
    const stored = await chrome.storage.local.get(['recentScans']);
    renderHistory(stored.recentScans || []);
  }
}

async function sendFeedback(label) {
  const msgEl = document.getElementById('feedback-msg');
  if (!currentResult || !currentResult.scanId) {
    msgEl.textContent = 'Offline or no scan ID yet';
    return;
  }
  try {
    const res = await fetch(`${API_BASE}/api/feedback`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        scanId: currentResult.scanId,
        label,
        note: 'from extension popup'
      })
    });
    if (res.ok) {
      msgEl.textContent = label === 'wrong' ? 'Marked as wrong' : 'Confirmed';
    } else {
      msgEl.textContent = 'Failed to save';
    }
  } catch {
    msgEl.textContent = 'API offline';
  }
}

async function init() {
  const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
  activeTab = tabs[0] || null;

  if (activeTab) {
    const stored = await chrome.storage.local.get(['tabResults']);
    const tabResults = stored.tabResults || {};
    const existing = tabResults[String(activeTab.id)];
    if (existing) {
      renderResult(existing);
    } else {
      renderResult({
        domain: activeTab.url ? new URL(activeTab.url).hostname : 'Current tab',
        verdict: 'safe',
        score: 0,
        reasons: ['Click "Scan this URL again" to run a check on this tab.']
      });
    }
  }

  await loadStatusAndHistory();

  document.getElementById('btn-rescan').addEventListener('click', () => {
    if (!activeTab) return;
    chrome.runtime.sendMessage(
      { action: 'SCAN_URL_AGAIN', tabId: activeTab.id, url: activeTab.url },
      (response) => {
        if (response && response.ok && response.result) {
          renderResult(response.result);
          loadStatusAndHistory();
        }
      }
    );
  });

  document.getElementById('btn-wrong').addEventListener('click', () => sendFeedback('wrong'));
  document.getElementById('btn-correct').addEventListener('click', () => sendFeedback('correct'));
}

init();
