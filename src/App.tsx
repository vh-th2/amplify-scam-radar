import { useMemo, useState } from 'react';
import snapshotData from './data/snapshots/latest.json';
import { scrubPii } from './utils/piiScrubber';
import './App.css';

type AdvisoryLang = 'en' | 'zu' | 've';

interface Playbook {
  playbook_id: string;
  title_en: string;
  status: string;
  recovery_scam_flag: boolean;
  confidence: {
    score: number;
    tier: string;
    verification_state: string;
  };
  origin: {
    primary_language: string;
    source_name: string;
    region_code: string;
  };
  corridor_mapping: {
    regional_lag_days: number;
    target_regions: string[];
  };
  indicators: string[];
  translations: Record<AdvisoryLang, { summary: string; consumer_brief: string }>;
}

const playbooks = snapshotData.playbooks as Playbook[];

export function App() {
  const [lang, setLang] = useState<AdvisoryLang>('en');
  const [tierFilter, setTierFilter] = useState<string>('all');
  const [search, setSearch] = useState<string>('');
  const [rawMessage, setRawMessage] = useState<string>('');

  const filteredPlaybooks = useMemo(() => {
    return playbooks.filter((pb) => {
      const matchesTier = tierFilter === 'all' || pb.confidence.tier === tierFilter;
      const q = search.trim().toLowerCase();
      const matchesSearch =
        !q ||
        pb.title_en.toLowerCase().includes(q) ||
        pb.origin.source_name.toLowerCase().includes(q) ||
        pb.origin.primary_language.toLowerCase().includes(q) ||
        pb.indicators.some((ind) => ind.toLowerCase().includes(q));
      return matchesTier && matchesSearch;
    });
  }, [tierFilter, search]);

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
  }, [rawMessage]);

  return (
    <main style={{ maxWidth: 980, margin: '0 auto', padding: '1.5rem', textAlign: 'left' }}>
      {/* SnapshotStatusBar */}
      <header
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: '0.75rem',
          padding: '0.75rem 1rem',
          border: '1px solid #334155',
          borderRadius: 8,
          marginBottom: '1.5rem',
          fontSize: '0.9rem',
        }}
      >
        <div>
          <strong>Amplify Scam Radar</strong> · Snapshot:{' '}
          <code>{snapshotData.snapshot_id}</code>
        </div>
        <div>
          UTC: <code>{snapshotData.generated_at_utc}</code> · Mode:{' '}
          <code>{snapshotData.mode}</code>
        </div>
      </header>

      {/* TriageSandbox */}
      <section
        style={{
          padding: '1rem',
          border: '1px solid #334155',
          borderRadius: 8,
          marginBottom: '1.5rem',
        }}
      >
        <h2 style={{ marginTop: 0 }}>Client-Side Triage Sandbox (Zero PII Leaves Browser)</h2>
        <textarea
          rows={3}
          value={rawMessage}
          onChange={(e) => setRawMessage(e.target.value)}
          placeholder="Paste a suspicious SMS, email, or chat snippet (e.g. 'Pay a release fee for your frozen account at https://example.com or call +27 82 555 0199')..."
          style={{ width: '100%', padding: '0.75rem', borderRadius: 6, boxSizing: 'border-box' }}
        />

        {rawMessage.trim() && (
          <div style={{ marginTop: '0.75rem', fontSize: '0.9rem' }}>
            <p style={{ margin: '0.25rem 0' }}>
              <strong>Scrubbed text:</strong> <code>{triageResult.scrub.scrubbedText}</code>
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

      {/* RadarFilters */}
      <section
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          gap: '0.75rem',
          alignItems: 'center',
          marginBottom: '1rem',
        }}
      >
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search playbooks, sources, or indicators..."
          style={{ flex: '1 1 240px', padding: '0.5rem', borderRadius: 6 }}
        />
        <select
          value={tierFilter}
          onChange={(e) => setTierFilter(e.target.value)}
          style={{ padding: '0.5rem', borderRadius: 6 }}
        >
          <option value="all">All confidence tiers</option>
          <option value="high">High confidence</option>
          <option value="medium">Medium confidence</option>
        </select>
        <select
          value={lang}
          onChange={(e) => setLang(e.target.value as AdvisoryLang)}
          style={{ padding: '0.5rem', borderRadius: 6 }}
        >
          <option value="en">Advisory: English (en)</option>
          <option value="zu">Advisory: isiZulu (zu)</option>
          <option value="ve">Advisory: Tshivenda (ve)</option>
        </select>
      </section>

      {/* PlaybookCard List */}
      <section style={{ display: 'grid', gap: '1rem' }}>
        {filteredPlaybooks.map((pb) => {
          const localized = pb.translations[lang] ?? pb.translations.en;
          return (
            <article
              key={pb.playbook_id}
              style={{
                padding: '1rem',
                border: '1px solid #334155',
                borderRadius: 8,
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.5rem' }}>
                <h3 style={{ margin: 0 }}>{pb.title_en}</h3>
                <div className="badge-row">
                <span
                  className={`badge ${
                    pb.confidence.tier === 'high' ? 'badge-high' : 'badge-medium'
                  }`}
                >
                  {pb.confidence.tier.toUpperCase()} ({Math.round(pb.confidence.score * 100)}%)
                </span>
                {pb.recovery_scam_flag && (
                  <span className="badge badge-risk">RECOVERY SCAM</span>
                )}
              </div>
              </div>
              <p style={{ fontSize: '0.85rem', opacity: 0.85, margin: '0.35rem 0' }}>
                Origin: <strong>{pb.origin.primary_language}</strong> ({pb.origin.source_name}) ·
                Lag: ~{pb.corridor_mapping.regional_lag_days}d · Targets:{' '}
                {pb.corridor_mapping.target_regions.join(', ')}
                {pb.recovery_scam_flag ? ' · Recovery-scam risk' : ''}
              </p>
              <p style={{ margin: '0.5rem 0' }}>{localized.summary}</p>
              <p style={{ margin: '0.5rem 0 0' }}>
                <strong>Consumer brief:</strong> {localized.consumer_brief}
              </p>
            </article>
          );
        })}
      </section>
    </main>
  );
}

export default App;