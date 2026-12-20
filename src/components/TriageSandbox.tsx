import { useMemo, useState } from 'react';
import { scrubPii } from '../utils/piiScrubber';
import type { Playbook } from '../types/playbook';

interface TriageSandboxProps {
  playbooks: Playbook[];
}

const SAMPLE_SMS =
  'URGENT: Pay a release fee for your frozen account at https://verify-example.co.za or call +27 82 555 0199 / email help@scam-example.com immediately.';

export function TriageSandbox({ playbooks }: TriageSandboxProps) {
  const [rawMessage, setRawMessage] = useState<string>('');
  const [copied, setCopied] = useState<boolean>(false);

  const triageResult = useMemo(() => {
    const scrub = scrubPii(rawMessage);
    const scrubbedText =
      (scrub as { scrubbedText?: string; text?: string }).scrubbedText ??
      (scrub as { text?: string }).text ??
      rawMessage;

    const normalizedRaw = rawMessage.toLowerCase().replace(/\s+/g, ' ').trim();
    const normalizedScrubbed = scrubbedText.toLowerCase().replace(/\s+/g, ' ').trim();

    const urlHosts = (rawMessage.match(/https?:\/\/([^\s/]+)/gi) ?? []).map((u) =>
      u.replace(/^https?:\/\//i, '').split('/')[0].toLowerCase()
    );

    const matches = playbooks
      .map((pb) => {
        const phraseHits = pb.indicators.filter((ind) => {
          const needle = ind.toLowerCase().replace(/\s+/g, ' ').trim();
          return (
            normalizedScrubbed.includes(needle) ||
            normalizedRaw.includes(needle) ||
            urlHosts.some((host) => host.includes(needle))
          );
        });

        // Secondary token overlap for SMS phrasing variations (e.g., "delivery", "fee", "otp", "bank")
        const tokens = new Set(
          `${normalizedScrubbed} ${urlHosts.join(' ')}`
            .replace(/[^a-z0-9.\s]/g, ' ')
            .split(/\s+/)
            .filter((t) => t.length >= 3)
        );

        const indicatorTokens = pb.indicators.flatMap((ind) =>
          ind
            .toLowerCase()
            .split(/\s+/)
            .filter((t) => t.length >= 3)
        );

        const tokenHits = Array.from(new Set(indicatorTokens)).filter((tok) =>
          tokens.has(tok)
        );

        const hitIndicators = phraseHits.length > 0 ? phraseHits : tokenHits;
        const score = phraseHits.length * 3 + tokenHits.length;

        return { playbook: pb, hitIndicators, score, isExact: phraseHits.length > 0 };
      })
      .filter((entry) => entry.score >= 2)
      .sort((a, b) => b.score - a.score);

    return { scrub: { ...scrub, scrubbedText }, matches };
  }, [rawMessage, playbooks]);

  async function handleCopy() {
    if (!triageResult.scrub.scrubbedText) return;
    try {
      await navigator.clipboard.writeText(triageResult.scrub.scrubbedText);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  }

  return (
    <section>
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '0.5rem',
          marginBottom: '0.75rem',
        }}
      >
        <h2 style={{ margin: 0 }}>
          Client-Side Triage Sandbox (Zero PII Leaves Browser)
        </h2>
        <div style={{ display: 'flex', gap: '0.5rem' }}>
          <button
            type="button"
            className="btn-secondary"
            onClick={() => setRawMessage(SAMPLE_SMS)}
          >
            Try sample SMS
          </button>
          {rawMessage && (
            <button
              type="button"
              className="btn-ghost"
              onClick={() => setRawMessage('')}
            >
              Clear
            </button>
          )}
        </div>
      </div>

      <textarea
        rows={3}
        value={rawMessage}
        onChange={(e) => setRawMessage(e.target.value)}
        placeholder="Paste a suspicious SMS, email, or chat snippet (e.g. 'Pay a release fee for your frozen account at https://example.com or call +27 82 555 0199')..."
      />

      {rawMessage.trim() && (
        <div style={{ marginTop: '0.85rem', fontSize: '0.9rem' }}>
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: '0.5rem',
              marginBottom: '0.35rem',
            }}
          >
            <strong>Scrubbed text:</strong>
            <button
              type="button"
              className="btn-secondary"
              onClick={handleCopy}
            >
              {copied ? 'Copied!' : 'Copy scrubbed text'}
            </button>
          </div>
          <p style={{ margin: '0 0 0.5rem' }}>
            <code>{triageResult.scrub.scrubbedText}</code>
          </p>
          <p style={{ margin: '0.25rem 0', color: 'var(--text-secondary)' }}>
            <strong>Redactions:</strong> {triageResult.scrub.summary.total} total (emails:{' '}
            {triageResult.scrub.summary.emails}, phones: {triageResult.scrub.summary.phones}, urls:{' '}
            {triageResult.scrub.summary.urls}, IDs/cards: {triageResult.scrub.summary.idsOrCards},
            handles: {triageResult.scrub.summary.handles})
          </p>
          {triageResult.matches.length > 0 ? (
            <ul style={{ margin: '0.5rem 0 0', paddingLeft: '1.25rem' }}>
              {triageResult.matches.map(({ playbook, hitIndicators }) => (
                <li key={playbook.playbook_id}>
                  <strong>{playbook.title_en}</strong> — matched:{' '}
                  {hitIndicators.join(', ')}
                </li>
              ))}
            </ul>
          ) : (
            <p style={{ margin: '0.5rem 0 0', color: 'var(--text-secondary)' }}>
              No indicator overlap against the current snapshot.
            </p>
          )}
        </div>
      )}
    </section>
  );
}