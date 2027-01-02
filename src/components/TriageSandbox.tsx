import React, { useState } from "react";
import type { Playbook } from "../types/playbook";
import {
  submitAnalystFeedback,
  type AnalystFeedbackStatus,
} from "../services/triageFeedback";

interface TriageSandboxProps {
  playbooks?: Playbook[];
}

interface TriageVerdict {
  mode: "live" | "fixture-fallback";
  region?: string;
  modelId?: string;
  lure_hash?: string;
  deduplicated?: boolean;
  sighting_count?: number;
  analyst_status?: AnalystFeedbackStatus | "unreviewed";
  matchedCode: string;
  matchedTitle: string;
  confidence: number;
  severity: "critical" | "high" | "medium";
  riskScore: number;
  detectedLanguage: string;
  englishTranslation: string;
  tactics: string[];
  summary: string;
  defenseAction: string;
  error?: string;
  message?: string;
}

const PLAYBOOK_OPTIONS = [
  { id: "REG-01", label: "REG-01 · Cross-Border Investment/Mule" },
  { id: "REG-02", label: "REG-02 · Authority Vishing/Remote-Access" },
  { id: "REG-03", label: "REG-03 · Bank Safe-Account Smishing" },
  { id: "REG-04", label: "REG-04 · Courier/Customs Shortlink" },
  { id: "REG-05", label: "REG-05 · Tax Refund/eFiling Impersonation" },
  { id: "REG-06", label: "REG-06 · Prepaid Electricity/Municipal Disconnect" },
  { id: "REG-07", label: "REG-07 · WhatsApp Task/Advance-Fee Job" },
  { id: "REG-08", label: "REG-08 · BEC Invoice Bank-Detail Swap" },
  { id: "REG-09", label: "REG-09 · SIM-Swap/Carrier OTP Takeover" },
  { id: "REG-10", label: "REG-10 · Fake E-Wallet/Pix Reversal" },
  { id: "GLB-01", label: "GLB-01 · AI Voice-Clone Emergency" },
  { id: "GLB-02", label: "GLB-02 · Deepfake Investment Endorsement" },
  { id: "GLB-03", label: "GLB-03 · Deepfake Executive Video BEC" },
  { id: "GLB-04", label: "GLB-04 · Deepfake Remote Interview Lure" },
] as const;

const SEVERITY_BADGE: Record<TriageVerdict["severity"], string> = {
  critical: "bg-red-500/20 text-red-300 border-red-500/40",
  high: "bg-amber-500/20 text-amber-300 border-amber-500/40",
  medium: "bg-sky-500/20 text-sky-300 border-sky-500/40",
};

