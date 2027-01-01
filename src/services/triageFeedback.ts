export type AnalystFeedbackStatus =
  | "confirmed"
  | "false_positive"
  | "reclassified";

export interface SubmitAnalystFeedbackInput {
  lureHash: string;
  status: AnalystFeedbackStatus;
  overridePlaybookId?: string | null;
  notes?: string | null;
  apiUrl?: string;
  timeoutMs?: number;
}

export interface TriageRecord {
  lure_hash: string;
  analyst_status: AnalystFeedbackStatus | "unreviewed";
  analyst_override_playbook_id: string | null;
  analyst_notes: string | null;
  reviewed_at: string | null;
  sighting_count?: number;
  verdict_mode?: "live" | "fixture-fallback";
}

export interface SubmitAnalystFeedbackResponse {
  ok: boolean;
  record?: TriageRecord;
  error?: string;
}

export async function submitAnalystFeedback(
  input: SubmitAnalystFeedbackInput
): Promise<SubmitAnalystFeedbackResponse> {
  const endpoint = (
    input.apiUrl ?? import.meta.env.VITE_TRIAGE_API_URL ?? ""
  ).trim();

  if (!endpoint) {
    return { ok: false, error: "Missing VITE_TRIAGE_API_URL configuration." };
  }

  const lureHash = input.lureHash.trim();
  if (!lureHash) {
    return { ok: false, error: "Missing lure_hash for feedback submission." };
  }

  const overridePlaybookId =
    input.status === "reclassified"
      ? (input.overridePlaybookId ?? "").trim()
      : null;

  if (input.status === "reclassified" && !overridePlaybookId) {
    return {
      ok: false,
      error: "Select a target playbook ID when reclassifying a lure.",
    };
  }

  const controller = new AbortController();
  const timer = window.setTimeout(
    () => controller.abort(),
    input.timeoutMs ?? 10_000
  );

  try {
    const response = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: controller.signal,
      body: JSON.stringify({
        action: "feedback",
        lure_hash: lureHash,
        status: input.status,
        override_playbook_id: overridePlaybookId,
        notes: input.notes?.trim() ? input.notes.trim().slice(0, 300) : null,
      }),
    });

    const data = (await response
      .json()
      .catch(() => ({}))) as SubmitAnalystFeedbackResponse;

    if (!response.ok) {
      return {
        ok: false,
        error:
          data.error ?? `Feedback request failed with HTTP ${response.status}.`,
      };
    }

    return { ok: true, record: data.record };
  } catch (err) {
    if (err instanceof DOMException && err.name === "AbortError") {
      return { ok: false, error: "Feedback request timed out." };
    }
    return {
      ok: false,
      error:
        err instanceof Error ? err.message : "Network error submitting feedback.",
    };
  } finally {
    window.clearTimeout(timer);
  }
}
