# Amplify Scam Radar

AI-assisted scam intelligence, PII-scrubbed lure triage, and persistent analyst feedback deployed on **AWS Amplify Hosting** with a scale-to-zero serverless backend.

- **Live Deployment:** `https://main.dftgxgr0uuf7o.amplifyapp.com`
- **Repository:** `https://github.com/vh-th2/amplify-scam-radar`
- **Primary Category Tag:** `#social-good` *(aligned with cross-border fraud defense and analyst triage)*
- **Author:** Vhuthu Francis Tshavhungwe (`vh-th2`)

---

## Why This Matters (Judging Rubric Alignment)

Evaluated across the four equal competition pillars:

1. **Technical Innovation & Originality (25%)**
   - **Server-side PII scrubbing & URL defanging** prior to hashing (`lure_hash`) and persistence—preventing raw personal data from entering DynamoDB.
   - **DynamoDB deduplication & TTL lifecycle** (`scam-radar-triage-events`, partition key `lure_hash`, 90-day `expires_at` TTL) that tracks `sighting_count` across repeated lures.
   - **Graceful `429` quota fallback:** When Amazon Bedrock (`eu.amazon.nova-micro-v1:0` in `eu-west-1`) hits daily token throttling, the API returns a deterministic heuristic verdict (`fixture-fallback`) while still preserving deduplication and analyst review state.
   - **Cross-border playbook mapping:** 14-typology matrix (`REG-01`–`REG-10`, `GLB-01`–`GLB-04`) informed by global fraud patterns (including PIX-style instant payment lures, courier shortlinks, authority vishing, and deepfake/voice-clone funnels).

2. **Craft & Execution (25%)**
   - **React + TypeScript + Vite** frontend with a dismissible slide-over **Verdict Drawer**, **Reopen last verdict** session recovery, **Risk Score vs. Confidence/Heuristic Certainty** visual breakdown, clean `429` quota notice, and collapsible **Technical details** (`lure_hash`, status, deduplication flag).
   - **Persistent analyst feedback loop** (`src/services/triageFeedback.ts`) supporting `confirmed`, `false_positive`, and `reclassified` overrides with optional scrubbed notes.
   - **Explicit error boundaries:** Surfaces `404` on unknown `lure_hash` feedback updates rather than masking failures as `500`.

3. **Usefulness & Impact (25%)**
   - Helps fraud analysts, SOC responders, and community defenders triage suspicious SMS, WhatsApp, and email lures quickly without re-analyzing identical campaigns.
   - Separates **Risk Score** (potential harm if acted upon) from **Confidence / Heuristic Certainty** (classifier match strength), reducing false escalation.

4. **Creativity & Storytelling (25%)**
   - Built for a clear, under-3-minute demo flow: paste a courier lure -> inspect the drawer verdict & risk/confidence bars -> submit analyst feedback -> re-analyze to confirm deduplication and `sighting_count` increment.

---

## Architecture

```text
Browser (Amplify Hosting - React/Vite/TS)
  ├── POST / (VITE_TRIAGE_API_URL) ──► Lambda Function URL: analyze-lure (eu-west-1)
  │                                        ├── Scrub PII & defang URLs -> SHA-256 lure_hash
  │                                        ├── Bedrock (eu.amazon.nova-micro-v1:0)
  │                                        │     └── On 429 -> deterministic heuristic fallback
  │                                        └── DynamoDB: scam-radar-triage-events (On-Demand + TTL)
  └── POST action:"feedback" ─────────► DynamoDB conditional update (analyst_status, override, notes)
