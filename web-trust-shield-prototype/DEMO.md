# Web Trust Shield — 5-Minute Demo Script & Viva Guide

## 5-Minute Live Demo Flow

Make sure the server is running (`npm start`) and the Chrome extension is loaded from `extension/`.

1. **DemoMart Product Page (`http://localhost:3000/demo/shop.html`) — ~1 min**
   - Open `shop.html` with the extension enabled.
   - Point out the highlighted elements on the page: fake scarcity (`"Only 2 left!"`, `"14 people are viewing this"`), pre-selected add-on (`"Add Premium Protection Plan, Rs 499"`), and confirm-shaming link (`"No thanks, I don't like saving money"`).
   - Click the **Web Trust Shield** toolbar icon to show the popup verdict, risk score, plain-language reasons, and the Implemented vs Planned status panel.

2. **Reload to Show Resettable Countdown (`shop.html`) — ~45 sec**
   - Wait 2–3 seconds so the timer ticks down from `09:59`, then **reload the page**.
   - Wait ~1.5 seconds after reload: the extension detects that the timer restarted near `09:59`, highlights `"Timer restarts on reload"`, and updates the popup reasons.

3. **Cart to Checkout Hidden Fees (`cart.html` -> `checkout.html`) — ~1 min**
   - Click **Add to Cart** / **Go to Cart** to open `cart.html` (Total: `Rs 1,999`).
   - Click **Proceed to Checkout** to open `checkout.html` (Total: `Rs 2,447` due to Convenience fee + Handling fee).
   - Show the red highlight on the checkout total (`Total rose from Rs 1999 to Rs 2447`) and open the popup to show the updated verdict.

4. **ExampleBank Lookalike Login (`http://localhost:3000/demo/bank.html`) — ~1 min**
   - Open `bank.html`. Point out the `"DEMO PAGE: fictional brand, for testing only"` banner.
   - Show the highlights on the urgent KYC warning and the form whose `action` points to `collect.example.invalid`.
   - Click **Verify & Sign In** to prove the form handler blocks submission and displays `"Demo only, nothing was sent"`.

5. **Mobile-Style Link Checker (`http://localhost:3000/app`) — ~1 min**
   - Open `/app` (or copy a test URL from `/demo/index.html`).
   - Paste `http://paytm-kyc-update-now.xyz/verify?otp=1` and click **Check**.
   - Show the `deceptive` verdict card, plain-language reasons, and the Recent Scans list below.
   - Optionally click **Mark as wrong** or **Looks right** to show user feedback saving to `/api/feedback`.

---

## Fallback If Something Breaks

- **Pre-record a 2-minute backup video** of the 5 steps above on your laptop before entering the viva room.
- **If `npm start` or port 3000 fails:** The Chrome extension still works on `file://` or any open tab using its built-in local rule fallback (`"API offline: showing local rules only"`).
- **If Chrome extension fails to load:** Open `/demo` and `/app` directly in the browser, and run `npm test` in the terminal to demonstrate the URL & page-merge rules.

---

## 8 Likely Faculty Questions & Honest Answers

1. **Where is the AI / Machine Learning?**  
   This prototype is the **rule-based baseline (v0.1)**. All detections shown today use deterministic DOM and URL heuristics. Trained phishing and dark-pattern text classifiers are the **planned next phase** and will be evaluated on held-out labeled datasets.

2. **What is new compared with Google Safe Browsing?**  
   Google Safe Browsing focuses primarily on known malicious URLs and blocklists. Web Trust Shield combines **URL structure heuristics** with **client-side dark-pattern detection** (fake timers, confirm-shaming, pre-selected add-ons, cart-to-checkout fee jumps) and presents **plain-language reasons** rather than a black-box block screen.

3. **Why a mobile app / link checker?**  
   In India, many phishing links arrive via **SMS, WhatsApp, or Telegram** rather than desktop browsing. A mobile-style link checker lets users paste and inspect a link *before* opening it in a browser. Today `/app` is the responsive web version of the planned React Native app.

4. **How will you measure accuracy?**  
   We will evaluate the planned ML models on **held-out, labeled benchmark datasets** (e.g., public phishing URL corpora and annotated dark-pattern e-commerce datasets) using standard classification metrics (precision, recall, F1, false-positive rate). We intentionally report **no accuracy numbers** for this rule-based prototype because we have not run a formal benchmark evaluation yet.

5. **Does your extension send user passwords or browsing history to a server?**  
   No. The extension never reads password values, never submits forms, and the backend (`server/store.js`) stores only the **domain name** and the **verdict/reasons**—never the full URL query string or page text.

6. **What if the backend server is offline?**  
   `content.js` and `background.js` fall back to local rule scoring in the browser and display `"API offline: showing local rules only"` in the popup without crashing the page.

7. **Can websites bypass these rules?**  
   Yes. Simple rule-based heuristics can be bypassed by obfuscated text, images instead of text, or custom shadow-DOM widgets. That is exactly why a rule-based baseline is paired with a planned ML classifier phase and user feedback (`Mark as wrong`).

8. **Why Express + local JSON instead of a full database?**  
   For an offline-ready prototype, Express + `data/store.json` requires zero external services or credentials and runs reliably on any laptop. A persistent database is listed under Planned for multi-user deployment.
