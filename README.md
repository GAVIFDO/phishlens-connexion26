# PhishLens

AI-Powered Phishing Detection and Prevention Web Console (Proof of Concept) built by **Team Anandians, Ananda College** for **CONNEXION '26: Real World Problem Solving (Stage 01)**.

## Overview

PhishLens helps everyday users, students, and small organizations detect phishing attempts across emails, SMS messages, WhatsApp chats, and suspicious URLs before clicking a malicious link or sharing sensitive credentials.

It runs as a zero-build, offline-ready client-side SOC console combining a weighted 5-vector NLP engine (including Sri Lankan Singlish scam cues) and a homoglyph-aware URL anatomy dissector, with an optional Google Gemini API hook for live semantic second-opinion analysis.

## How It Works (4-Stage Hybrid Pipeline)

Click **How It Works** in the top bar inside the app to inspect the pipeline visually:

1. **Input Parser**: Normalizes Email, SMS, and WhatsApp payloads, extracts sender domains, strips trailing punctuation from URLs, and prepares tokens in browser memory.
2. **5-Vector Weighted NLP + Singlish Engine & Levenshtein URL Dissector**:
   - Evaluates Link & Domain Risk (`27%`), Credential/OTP Harvesting (`25%`), Brand Impersonation (`20%`), Urgency & Pressure (`18%`), and Lure & Structural Anomalies (`10%`).
   - Detects Romanized Sinhala (Singlish) scam phrases tagged as `Local Singlish Scam Cue`.
   - Parses URL segments and applies lookalike character normalization (`0 -> o`, `1 -> l/i`, `3 -> e`, `5 -> s`, `@ -> a`) plus Levenshtein edit distance to catch brand typosquatting.
3. **Risk Fusion**: Combines weighted signals with deterministic high-risk floors (including multi-cue URL-less Singlish OTP attacks), outputs a `0–100` verdict (`Safe`, `Suspicious`, `High Risk Phishing`), renders the 5-axis Threat Radar, and builds clickable highlights and Safe Redacted View.
4. **Optional Gemini Semantic Layer**: If an API key is supplied via **AI Engine Config**, sends a concise review prompt to Gemini 2.0 Flash for a 2-sentence semantic assessment; otherwise operates completely offline with graceful fallback.

## Key Features

- **Message Scanner**:
  - Multi-channel input (`Email`, `SMS`, `WhatsApp / Chat`) with 5 quick test samples including **Singlish WhatsApp Scam**.
  - Brief `350ms` scanning shimmer/progress feedback and animated risk gauge.
  - **5-Axis SVG Threat Radar** displayed next to the signal breakdown bars.
  - **Threat Highlights / Safe Redacted View** toggle that automatically masks suspicious links and OTP/card/KYC request segments (English and Singlish).
  - Clickable threat tokens with inline explanation callouts describing why attackers use each tactic.
- **Sri Lankan Singlish Scam Detection**:
  - Detects 9 localized Romanized Sinhala phishing phrases (`account eka block`, `otp eka ewanna`, `otp eka denna`, `kyc update karanna`, `parcel eka hold`, `link eka click karanna`, `card details ewanna`, `prize ekak dinna`, `bank eken katha`) tagged as `Local Singlish Scam Cue`.
- **URL & Domain Dissector**:
  - 5-check safety checklist strip (**HTTPS**, **Host Format**, **TLD Reputation**, **Shortener Check**, **Brand Match**).
  - **Domain Spoof Diff** card displaying suspicious hosts side-by-side against legitimate official domains with altered/lookalike characters highlighted in crimson (for example, `paypa1-support.top` vs `paypal.com`).
  - Segment-by-segment anatomy cards covering Protocol, Subdomain, Root Domain, TLD, and Path & Query.
- **Live Inbox Demo**:
  - Realistic chat-bubble cards for SMS and WhatsApp messages, and email header blocks showing simulated `SPF`, `DKIM`, and `DMARC` status pills (`Pass` for legitimate emails, `Fail` for spoofed phishing emails).
  - One-click **Auto-Scan All**, **Quarantine**, **Mark Safe**, and **Send to Deep Scanner** actions on every message.
- **Scan Log & Printable Incident Report**:
  - Persists session scans in browser `localStorage`.
  - Exports structured JSON (`Export JSON Report`) and clean white-background printable/PDF incident reports (`Print / Save PDF Report` powered by `@media print`).
- **Phish Training ("Spot the Phish")**:
  - Interactive 5-round quiz mixing realistic Sri Lankan and global phishing and legitimate messages.
  - Live score counter (`X / 5`), progress bar, immediate feedback highlighting exact PhishLens AI red flags inline, final accuracy summary, and replay controls.

## Project Structure

```text
phishlens-web/
├── index.html
├── README.md
├── styles/
│   ├── main.css
│   └── components.css
├── data/
│   ├── rules.js
│   └── samples.js
└── scripts/
    ├── urlInspector.js
    ├── analyzer.js
    ├── geminiClient.js
    └── app.js
```

## Setup & Running Locally

No build tools, package installs, or backend servers are required.

1. Clone `https://github.com/GAVIFDO/phishlens-connexion26.git` or extract `PhishLens_POC.zip`.
2. Open `index.html` directly in any modern browser (Chrome, Edge, Firefox, or Safari), or host directly on GitHub Pages.
3. Explore all five tabs (**Message Scanner**, **URL Dissector**, **Live Inbox Demo**, **Scan Log**, **Phish Training**) and click **How It Works** to review the pipeline.
4. *(Optional)* Click **AI Engine Config** in the top bar to supply a Google Gemini API key (stored only in local browser session storage) for live semantic second-opinion analysis.

## Team Credits

Built by **Team Anandians, Ananda College** for **CONNEXION '26**.

## AI Tools Disclosure

In accordance with CONNEXION '26 rules, our team discloses the following AI assistance used during Stage 01 development:

- **AI Development Assistant (Brainstorming, Debugging, and Styling)**: Used to brainstorm phishing and Singlish indicator categories, refine regular expressions and edit-distance edge cases, troubleshoot CSS layout/responsiveness issues, and polish visual styling and documentation wording.
- **Google Gemini API (Optional Runtime Integration)**: Integrated as an optional client-side second-opinion layer alongside the local offline scoring engine.

All system architecture, scoring weights, interactive workflows, scenario curation, and final testing were directed, assembled, and verified by **Team Anandians, Ananda College**.
