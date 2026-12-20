import { useMemo, useState } from 'react';
import snapshotData from './data/snapshots/latest.json';
import { SnapshotStatusBar } from './components/SnapshotStatusBar';
import { TriageSandbox } from './components/TriageSandbox';
import { RadarFilters } from './components/RadarFilters';
import { PlaybookCard } from './components/PlaybookCard';
import type { AdvisoryLang, Playbook } from './types/playbook';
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

      <TriageSandbox playbooks={playbooks} />

      <RadarFilters
        search={search}
        tierFilter={tierFilter}
        lang={lang}
        onSearchChange={setSearch}
        onTierChange={setTierFilter}
        onLangChange={setLang}
      />

      <section style={{ display: 'grid', gap: '1rem' }}>
        {filteredPlaybooks.map((pb) => (
          <PlaybookCard key={pb.playbook_id} playbook={pb} lang={lang} />
        ))}
      </section>
    </main>
  );
}

export default App;