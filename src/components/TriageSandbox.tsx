import { useMemo, useState } from 'react';
import { scrubPii } from '../utils/piiScrubber';
import type { Playbook } from '../types/playbook';

interface TriageSandboxProps {
  playbooks: Playbook[];
}

export function TriageSandbox({ playbooks }: TriageSandboxProps) {
  const [rawMessage, setRawMessage] = useState<string>('');

  const triageResult = useMemo(() => {
    const scrub = scrubPii(rawMessage);
    const normalized = scrub.scrubbedText.toLowerCase();

    const matches = playbooks
      .map((pb) => {
        const hitIndicators = pb.indicators.filter((ind) =>
          normalized.includes(ind.toLowerCase())
        );
        return { playbook: pb, hitIndicators };
      })
      .filter((entry) => entry.hitIndicators.length > 0)
      .sort((a, b) => b.hitIndicators.length - a.hitIndicators.length);

    return { scrub, matches };
  }, [rawMessage, playbooks]);

  return (
    <section>
      <h2>Client-Side Triage Sandbox (Zero PII Leaves Browser)</h2>
      <textarea
        rows={3}
        value={rawMessage}
        onChange={(e) => setRawMessage(e.target.value)}
        placeholder="Paste a suspicious SMS, email, or chat snippet (e.g. 'Pay a release fee for your frozen account at https://example.com or call +27 82 555 0199')..."
      />

      {rawMessage.trim() && (
        <div style={{ marginTop: '0.75rem', fontSize: '0.9rem' }}>
          <p style={{ margin: '0.25rem 0' }}>
            <strong>Scrubbed text:</strong>{' '}
            <code>{triageResult.scrub.scrubbedText}</code>
          </p>
          <p style={{ margin: '0.25rem 0' }}>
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
            <p style={{ margin: '0.5rem 0 0' }}>
              No indicator overlap against the current snapshot.
            </p>
          )}
        </div>
      )}
    </section>
  );
}