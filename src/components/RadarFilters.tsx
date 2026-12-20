import type { AdvisoryLang } from '../types/playbook';

interface RadarFiltersProps {
  search: string;
  tierFilter: string;
  lang: AdvisoryLang;
  onSearchChange: (value: string) => void;
  onTierChange: (value: string) => void;
  onLangChange: (value: AdvisoryLang) => void;
}

export function RadarFilters({
  search,
  tierFilter,
  lang,
  onSearchChange,
  onTierChange,
  onLangChange,
}: RadarFiltersProps) {
  return (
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
        onChange={(e) => onSearchChange(e.target.value)}
        placeholder="Search playbooks, sources, or indicators..."
        style={{ flex: '1 1 240px' }}
      />
      <select value={tierFilter} onChange={(e) => onTierChange(e.target.value)}>
        <option value="all">All confidence tiers</option>
        <option value="high">High confidence</option>
        <option value="medium">Medium confidence</option>
      </select>
      <select
        value={lang}
        onChange={(e) => onLangChange(e.target.value as AdvisoryLang)}
      >
        <option value="en">Advisory: English (en)</option>
        <option value="zu">Advisory: isiZulu (zu)</option>
        <option value="ve">Advisory: Tshivenda (ve)</option>
      </select>
    </section>
  );
}