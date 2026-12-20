import type { AdvisoryLang, Playbook } from '../types/playbook';

interface PlaybookCardProps {
  playbook: Playbook;
  lang: AdvisoryLang;
}

export function PlaybookCard({ playbook: pb, lang }: PlaybookCardProps) {
  const localized = pb.translations[lang] ?? pb.translations.en;

  return (
    <article>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.5rem' }}>
        <h3>{pb.title_en}</h3>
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
      <p style={{ fontSize: '0.85rem', margin: '0.35rem 0' }}>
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
}
