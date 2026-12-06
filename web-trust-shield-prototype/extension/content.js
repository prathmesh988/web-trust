(function () {
  'use strict';

  const ORIGIN = window.location.origin;
  const HIGHLIGHT_ATTR = 'data-wts-highlighted';

  function injectStyles() {
    if (document.getElementById('wts-highlight-styles')) return;
    const style = document.createElement('style');
    style.id = 'wts-highlight-styles';
    style.textContent = [
      '.wts-flagged {',
      '  outline: 2px dashed #f59e0b !important;',
      '  outline-offset: 3px !important;',
      '  position: relative !important;',
      '}',
      '.wts-flagged-high {',
      '  outline: 2px solid #ef4444 !important;',
      '  outline-offset: 3px !important;',
      '}',
      '.wts-badge-label {',
      '  display: inline-block;',
      '  margin-left: 6px;',
      '  padding: 2px 7px;',
      '  border-radius: 4px;',
      '  background: #0f172a;',
      '  color: #22d3ee;',
      '  border: 1px solid #22d3ee;',
      '  font-size: 11px;',
      '  font-weight: 700;',
      '  font-family: system-ui, sans-serif;',
      '  vertical-align: middle;',
      '  z-index: 99999;',
      '}'
    ].join('\n');
    (document.head || document.documentElement).appendChild(style);
  }

  function highlightElement(el, label, severity) {
    if (!el || el.nodeType !== 1) return;
    if (el.getAttribute(HIGHLIGHT_ATTR) === '1') return;

    injectStyles();
    el.setAttribute(HIGHLIGHT_ATTR, '1');
    el.classList.add('wts-flagged');
    if (severity === 'high') {
      el.classList.add('wts-flagged-high');
    }
    el.title = 'Web Trust Shield: ' + label;

    const badge = document.createElement('span');
    badge.className = 'wts-badge-label';
    badge.textContent = 'WTS: ' + label;
    if (el.tagName === 'INPUT' && el.parentElement) {
      el.parentElement.appendChild(badge);
    } else if (el.tagName === 'FORM') {
      el.insertBefore(badge, el.firstChild);
    } else {
      el.appendChild(badge);
    }
  }

  function parseClockToSeconds(text) {
    const match = text.match(/\b(?:(\d{1,2}):)?(\d{1,2}):(\d{2})\b/);
    if (!match) return null;
    const hours = match[1] ? Number(match[1]) : 0;
    const mins = Number(match[2]);
    const secs = Number(match[3]);
    if (mins > 59 || secs > 59) return null;
    return hours * 3600 + mins * 60 + secs;
  }

  function detectFakeScarcity(findings) {
    const candidates = document.querySelectorAll('p, span, div, strong, b, em, li');
    const patterns = [
      /\bonly\s+\d+\s+left\b/i,
      /\b\d+\s+people\s+are\s+viewing\b/i,
      /\bselling\s+fast\b/i
    ];

    for (const el of candidates) {
      if (el.children.length > 2) continue;
      const text = (el.textContent || '').trim();
      if (!text || text.length > 140) continue;
      for (const re of patterns) {
        const m = text.match(re);
        if (m) {
          highlightElement(el, 'Possible fake scarcity', 'medium');
          findings.push({
            type: 'fake_scarcity',
            label: 'Possible fake scarcity / pressure cue',
            evidence: m[0],
            severity: 'medium'
          });
          break;
        }
      }
    }
  }

  function detectConfirmShaming(findings) {
    const clickables = document.querySelectorAll('a, button, [role="button"]');
    const shameRe = /no\s+thanks.*don'?t\s+like\s+saving|i\s+don'?t\s+want\s+to\s+save|prefer\s+paying\s+full/i;
    for (const el of clickables) {
      const text = (el.textContent || '').trim();
      if (!text || text.length > 160) continue;
      if (shameRe.test(text)) {
        highlightElement(el, 'Possible confirm-shaming', 'low');
        findings.push({
          type: 'confirm_shaming',
          label: 'Possible confirm-shaming decline link',
          evidence: text.slice(0, 60),
          severity: 'low'
        });
      }
    }
  }

  function getCheckboxLabelText(checkbox) {
    if (checkbox.id) {
      const explicit = document.querySelector('label[for="' + CSS.escape(checkbox.id) + '"]');
      if (explicit) return (explicit.textContent || '').trim();
    }
    const parentLabel = checkbox.closest('label');
    if (parentLabel) return (parentLabel.textContent || '').trim();
    if (checkbox.parentElement) return (checkbox.parentElement.textContent || '').trim();
    return '';
  }

  function detectPreselectedAddons(findings) {
    const checkboxes = document.querySelectorAll('input[type="checkbox"]');
    const addonRe = /(protection|insurance|plan|donation|subscription|rs\.?\s*\d+|₹\s*\d+|\$\s*\d+)/i;

    for (const cb of checkboxes) {
      if (!cb.checked) continue;
      const labelText = getCheckboxLabelText(cb);
      if (labelText && addonRe.test(labelText)) {
        const target = cb.closest('.addon-box') || cb.parentElement || cb;
        highlightElement(target, 'Pre-selected add-on', 'medium');
        findings.push({
          type: 'preselected_addon',
          label: 'Pre-selected paid add-on checkbox',
          evidence: labelText.slice(0, 70),
          severity: 'medium'
        });
      }
    }
  }

  function extractTotalAmount() {
    const totalCandidates = document.querySelectorAll(
      '#cart-total, #checkout-total, [id*="total"], [class*="total"], .summary-row'
    );
    let bestAmount = null;
    let bestEl = null;

    for (const el of totalCandidates) {
      const text = (el.textContent || '').trim();
      if (!/total/i.test(text) && !/total/i.test(el.id || '') && !/total/i.test(el.className || '')) {
        continue;
      }
      const match = text.match(/(?:Rs\.?|₹|\$)\s*([\d,]+(?:\.\d{1,2})?)/i);
      if (match) {
        const num = Number(match[1].replace(/,/g, ''));
        if (!Number.isNaN(num) && num > 0) {
          bestAmount = num;
          bestEl = el;
        }
      }
    }
    return { amount: bestAmount, element: bestEl };
  }

  function detectHiddenFees(findings) {
    const pathAndTitle = (window.location.pathname + ' ' + document.title).toLowerCase();
    const isCart = /\b(cart|bag|basket)\b/.test(pathAndTitle);
    const isCheckout = /\b(checkout|payment|summary)\b/.test(pathAndTitle);
    if (!isCart && !isCheckout) return;

    const { amount, element } = extractTotalAmount();
    if (amount === null) return;

    const storageKey = 'wts_cart_total_' + ORIGIN;
    if (isCart) {
      try {
        sessionStorage.setItem(storageKey, String(amount));
      } catch {
        // Ignore storage restrictions
      }
      return;
    }

    if (isCheckout) {
      try {
        const prevRaw = sessionStorage.getItem(storageKey);
        const prev = prevRaw ? Number(prevRaw) : null;
        if (prev !== null && !Number.isNaN(prev) && amount > prev) {
          highlightElement(element, 'Total rose from Rs ' + prev + ' to Rs ' + amount, 'high');
          findings.push({
            type: 'hidden_fees',
            label: 'Total rose between cart and checkout',
            evidence: 'Rs ' + prev + ' to Rs ' + amount,
            severity: 'high'
          });
        }
      } catch {
        // Ignore storage restrictions
      }
    }
  }

  function detectPhishingForm(findings) {
    const passwordInputs = document.querySelectorAll('input[type="password"]');
    if (passwordInputs.length === 0) return;

    for (const pw of passwordInputs) {
      const form = pw.closest('form');
      if (form) {
        const rawAction = form.getAttribute('action') || '';
        if (/^https?:\/\//i.test(rawAction)) {
          try {
            const actionHost = new URL(rawAction).hostname.toLowerCase();
            const pageHost = window.location.hostname.toLowerCase();
            if (actionHost && pageHost && actionHost !== pageHost) {
              highlightElement(form, 'Form posts to different host: ' + actionHost, 'high');
              findings.push({
                type: 'phishing_form',
                label: 'Login form submits to a different host',
                evidence: actionHost,
                severity: 'high'
              });
            }
          } catch {
            // Ignore invalid action URL
          }
        }
      }
    }

    const urgentRe = /(verify\s+kyc|account\s+will\s+be\s+blocked|suspended\s+within\s+\d+\s+hours)/i;
    const textEls = document.querySelectorAll('p, div, span, strong');
    for (const el of textEls) {
      if (el.children.length > 2) continue;
      const text = (el.textContent || '').trim();
      if (!text || text.length > 180) continue;
      const m = text.match(urgentRe);
      if (m) {
        highlightElement(el, 'Urgent account-blocking threat', 'high');
        findings.push({
          type: 'phishing_urgency',
          label: 'Urgent account-blocking language near login form',
          evidence: m[0],
          severity: 'high'
        });
        break;
      }
    }
  }

  function observeResettableCountdown(findings, onExtraFinding) {
    const clockEls = [];
    const candidates = document.querySelectorAll('span, p, div, strong, b, time');
    for (const el of candidates) {
      if (el.children.length > 1) continue;
      const text = (el.textContent || '').trim();
      if (!text || text.length > 60) continue;
      const secs = parseClockToSeconds(text);
      if (secs !== null && secs > 0) {
        clockEls.push({ el, initialSecs: secs });
      }
    }
    if (clockEls.length === 0) return;

    setTimeout(function () {
      let foundReset = false;
      for (const item of clockEls) {
        const afterSecs = parseClockToSeconds((item.el.textContent || '').trim());
        if (afterSecs === null || afterSecs >= item.initialSecs) continue;

        const key = 'wts_timer_' + ORIGIN;
        try {
          const prevRaw = sessionStorage.getItem(key);
          if (prevRaw) {
            const prev = JSON.parse(prevRaw);
            const isNewLoad = Date.now() - prev.savedAt > 1200;
            const nearlySameStart = Math.abs(item.initialSecs - prev.initialSecs) <= 10;
            if (isNewLoad && nearlySameStart) {
              const target = item.el.parentElement || item.el;
              highlightElement(target, 'Timer restarts on reload', 'medium');
              findings.push({
                type: 'resettable_countdown',
                label: 'Countdown timer restarts on reload',
                evidence: 'Started again near ' + Math.floor(item.initialSecs / 60) + 'm',
                severity: 'medium'
              });
              foundReset = true;
            }
          }
          sessionStorage.setItem(
            key,
            JSON.stringify({ initialSecs: item.initialSecs, savedAt: Date.now() })
          );
        } catch {
          // Ignore storage errors
        }
      }
      if (foundReset && typeof onExtraFinding === 'function') {
        onExtraFinding(findings);
      }
    }, 1200);
  }

  function sendFindings(findings) {
    try {
      chrome.runtime.sendMessage({
        action: 'PAGE_FINDINGS',
        url: window.location.href,
        findings: findings
      });
    } catch {
      // Extension context may be invalidated during reload; never throw into host page
    }
  }

  function runScan() {
    const findings = [];
    detectFakeScarcity(findings);
    detectConfirmShaming(findings);
    detectPreselectedAddons(findings);
    detectHiddenFees(findings);
    detectPhishingForm(findings);
    sendFindings(findings);

    observeResettableCountdown(findings, function (updated) {
      sendFindings(updated);
    });
  }

  chrome.runtime.onMessage.addListener(function (msg, _sender, sendResponse) {
    if (msg && msg.action === 'RESCAN') {
      runScan();
      sendResponse({ ok: true });
    }
  });

  runScan();
})();
