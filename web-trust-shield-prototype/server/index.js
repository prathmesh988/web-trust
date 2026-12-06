'use strict';

const path = require('node:path');
const express = require('express');
const cors = require('cors');
const { analyzeUrl, analyzePage } = require('./detect');
const { recordScan, getHistory, recordFeedback } = require('./store');

const PORT = Number(process.env.PORT) || 3000;
const app = express();

app.use(cors());
app.use(express.json({ limit: '64kb' }));

// Handle malformed JSON or oversized payload cleanly without crashing
app.use((err, req, res, next) => {
  if (err && err.type === 'entity.too.large') {
    return res.status(413).json({ error: 'Request payload too large (max 64kb)' });
  }
  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    return res.status(400).json({ error: 'Malformed JSON in request body' });
  }
  return next(err);
});

// Static frontends
app.use('/demo', express.static(path.join(__dirname, '..', 'demo-site')));
app.use('/app', express.static(path.join(__dirname, '..', 'link-checker')));

app.get('/', (req, res) => {
  res.redirect('/demo');
});

app.post('/api/scan/url', (req, res) => {
  if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) {
    return res.status(400).json({ error: 'Request body must be a JSON object' });
  }
  const { url } = req.body;
  try {
    const result = analyzeUrl(url);
    const saved = recordScan({
      domain: result.domain,
      verdict: result.verdict,
      score: result.score,
      reasons: result.reasons,
      source: 'url'
    });
    return res.json({
      scanId: saved.scanId,
      domain: result.domain,
      verdict: result.verdict,
      score: result.score,
      reasons: result.reasons,
      mode: 'Rule-based baseline (v0.1)'
    });
  } catch (err) {
    return res.status(400).json({ error: err.message || 'Invalid URL input' });
  }
});

app.post('/api/scan/page', (req, res) => {
  if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) {
    return res.status(400).json({ error: 'Request body must be a JSON object' });
  }
  const { url, findings = [] } = req.body;
  if (!Array.isArray(findings)) {
    return res.status(400).json({ error: 'findings must be an array' });
  }
  if (findings.length > 50) {
    return res.status(400).json({ error: 'Too many findings in one request (max 50)' });
  }

  try {
    const result = analyzePage(url, findings);
    const saved = recordScan({
      domain: result.domain,
      verdict: result.verdict,
      score: result.score,
      reasons: result.reasons,
      source: 'page'
    });
    return res.json({
      scanId: saved.scanId,
      domain: result.domain,
      verdict: result.verdict,
      score: result.score,
      reasons: result.reasons,
      mode: 'Rule-based baseline (v0.1)'
    });
  } catch (err) {
    return res.status(400).json({ error: err.message || 'Invalid page scan input' });
  }
});

app.get('/api/history', (req, res) => {
  const scans = getHistory(50);
  return res.json({ scans });
});

app.post('/api/feedback', (req, res) => {
  if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) {
    return res.status(400).json({ error: 'Request body must be a JSON object' });
  }
  const { scanId, label, note = '' } = req.body;
  if (typeof scanId !== 'string' || !scanId.trim()) {
    return res.status(400).json({ error: 'scanId is required' });
  }
  if (label !== 'wrong' && label !== 'correct') {
    return res.status(400).json({ error: "label must be 'wrong' or 'correct'" });
  }
  if (note !== undefined && typeof note !== 'string') {
    return res.status(400).json({ error: 'note must be a string' });
  }

  const saved = recordFeedback({ scanId: scanId.trim(), label, note });
  return res.json({ ok: true, ...saved });
});

app.get('/api/status', (req, res) => {
  return res.json({
    version: 'Rule-based baseline (v0.1)',
    disclaimer: 'Verdicts are risk indications with reasons, not proof of wrongdoing.',
    implemented: [
      'Rule engine (dark-pattern DOM heuristics)',
      'URL heuristics (IP host, @, length, subdomains, punycode, keywords, uncommon TLDs)',
      'Chrome extension (Manifest V3)',
      'Link-checker page (/app)',
      'Scan history & user feedback (local JSON)'
    ],
    planned: [
      'Trained phishing classifier',
      'Trained dark-pattern text classifier',
      'React Native mobile app',
      'Persistent database'
    ]
  });
});

if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`Web Trust Shield prototype listening on http://localhost:${PORT}`);
    console.log(`Demo pages:   http://localhost:${PORT}/demo`);
    console.log(`Link checker: http://localhost:${PORT}/app`);
  });
}

module.exports = app;
