# Web Trust Shield — Working Prototype (Rule-Based Baseline v0.1)

**College:** Indore Institute of Science and Technology, Indore (4th Year CSE, Group CS2-18)  
**Team:** Prathmesh Gawade, Lakshya Shaileewal, Mayur Kumar Kose

> **Honesty Note:** This prototype is a **rule-based baseline (v0.1)** using deterministic DOM and URL heuristics. It does **not** include trained ML models yet, and it makes no accuracy, precision, or recall claims. Verdicts are risk indications with plain-language reasons, not proof of wrongdoing.

## 1. Run Steps (Offline Ready)

Requirements: **Node.js 18+** (tested on Node v22). No external network, no CDN, no build step.

```bash
cd web-trust-shield-prototype
npm install
npm start
```

Server starts on `http://localhost:3000`:
- Demo Hub: `http://localhost:3000/demo`
- DemoMart Product Page: `http://localhost:3000/demo/shop.html`
- DemoMart Cart & Checkout: `http://localhost:3000/demo/cart.html` -> `checkout.html`
- ExampleBank Lookalike Login: `http://localhost:3000/demo/bank.html`
- Mobile-Style Link Checker: `http://localhost:3000/app`

Run functional unit tests:

```bash
npm test
```

## 2. Load the Chrome Extension (Manifest V3)

1. Open Chrome and navigate to `chrome://extensions`.
2. Turn on **Developer mode** (top-right toggle).
3. Click **Load unpacked**.
4. Select the `web-trust-shield-prototype/extension/` folder.
5. Pin **Web Trust Shield** to the toolbar so you can see the badge (`OK`, `!`, `!!`) and open the popup.

## 3. What Is Implemented vs Planned

| Component | Status | Notes |
| --- | --- | --- |
| Express API server (`server/index.js`) | Implemented | `/api/scan/url`, `/api/scan/page`, `/api/history`, `/api/feedback`, `/api/status` |
| URL heuristics (`server/detect.js`) | Implemented | 10 explainable rule checks (IP host, `@`, length, hyphens, subdomains, punycode, keywords, brand mismatch, HTTP, uncommon TLDs) |
| Dark-pattern DOM detectors (`extension/content.js`) | Implemented | Resettable countdown, fake scarcity, confirm-shaming, pre-selected add-on, cart-to-checkout hidden fees, phishing-style form |
| Chrome extension popup & badge | Implemented | Dark navy UI, verdict chip, reasons, rescan, feedback, last 5 scans, status panel, offline fallback |
| Mobile-style link checker (`/app`) | Implemented | Responsive phone-sized web stand-in for the planned React Native app |
| Local scan history & feedback (`data/store.json`) | Implemented | Stores domain + verdict + feedback only (never full URL or page text) |
| Dark-pattern & phishing coverage across arbitrary real-world sites | Partially working | Rules target common patterns; sites with heavily obfuscated/custom DOMs may be missed |
| Trained phishing URL classifier | Planned | Next phase; will be evaluated on held-out labeled datasets |
| Trained dark-pattern text classifier | Planned | Next phase; planned after collecting/labeling benchmark pages |
| React Native mobile app | Planned | `/app` demonstrates the planned mobile UX against the same API |
| Persistent database | Planned | Prototype uses local `data/store.json` |
