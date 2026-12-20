import type { Playbook } from '../types/playbook';

interface RadarStatsStripProps {
  playbooks: Playbook[];
}

export function RadarStatsStrip({ playbooks }: RadarStatsStripProps) {
  const highConfidenceCount = playbooks.filter(
    (pb) => pb.confidence.tier === 'high'
  ).length;
  const recoveryRiskCount = playbooks.filter(
    (pb) => pb.recovery_scam_flag
  ).length;
  const avgLagDays =
    playbooks.length > 0
      ? Math.round(
          playbooks.reduce(
            (sum, pb) => sum + pb.corridor_mapping.regional_lag_days,
            0
          ) / playbooks.length
        )
      : 0;

  return (
    <section
      style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
        gap: '0.75rem',
        marginBottom: '1.5rem',
      }}
    >
      <div className="stat-card">
        <span className="stat-label">Active Playbooks</span>
        <strong className="stat-value">{playbooks.length}</strong>
      </div>
      <div className="stat-card">
        <span className="stat-label">High Confidence</span>
        <strong className="stat-value stat-signal">{highConfidenceCount}</strong>
      </div>
      <div className="stat-card">
        <span className="stat-label">Recovery-Scam Alerts</span>
        <strong className="stat-value stat-alert">{recoveryRiskCount}</strong>
      </div>
      <div className="stat-card">
        <span className="stat-label">Avg Corridor Lag</span>
        <strong className="stat-value">~{avgLagDays}d</strong>
      </div>
    </section>
  );
}