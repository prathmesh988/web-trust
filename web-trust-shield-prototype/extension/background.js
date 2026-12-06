'use strict';

const API_BASE = 'http://localhost:3000';

function setBadge(tabId, verdict) {
  if (typeof tabId !== 'number') return;
  let text = 'OK';
  let color = '#22c55e';
  if (verdict === 'suspicious') {
    text = '!';
    color = '#f59e0b';
  } else if (verdict === 'deceptive') {
    text = '!!';
    color = '#ef4444';
  }
  chrome.action.setBadgeText({ tabId, text });
  chrome.action.setBadgeBackgroundColor({ tabId, color });
}

function localFallbackVerdict(url, findings) {
  const weights = { low: 15, medium: 25, high: 40 };
  const seen = new Set();
  let score = 0;
  const reasons = [];

  for (const item of findings || []) {
    if (!item || !item.label) continue;
    const key = (item.type || '') + '::' + item.label;
    if (seen.has(key)) continue;
    seen.add(key);
    score += weights[item.severity] || 25;
    reasons.push(item.evidence ? `${item.label} (${item.evidence})` : item.label);
  }

  score = Math.min(100, score);
  let verdict = 'safe';
  if (score >= 55) verdict = 'deceptive';
  else if (score >= 25) verdict = 'suspicious';

  if (reasons.length === 0) {
    reasons.push('No local dark-pattern rules triggered');
  }

  let domain = 'unknown';
  try {
    domain = new URL(url).hostname;
  } catch {
    // ignore
  }

  return {
    scanId: null,
    domain,
    verdict,
    score,
    reasons,
    apiOffline: true,
    notice: 'API offline: showing local rules only'
  };
}

async function saveTabResult(tabId, result) {
  const stored = await chrome.storage.local.get(['tabResults', 'recentScans']);
  const tabResults = stored.tabResults || {};
  tabResults[String(tabId)] = {
    ...result,
    updatedAt: new Date().toISOString()
  };

  const recentScans = Array.isArray(stored.recentScans) ? stored.recentScans : [];
  recentScans.unshift({
    domain: result.domain || 'unknown',
    verdict: result.verdict,
    score: result.score,
    timestamp: new Date().toISOString()
  });

  await chrome.storage.local.set({
    tabResults,
    recentScans: recentScans.slice(0, 20)
  });
}

async function handlePageFindings(tabId, url, findings) {
  let result;
  try {
    const res = await fetch(`${API_BASE}/api/scan/page`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url, findings })
    });
    if (!res.ok) {
      throw new Error('HTTP ' + res.status);
    }
    const data = await res.json();
    result = { ...data, apiOffline: false };
  } catch {
    result = localFallbackVerdict(url, findings);
  }

  setBadge(tabId, result.verdict);
  await saveTabResult(tabId, result);
  return result;
}

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (!msg || !msg.action) return;

  if (msg.action === 'PAGE_FINDINGS') {
    const tabId = sender && sender.tab ? sender.tab.id : null;
    if (tabId === null) return;
    handlePageFindings(tabId, msg.url, msg.findings || []).then((result) => {
      sendResponse({ ok: true, result });
    });
    return true;
  }

  if (msg.action === 'SCAN_URL_AGAIN') {
    const { tabId, url } = msg;
    // Ask content script to rescan DOM if possible; also fallback to /api/scan/url
    chrome.tabs.sendMessage(tabId, { action: 'RESCAN' }, async () => {
      if (chrome.runtime.lastError) {
        // Content script not present (e.g. chrome:// or restricted page): scan URL directly
        try {
          const res = await fetch(`${API_BASE}/api/scan/url`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ url })
          });
          const data = await res.json();
          if (res.ok) {
            const result = { ...data, apiOffline: false };
            setBadge(tabId, result.verdict);
            await saveTabResult(tabId, result);
            sendResponse({ ok: true, result });
            return;
          }
        } catch {
          // ignore
        }
        sendResponse({ ok: false, error: 'Unable to scan this tab' });
      } else {
        setTimeout(async () => {
          const stored = await chrome.storage.local.get(['tabResults']);
          const tabResults = stored.tabResults || {};
          sendResponse({ ok: true, result: tabResults[String(tabId)] || null });
        }, 300);
      }
    });
    return true;
  }
});
