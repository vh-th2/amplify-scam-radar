# Amplify Scam Radar

A fast, zero-cost-friendly threat intelligence dashboard for inspecting phishing redirect chains and tracking regional and global scam typologies—covering South Africa/SADC corridors alongside generative AI voice and video scams in the Americas and globally.

**Live Deployment:** https://main.dftgxgr0uuf7o.amplifyapp.com  
**Repository:** https://github.com/vh-th2/amplify-scam-radar

---

## Key Features

* **Global & Regional Scam Intelligence Matrix (`RegionalScamsMatrix`)**
  * **14 curated scam typologies:** 10 regional (South Africa / SADC & cross-border) + 4 global/Americas generative AI vectors (AI voice cloning, deepfake video investment lures, deepfake executive video BEC, and deepfake remote hiring interviews).
  * **4-way filtering:** Filter by **Corridor** (`All`, `South Africa`, `Americas`, `Global`), **Attack Channel** (including `Voice` and `Video`), **Kill-Chain Stage**, and keyword search with instant result counts and one-click reset.
  * **Actionable intelligence cards:** Each entry displays its ID (`REG-01`–`REG-10`, `GLB-01`–`GLB-04`), severity badge and risk score, indicators of compromise, defanged `hxxps://` examples, and defense actions.
* **Live KPI Summary Strip (`RadarStatsStrip`)**
  * Dynamically computes metrics directly from `src/data/regionalScams.ts`: **Total Typologies (14)**, **Critical Severity**, **Voice & Video**, and **Corridors Covered**.
* **Link Redirect Sandbox (`LinkRedirectSandbox`)**
  * **Fixture Mode:** Safely inspect pre-built multi-hop redirect chains (bank SMS → OTP harvest, WhatsApp task scams, prepaid meter disconnect lures, QR parking stickers, and crypto seed-phrase traps) with defanged URLs and per-hop analyst notes.
  * **Proxy Mode:** Trace live redirect chains safely via the serverless proxy endpoint in `af-south-1` (e.g., `https://httpbin.org/redirect/3`) without exposing the user's browser directly to untrusted destinations.
* **Triage Sandbox (`TriageSandbox`)**
  * Interactive quick-triage workspace anchored below the KPI strip and snapshot status bar.

---

## Architecture & Tech Stack

| Layer | Technology |
| :--- | :--- |
| **Frontend** | React, TypeScript, Vite |
| **Hosting & CI/CD** | AWS Amplify (auto-builds from `main`) |
| **Data Layer** | Static TypeScript intelligence dataset (`src/data/regionalScams.ts`) + snapshot metadata (`src/data/snapshots/latest.json`) |
| **Redirect Proxy** | Serverless Lambda endpoint (`af-south-1`) for live redirect tracing |

### Project Structure

```text
src/
├── App.tsx                             # Main dashboard layout
├── components/
│   ├── SnapshotStatusBar.tsx           # Snapshot ID, UTC timestamp & mode indicator
│   ├── RadarStatsStrip.tsx             # Dynamic KPI cards powered by regionalScams.ts
│   ├── TriageSandbox.tsx               # Interactive triage panel
│   ├── LinkRedirectSandbox.tsx         # Fixture & Proxy redirect chain inspector
│   └── RegionalScamsMatrix.tsx         # 14-typology filterable intelligence matrix
└── data/
    ├── regionalScams.ts                # 10 regional + 4 global AI scam typologies
    └── snapshots/
        └── latest.json                 # Snapshot status metadata