export function TriageSandbox(_props: TriageSandboxProps) {
  const [lureText, setLureText] = useState("");
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [verdict, setVerdict] = useState<TriageVerdict | null>(null);
  const [activeLureHash, setActiveLureHash] = useState<string | null>(null);
  const [overridePlaybookId, setOverridePlaybookId] = useState<string>("REG-04");
  const [feedbackNotes, setFeedbackNotes] = useState<string>("");
  const [feedbackStatus, setFeedbackStatus] = useState<string | null>(null);
  const [isSubmittingFeedback, setIsSubmittingFeedback] = useState(false);

  const apiUrl = (import.meta.env.VITE_TRIAGE_API_URL ?? "").trim();

  async function handleAnalyze(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = lureText.trim();
    if (!trimmed) {
      setErrorBanner("Paste a suspicious message to run triage.");
      return;
    }
    if (!apiUrl) {
      setErrorBanner("Missing VITE_TRIAGE_API_URL environment variable.");
      return;
    }

    setIsAnalyzing(true);
    setErrorBanner(null);
    setFeedbackStatus(null);

    try {
      const response = await fetch(apiUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: trimmed }),
      });

      const data = (await response.json()) as TriageVerdict;

      if (response.status === 429) {
        setErrorBanner(
          data.message ||
            "Bedrock daily token quota throttled (429). Showing deterministic fixture-fallback verdict."
        );
        setVerdict(data);
        setActiveLureHash(data.lure_hash ?? null);
        if (data.matchedCode) setOverridePlaybookId(data.matchedCode);
        return;
      }

      if (!response.ok) {
        setVerdict(null);
        setActiveLureHash(null);
        setErrorBanner(
          data.message || data.error || `Request failed (HTTP ${response.status}).`
        );
        return;
      }

      setVerdict(data);
      setActiveLureHash(data.lure_hash ?? null);
      if (data.matchedCode) setOverridePlaybookId(data.matchedCode);
    } catch (err) {
      setVerdict(null);
      setActiveLureHash(null);
      setErrorBanner(
        err instanceof Error ? err.message : "Network error calling triage API."
      );
    } finally {
      setIsAnalyzing(false);
    }
  }

  async function handleAnalystFeedback(
    status: AnalystFeedbackStatus,
    overrideId?: string,
    notes?: string
  ) {
    if (!activeLureHash) {
      setFeedbackStatus("Run a triage check first to get a lure hash.");
      return;
    }

    setIsSubmittingFeedback(true);
    setFeedbackStatus("Saving feedback...");

    const result = await submitAnalystFeedback({
      lureHash: activeLureHash,
      status,
      overridePlaybookId: overrideId,
      notes,
    });

    setIsSubmittingFeedback(false);

    if (!result.ok) {
      setFeedbackStatus(result.error ?? "Could not save feedback.");
      return;
    }

    const savedStatus = result.record?.analyst_status ?? status;
    const savedOverride = result.record?.analyst_override_playbook_id;

    setVerdict((prev) =>
      prev ? { ...prev, analyst_status: savedStatus } : prev
    );
    setFeedbackStatus(
      `Saved as ${savedStatus}${savedOverride ? ` -> ${savedOverride}` : ""}.`
    );
  }

  return (
    <section className="mx-auto max-w-4xl space-y-4 rounded-xl border border-slate-800 bg-slate-950 p-6 text-slate-100">
      <header className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-semibold">Live AI Triage Sandbox</h2>
          <p className="text-xs text-slate-400">
            PII is scrubbed and URLs are defanged server-side before hashing and
            persistence.
          </p>
        </div>
        {verdict && (
          <span
            className={`rounded-full border px-2.5 py-0.5 text-xs font-medium ${
              verdict.mode === "live"
                ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-300"
                : "border-amber-500/40 bg-amber-500/15 text-amber-300"
            }`}
          >
            {verdict.mode === "live" ? "Live Bedrock" : "Fixture Fallback (429)"}
          </span>
        )}
      </header>

      <form onSubmit={(e) => void handleAnalyze(e)} className="space-y-3">
        <label htmlFor="lure-input" className="sr-only">
          Suspicious message
        </label>
        <textarea
          id="lure-input"
          rows={4}
          maxLength={1200}
          value={lureText}
          onChange={(e) => setLureText(e.target.value)}
          placeholder="Paste a suspicious SMS, WhatsApp, or email lure..."
          className="w-full rounded-lg border border-slate-700 bg-slate-900 p-3 text-sm text-slate-100 placeholder:text-slate-500 focus:border-indigo-500 focus:outline-none"
        />
        <div className="flex items-center justify-between gap-3">
          <span className="text-xs text-slate-500">
            {lureText.length} / 1200 chars
          </span>
          <button
            type="submit"
            disabled={isAnalyzing || !lureText.trim()}
            className="rounded-md bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isAnalyzing ? "Analyzing..." : "Analyze Lure"}
          </button>
        </div>
      </form>

      {errorBanner && (
        <div
          role="alert"
          className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-sm text-amber-200"
        >
          {errorBanner}
        </div>
      )}

      {verdict && (
        <div className="space-y-4 rounded-lg border border-slate-800 bg-slate-900/60 p-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-sm font-semibold text-indigo-300">
                  {verdict.matchedCode}
                </span>
                <span className="text-sm font-medium text-slate-100">
                  {verdict.matchedTitle}
                </span>
                <span
                  className={`rounded-full border px-2 py-0.5 text-xs font-medium capitalize ${
                    SEVERITY_BADGE[verdict.severity]
                  }`}
                >
                  {verdict.severity}
                </span>
              </div>
              <p className="mt-1 text-sm text-slate-300">{verdict.summary}</p>
            </div>
            <div className="text-right text-xs text-slate-400">
              <div>Risk Score: {verdict.riskScore}/100</div>
              <div>Confidence: {Math.round(verdict.confidence * 100)}%</div>
              {typeof verdict.sighting_count === "number" && (
                <div>Sightings: {verdict.sighting_count}</div>
              )}
            </div>
          </div>

          <div className="grid gap-3 text-xs text-slate-300 sm:grid-cols-2">
            <div className="rounded-md border border-slate-800 bg-slate-950/60 p-2.5">
              <div className="font-semibold text-slate-400">Defense Action</div>
              <p className="mt-1">{verdict.defenseAction}</p>
            </div>
            <div className="rounded-md border border-slate-800 bg-slate-950/60 p-2.5">
              <div className="font-semibold text-slate-400">Tactics</div>
              <p className="mt-1">{verdict.tactics?.join(", ") || "—"}</p>
            </div>
          </div>

          {activeLureHash && (
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 font-mono text-[11px] text-slate-400">
              <span>lure_hash: {activeLureHash.slice(0, 16)}...</span>
              <span>
                status: {verdict.analyst_status ?? "unreviewed"}
              </span>
              {verdict.deduplicated && (
                <span className="text-indigo-300">deduplicated hit</span>
              )}
            </div>
          )}

          {/* Analyst feedback bar */}
          <div
            aria-label="Analyst feedback controls"
            className="flex flex-wrap items-center gap-2 rounded-lg border border-slate-700 bg-slate-900/70 p-3"
          >
            <button
              type="button"
              disabled={!activeLureHash || isSubmittingFeedback}
              onClick={() =>
                void handleAnalystFeedback("confirmed", undefined, feedbackNotes)
              }
              className="rounded-md bg-emerald-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-emerald-500 disabled:cursor-not-allowed disabled:opacity-50"
            >
              Confirm
            </button>

            <button
              type="button"
              disabled={!activeLureHash || isSubmittingFeedback}
              onClick={() =>
                void handleAnalystFeedback(
                  "false_positive",
                  undefined,
                  feedbackNotes
                )
              }
              className="rounded-md bg-amber-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-amber-500 disabled:cursor-not-allowed disabled:opacity-50"
            >
              False Positive
            </button>

            <div className="flex flex-wrap items-center gap-2">
              <label htmlFor="override-playbook-select" className="sr-only">
                Reclassify playbook
              </label>
              <select
                id="override-playbook-select"
                value={overridePlaybookId}
                disabled={!activeLureHash || isSubmittingFeedback}
                onChange={(e) => setOverridePlaybookId(e.target.value)}
                className="rounded-md border border-slate-600 bg-slate-800 px-2.5 py-1.5 text-sm text-slate-100 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {PLAYBOOK_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </select>

              <button
                type="button"
                disabled={!activeLureHash || isSubmittingFeedback}
                onClick={() =>
                  void handleAnalystFeedback(
                    "reclassified",
                    overridePlaybookId,
                    feedbackNotes
                  )
                }
                className="rounded-md bg-indigo-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-50"
              >
                Reclassify
              </button>
            </div>

            <input
              type="text"
              value={feedbackNotes}
              maxLength={300}
              disabled={!activeLureHash || isSubmittingFeedback}
              onChange={(e) => setFeedbackNotes(e.target.value)}
              placeholder="Optional analyst note (PII scrubbed server-side)"
              className="min-w-[220px] flex-1 rounded-md border border-slate-600 bg-slate-800 px-2.5 py-1.5 text-sm text-slate-100 placeholder:text-slate-400 disabled:cursor-not-allowed disabled:opacity-50"
            />

            {feedbackStatus && (
              <p role="status" className="w-full text-xs text-slate-300">
                {feedbackStatus}
              </p>
            )}
          </div>
        </div>
      )}
    </section>
  );
}

export default TriageSandbox;