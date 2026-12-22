# PhishLens

AI-Powered Phishing Detection and Prevention Web Application (Proof of Concept) built for **CONNEXION '26: Real World Problem Solving (Stage 01)**.

## Overview

PhishLens helps everyday users, students, and small organizations detect phishing attempts across emails, SMS messages, WhatsApp chats, and suspicious URLs before clicking a malicious link or sharing sensitive credentials.

It combines a fast client-side weighted NLP and URL heuristic engine (which runs completely offline in the browser) with an optional live Google Gemini API hook for semantic second-opinion reasoning.

## Key Features

- **Multi-Channel Message Scanner**: Evaluates emails, SMS, and WhatsApp messages across five weighted risk dimensions (Link & Domain Risk, Credential/OTP Harvesting, Brand Impersonation, Urgency & Pressure, and Lure Anomalies).
- **Inline Threat Highlighting**: Highlights manipulative phrases, OTP traps, and suspicious URLs directly inside the pasted message so users understand *why* a message was flagged.
- **URL & Domain Anatomy Dissector**: Breaks down any link into Protocol, Subdomain, Root Domain, TLD, and Path, detecting typosquatting via Levenshtein edit distance, lookalike character substitutions (`paypa1`, `micros0ft`), raw IP hosts, URL shorteners, and high-risk TLDs.
- **Live Phishing Inbox Simulator**: Demonstrates real-world interception on pre-loaded local and global scam scenarios (fake bank KYC alerts, parcel customs fees, spoofed IT password resets) with one-click auto-scan and quarantine actions.
- **Session Audit Log & Export**: Stores scan history in browser `localStorage` and exports structured JSON incident reports.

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

1. Clone this repository or extract the project ZIP archive.
2. Open `index.html` directly in any modern web browser (Chrome, Edge, Firefox, or Safari), or serve the folder with VS Code Live Server.
3. Click any of the quick test samples or paste your own message/URL to test the detection engine.
4. *(Optional)* Click **AI Engine Config** in the top bar to add a Google Gemini API key for live semantic second-opinion checks.

## AI Tools Disclosure

In accordance with CONNEXION '26 rules, our team discloses the following AI assistance used during Stage 01 development:

- **Google Gemini**: Used as a development assistant to brainstorm phishing indicator categories, refine regular expressions for URL parsing, generate realistic sample test messages for the demo inbox, and proofread project documentation.
- **Google Gemini API (Optional Runtime Integration)**: Integrated as an optional client-side semantic analysis layer alongside our team's local heuristic and NLP scoring engine.

All system architecture decisions, UI layout, weighted scoring formulas, URL anatomy visualization, and interactive workflow logic were designed, assembled, and verified by our team.
