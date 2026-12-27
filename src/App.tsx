import { useMemo, useState } from 'react';
import snapshotData from './data/snapshots/latest.json';
import { SnapshotStatusBar } from './components/SnapshotStatusBar';
import { TriageSandbox } from './components/TriageSandbox';
import { RadarFilters } from './components/RadarFilters';
import { PlaybookCard } from './components/PlaybookCard';
import type { AdvisoryLang, Playbook } from './types/playbook';
import { RadarStatsStrip } from './components/RadarStatsStrip';
import { LinkRedirectSandbox } from './components/LinkRedirectSandbox';
import { RegionalScamsMatrix } from './components/RegionalScamsMatrix';

import './App.css';

const playbooks = snapshotData.playbooks as Playbook[];

export function App() {
  const [lang, setLang] = useState<AdvisoryLang>('en');
  const [tierFilter, setTierFilter] = useState<string>('all');
  const [search, setSearch] = useState<string>('');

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

  return (
    <main>
      <SnapshotStatusBar
        snapshotId={snapshotData.snapshot_id}
        generatedAtUtc={snapshotData.generated_at_utc}
        mode={snapshotData.mode}
      />

      <RadarStatsStrip playbooks={playbooks} />

      <TriageSandbox playbooks={playbooks} />

      <LinkRedirectSandbox />

      <RegionalScamsMatrix />

      <RadarFilters
        search={search}
        tierFilter={tierFilter}
        lang={lang}
        onSearchChange={setSearch}
        onTierChange={setTierFilter}
        onLangChange={setLang}
      />

      <section style={{ display: 'grid', gap: '1rem' }}>
        {filteredPlaybooks.length > 0 ? (
          filteredPlaybooks.map((pb) => (
            <PlaybookCard key={pb.playbook_id} playbook={pb} lang={lang} />
          ))
        ) : (
          <div
            style={{
              background: 'var(--bg-surface)',
              border: '1px dashed var(--border-subtle)',
              borderRadius: 10,
              padding: '1.5rem',
              textAlign: 'center',
              color: 'var(--text-secondary)',
            }}
          >
            <p style={{ margin: '0 0 0.75rem' }}>
              No playbooks match <code>{search || tierFilter}</code>.
            </p>
            <button
              type="button"
              onClick={() => {
                setSearch('');
                setTierFilter('all');
              }}
              style={{
                background: 'var(--accent-signal-soft)',
                color: 'var(--accent-signal)',
                border: '1px solid var(--accent-signal-border)',
                borderRadius: 8,
                padding: '0.45rem 0.9rem',
                fontFamily: 'inherit',
                fontSize: '0.875rem',
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              Clear filters
            </button>
          </div>
        )}
      </section>
    </main>
  );
}

export default App;
