import React, { useEffect, useState } from "react";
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

const STATUS_BADGE: Record<AnalystFeedbackStatus | "unreviewed", string> = {
  confirmed: "border-emerald-500/40 bg-emerald-500/15 text-emerald-300",
  false_positive: "border-amber-500/40 bg-amber-500/15 text-amber-300",
  reclassified: "border-indigo-500/40 bg-indigo-500/15 text-indigo-300",
  unreviewed: "border-slate-600 bg-slate-800/80 text-slate-300",
};

const CLEAN_QUOTA_NOTICE =
  "AI quota temporarily reached — showing instant deterministic heuristic analysis.";

export function TriageSandbox(_props: TriageSandboxProps) {
  const [lureText, setLureText] = useState("");
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [verdict, setVerdict] = useState<TriageVerdict | null>(null);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [activeLureHash, setActiveLureHash] = useState<string | null>(null);
  const [overridePlaybookId, setOverridePlaybookId] = useState<string>("REG-04");
  const [feedbackNotes, setFeedbackNotes] = useState<string>("");
  const [feedbackStatus, setFeedbackStatus] = useState<string | null>(null);
  const [isSubmittingFeedback, setIsSubmittingFeedback] = useState(false);

  const apiUrl = (import.meta.env.VITE_TRIAGE_API_URL ?? "").trim();

  // Close drawer on Escape key
  useEffect(() => {
    if (!isDrawerOpen) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setIsDrawerOpen(false);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isDrawerOpen]);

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
        setErrorBanner(CLEAN_QUOTA_NOTICE);
        setVerdict(data);
        setActiveLureHash(data.lure_hash ?? null);
        if (data.matchedCode) setOverridePlaybookId(data.matchedCode);
        setIsDrawerOpen(true);
        return;
      }

      if (!response.ok) {
        setVerdict(null);
        setActiveLureHash(null);
        setIsDrawerOpen(false);
        setErrorBanner(
          data.message || data.error || `Request failed (HTTP ${response.status}).`
        );
        return;
      }

      setVerdict(data);
      setActiveLureHash(data.lure_hash ?? null);
      if (data.matchedCode) setOverridePlaybookId(data.matchedCode);
      setIsDrawerOpen(true);
    } catch (err) {
      setVerdict(null);
      setActiveLureHash(null);
      setIsDrawerOpen(false);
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

  const reviewStatus = verdict?.analyst_status ?? "unreviewed";
  const confidencePct = verdict ? Math.round(verdict.confidence * 100) : 0;

  return (
    <>
      <section className="mx-auto max-w-4xl space-y-4 rounded-xl border border-slate-800 bg-slate-950 p-6 text-slate-100">
        <header className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-semibold">Live AI Triage Sandbox</h2>
            <p className="text-xs text-slate-400">
              PII is scrubbed and URLs are defanged server-side before analysis.
            </p>
          </div>
          {verdict && (
            <button
              type="button"
              onClick={() => setIsDrawerOpen(true)}
              className="rounded-md border border-indigo-500/40 bg-indigo-500/15 px-3 py-1.5 text-xs font-medium text-indigo-200 hover:bg-indigo-500/25"
            >
              Reopen last verdict ({verdict.matchedCode})
            </button>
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

        {errorBanner && !isDrawerOpen && (
          <div
            role="status"
            className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-sm text-amber-200"
          >
            {errorBanner}
          </div>
        )}
      </section>

      {/* Dismissible slide-over verdict drawer */}
      {isDrawerOpen && verdict && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-slate-950/70 backdrop-blur-[2px]"
          onClick={() => setIsDrawerOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-labelledby="verdict-drawer-title"
        >
          <aside
            className="flex h-full w-full max-w-lg flex-col gap-4 overflow-y-auto border-l border-slate-800 bg-slate-950 p-6 text-slate-100 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 border-b border-slate-800 pb-4">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    id="verdict-drawer-title"
                    className="font-mono text-sm font-semibold text-indigo-300"
                  >
                    {verdict.matchedCode}
                  </span>
                  <span
                    className={`rounded-full border px-2 py-0.5 text-xs font-medium capitalize ${
                      SEVERITY_BADGE[verdict.severity]
                    }`}
                  >
                    {verdict.severity}
                  </span>
                  <span
                    className={`rounded-full border px-2 py-0.5 text-xs font-medium capitalize ${STATUS_BADGE[reviewStatus]}`}
                  >
                    {reviewStatus.replace("_", " ")}
                  </span>
                </div>
                <h3 className="mt-1 text-base font-semibold text-slate-100">
                  {verdict.matchedTitle}
                </h3>
              </div>

              <button
                type="button"
                onClick={() => setIsDrawerOpen(false)}
                aria-label="Close verdict drawer"
                className="rounded-md border border-slate-700 bg-slate-900 px-2.5 py-1 text-xs text-slate-300 hover:bg-slate-800 hover:text-white"
              >
                Close
              </button>
            </div>

            {errorBanner && (
              <div
                role="status"
                className="rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-amber-200"
              >
                {errorBanner}
              </div>
            )}

            <p className="text-sm text-slate-300">{verdict.summary}</p>

            {/* Risk Score vs. Confidence breakdown */}
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-lg border border-slate-800 bg-slate-900/70 p-3">
                <div className="flex items-center justify-between text-xs text-slate-400">
                  <span>Risk Score</span>
                  <span className="font-semibold text-slate-100">
                    {verdict.riskScore}/100
                  </span>
                </div>
                <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-800">
                  <div
                    className={`h-full rounded-full ${
                      verdict.riskScore >= 80
                        ? "bg-red-500"
                        : verdict.riskScore >= 55
                        ? "bg-amber-500"
                        : "bg-sky-500"
                    }`}
                    style={{ width: `${Math.min(100, Math.max(0, verdict.riskScore))}%` }}
                  />
                </div>
                <p className="mt-1.5 text-[11px] text-slate-400">
                  Estimated harm if someone acts on this lure.
                </p>
              </div>

              <div className="rounded-lg border border-slate-800 bg-slate-900/70 p-3">
                <div className="flex items-center justify-between text-xs text-slate-400">
                  <span>
                    {verdict.mode === "live"
                      ? "AI Confidence"
                      : "Heuristic Certainty"}
                  </span>
                  <span className="font-semibold text-slate-100">
                    {confidencePct}%
                  </span>
                </div>
                <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-800">
                  <div
                    className="h-full rounded-full bg-indigo-500"
                    style={{ width: `${Math.min(100, Math.max(0, confidencePct))}%` }}
                  />
                </div>
                <p className="mt-1.5 text-[11px] text-slate-400">
                  {typeof verdict.sighting_count === "number"
                    ? `Match certainty · Sightings: ${verdict.sighting_count}`
                    : "Match certainty for this playbook."}
                </p>
              </div>
            </div>

            <div className="grid gap-3 text-xs text-slate-300">
              <div className="rounded-md border border-slate-800 bg-slate-900/50 p-3">
                <div className="font-semibold text-slate-400">Defense Action</div>
                <p className="mt-1">{verdict.defenseAction}</p>
              </div>
              <div className="rounded-md border border-slate-800 bg-slate-900/50 p-3">
                <div className="font-semibold text-slate-400">Tactics</div>
                <p className="mt-1">{verdict.tactics?.join(", ") || "—"}</p>
              </div>
            </div>

            {/* Analyst feedback controls */}
            <div
              aria-label="Analyst feedback controls"
              className="space-y-3 rounded-lg border border-slate-700 bg-slate-900/70 p-3"
            >
              <div className="text-xs font-semibold text-slate-300">
                Analyst Feedback
              </div>

              <div className="flex flex-wrap items-center gap-2">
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
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <label htmlFor="override-playbook-select" className="sr-only">
                  Reclassify playbook
                </label>
                <select
                  id="override-playbook-select"
                  value={overridePlaybookId}
                  disabled={!activeLureHash || isSubmittingFeedback}
                  onChange={(e) => setOverridePlaybookId(e.target.value)}
                  className="min-w-0 flex-1 rounded-md border border-slate-600 bg-slate-800 px-2.5 py-1.5 text-sm text-slate-100 disabled:cursor-not-allowed disabled:opacity-50"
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
                className="w-full rounded-md border border-slate-600 bg-slate-800 px-2.5 py-1.5 text-sm text-slate-100 placeholder:text-slate-400 disabled:cursor-not-allowed disabled:opacity-50"
              />

              {feedbackStatus && (
                <p role="status" className="text-xs text-slate-300">
                  {feedbackStatus}
                </p>
              )}
            </div>

            {activeLureHash && (
              <details className="rounded-md border border-slate-800 bg-slate-950/50 px-3 py-2 text-xs text-slate-400">
                <summary className="cursor-pointer select-none font-medium text-slate-300">
                  Technical details
                </summary>
                <div className="mt-2 flex flex-col gap-1 font-mono text-[11px] break-all">
                  <span>lure_hash: {activeLureHash}</span>
                  <span>status: {reviewStatus}</span>
                  <span>
                    mode: {verdict.mode === "live" ? "Live AI" : "Heuristic Mode"}
                  </span>
                  {verdict.deduplicated && (
                    <span className="text-indigo-300">deduplicated hit</span>
                  )}
                </div>
              </details>
            )}
          </aside>
        </div>
      )}
    </>
  );
}

export default TriageSandbox;