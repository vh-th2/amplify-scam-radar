import { useMemo, useState } from 'react';
import {
  REGIONAL_SCAM_TYPOLOGIES,
  type AttackChannel,
  type KillChainStage,
  type RegionalScamTypology,
} from '../data/regionalScams';

type CorridorFilter = 'All' | 'South Africa' | 'Americas' | 'Global';

interface RegionalScamsMatrixProps {
  onInspectUrl?: (url: string) => void;
}

const CORRIDOR_OPTIONS: CorridorFilter[] = ['All', 'South Africa', 'Americas', 'Global'];
const CHANNEL_OPTIONS: Array<'All' | AttackChannel> = ['All', 'SMS', 'WhatsApp', 'Voice', 'Video', 'Email', 'QR / PDF', 'Social'];
const STAGE_OPTIONS: Array<'All' | KillChainStage> = ['All', 'Lure', 'Impersonation', 'Takeover', 'Exfiltration', 'Mule Handoff'];

function matchesCorridor(item: RegionalScamTypology, filter: CorridorFilter): boolean {
  if (filter === 'All') return true;
  const corridor = item.corridor.toLowerCase();
  if (filter === 'South Africa') return corridor.includes('south africa') || corridor.includes('sadc');
  if (filter === 'Americas') return corridor.includes('america') || corridor.includes('north america');
  return corridor.includes('global') || corridor.includes('cross-border');
}

function refangForSandbox(defanged: string): string {
  return defanged.replace(/^hxxps?:\/\//i, (m) => m.toLowerCase().replace('hxxp', 'http')).replace(/\[\.\]/g, '.');
}

const SEVERITY_COLORS: Record<RegionalScamTypology['severity'], string> = {
  critical: '#dc2626',
  high: '#d97706',
  medium: '#2563eb',
};

export function RegionalScamsMatrix({ onInspectUrl }: RegionalScamsMatrixProps) {
  const [corridor, setCorridor] = useState<CorridorFilter>('All');
  const [channel, setChannel] = useState<'All' | AttackChannel>('All');
  const [stage, setStage] = useState<'All' | KillChainStage>('All');
  const [query, setQuery] = useState<string>('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return REGIONAL_SCAM_TYPOLOGIES.filter((item) => {
      if (!matchesCorridor(item, corridor)) return false;
      if (channel !== 'All' && item.channel !== channel) return false;
      if (stage !== 'All' && item.stage !== stage) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.summary.toLowerCase().includes(q) ||
        item.code.toLowerCase().includes(q) ||
        item.indicators.some((ind) => ind.toLowerCase().includes(q))
      );
    });
  }, [corridor, channel, stage, query]);

  const hasFilters = corridor !== 'All' || channel !== 'All' || stage !== 'All' || query.trim() !== '';

  return (
    <section aria-labelledby="regional-scams-heading" style={{ marginTop: '2rem' }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'baseline', gap: '0.75rem' }}>
        <div>
          <h2 id="regional-scams-heading" style={{ margin: 0 }}>
            Global &amp; Regional Scam Intelligence Matrix
          </h2>
          <p style={{ margin: '0.25rem 0 0', opacity: 0.8, fontSize: '0.95rem' }}>
            Filter curated typologies across South Africa / SADC, the Americas, and global AI-enabled vectors.
          </p>
        </div>
        <span style={{ fontSize: '0.9rem', fontWeight: 600 }}>
          Showing {filtered.length} of {REGIONAL_SCAM_TYPOLOGIES.length} typologies
        </span>
      </div>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
          gap: '0.75rem',
          marginTop: '1rem',
          padding: '0.9rem',
          borderRadius: '8px',
          border: '1px solid rgba(148, 163, 184, 0.35)',
        }}
      >
        <label style={{ display: 'flex', flexDirection: 'column', gap: '0.3rem', fontSize: '0.85rem' }}>
          <span>Corridor</span>
          <select value={corridor} onChange={(e) => setCorridor(e.target.value as CorridorFilter)}>
            {CORRIDOR_OPTIONS.map((opt) => (
              <option key={opt} value={opt}>{opt}</option>
            ))}
          </select>
        </label>
        <label style={{ display: 'flex', flexDirection: 'column', gap: '0.3rem', fontSize: '0.85rem' }}>
          <span>Attack Channel</span>
          <select value={channel} onChange={(e) => setChannel(e.target.value as 'All' | AttackChannel)}>
            {CHANNEL_OPTIONS.map((opt) => (
              <option key={opt} value={opt}>{opt}</option>
            ))}
          </select>
        </label>
        <label style={{ display: 'flex', flexDirection: 'column', gap: '0.3rem', fontSize: '0.85rem' }}>
          <span>Kill-Chain Stage</span>
          <select value={stage} onChange={(e) => setStage(e.target.value as 'All' | KillChainStage)}>
            {STAGE_OPTIONS.map((opt) => (
              <option key={opt} value={opt}>{opt}</option>
            ))}
          </select>
        </label>
        <label style={{ display: 'flex', flexDirection: 'column', gap: '0.3rem', fontSize: '0.85rem' }}>
          <span>Search</span>
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Deepfake, OTP, mule..."
          />
        </label>
      </div>

      {hasFilters && (
        <div style={{ marginTop: '0.6rem' }}>
          <button
            type="button"
            className="btn-ghost"
            onClick={() => { setCorridor('All'); setChannel('All'); setStage('All'); setQuery(''); }}
          >
            Reset filters
          </button>
        </div>
      )}

      {filtered.length === 0 ? (
        <p style={{ marginTop: '1.25rem', opacity: 0.8 }}>
          No typologies match the current filters. Try broadening the corridor, channel, or stage.
        </p>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '1rem', marginTop: '1rem' }}>
          {filtered.map((item) => (
            <article
              key={item.id}
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: '0.6rem',
                padding: '1rem',
                borderRadius: '10px',
                border: '1px solid rgba(148, 163, 184, 0.35)',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem' }}>
                <code style={{ fontSize: '0.8rem', opacity: 0.8 }}>{item.code}</code>
                <span
                  style={{
                    fontSize: '0.75rem',
                    fontWeight: 700,
                    textTransform: 'uppercase',
                    color: '#fff',
                    backgroundColor: SEVERITY_COLORS[item.severity],
                    padding: '0.15rem 0.5rem',
                    borderRadius: '999px',
                  }}
                >
                  {item.severity} · {item.riskScore}
                </span>
              </div>
              <h3 style={{ margin: 0, fontSize: '1.05rem' }}>{item.title}</h3>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem', fontSize: '0.78rem', opacity: 0.9 }}>
                <span>{item.corridor}</span><span>•</span><span>{item.channel}</span><span>•</span><span>{item.stage}</span>
              </div>
              <p style={{ margin: 0, fontSize: '0.9rem', lineHeight: 1.45 }}>{item.summary}</p>
              <div style={{ fontSize: '0.82rem' }}><strong>Indicators:</strong> {item.indicators.join(' · ')}</div>
              <div style={{ fontSize: '0.82rem', wordBreak: 'break-all' }}><strong>Defanged example:</strong> <code>{item.defangedExample}</code></div>
              <div style={{ fontSize: '0.82rem', opacity: 0.9 }}><strong>Defense:</strong> {item.defenseAction}</div>
              {onInspectUrl && (
                <div style={{ marginTop: 'auto', paddingTop: '0.4rem' }}>
                  <button type="button" className="btn-secondary" onClick={() => onInspectUrl(refangForSandbox(item.defangedExample))}>
                    Send to Redirect Sandbox
                  </button>
                </div>
              )}
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
