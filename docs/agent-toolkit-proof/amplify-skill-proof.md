# AWS Agent Toolkit Proof — Amplify Scam Radar

## Project Metadata
- **Repository:** `vh-th2/amplify-scam-radar`
- **Branch:** `main`
- **Hosting Target:** AWS Amplify Hosting (static React + Vite `dist` bundle)
- **Hackathon Tag:** `#social-good`
- **Last Updated (UTC):** 2026-12-20

## Steering / Skill Usage Summary
- **Goal:** Deploy a zero-idle-cost, snapshot-driven cross-border scam playbook radar with client-side PII redaction.
- **Agent-Assisted Steps Verified:**
  1. Configured static SPA build settings (`npm install`, `npm run build`, output directory `dist`) without SSR compute or provisioned databases.
  2. Verified IAM service role isolation ("Create a new role") for the Amplify app.
  3. Resolved initial `ENOENT` on missing `package.json` by scaffolding React + Vite + TypeScript at repo root and committing `package-lock.json`.
  4. Added versioned snapshot envelope (`src/data/snapshots/latest.json`) and browser-only PII redaction (`src/utils/piiScrubber.ts`).
  5. Wired `SnapshotStatusBar`, `RadarFilters`, `PlaybookCard`, and `TriageSandbox` in `src/App.tsx`.

## Cost & Security Guardrails
- **AWS Budgets:** Monthly fixed cost alerts configured at `$1.00` (80% actual / 100% forecasted) and `$5.00` (100% actual).
- **Redaction Policy:** Account IDs, access keys, tokens, and personal contact details are intentionally omitted from this proof artifact and Git history.
- **Public URL Persistence:** Configured to remain publicly reachable through Gate 3 judging (February 2027).

## Screenshot / Log Attachment Checklist
- [ ] Amplify build green screenshot (`main` branch, redacted account ID)
- [ ] AWS Budgets alerts screenshot (`$1.00` and `$5.00`, redacted account ID)
- [ ] Live `*.amplifyapp.com` UI screenshot showing `TriageSandbox` redacting sample input