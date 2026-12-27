import { REGIONAL_SCAM_TYPOLOGIES } from '../data/regionalScams';

export function RadarStatsStrip() {
  const totalTypologies = REGIONAL_SCAM_TYPOLOGIES.length;
  const criticalCount = REGIONAL_SCAM_TYPOLOGIES.filter(
    (item) => item.severity === 'critical'
  ).length;
  const aiVoiceVideoCount = REGIONAL_SCAM_TYPOLOGIES.filter(
    (item) => item.channel === 'Voice' || item.channel === 'Video'
  ).length;
  const corridorsCount = new Set(
    REGIONAL_SCAM_TYPOLOGIES.map((item) => item.corridor)
  ).size;

  const stats = [
    { label: 'Total Typologies', value: totalTypologies, note: '10 regional · 4 global AI' },
    { label: 'Critical Severity', value: criticalCount, note: 'Highest-risk vectors' },
    { label: 'Voice & Video', value: aiVoiceVideoCount, note: 'Includes deepfake lures' },
    { label: 'Corridors Covered', value: corridorsCount, note: 'SA/SADC, Americas & Global' },
  ];

  return (
    <section
      aria-label="Threat intelligence summary metrics"
      style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
        gap: '0.75rem',
        margin: '1rem 0 1.5rem',
      }}
    >
      {stats.map((stat) => (
        <div
          key={stat.label}
          style={{
            padding: '0.9rem 1rem',
            borderRadius: '10px',
            border: '1px solid rgba(148, 163, 184, 0.35)',
            display: 'flex',
            flexDirection: 'column',
            gap: '0.2rem',
          }}
        >
          <span style={{ fontSize: '0.8rem', opacity: 0.75 }}>{stat.label}</span>
          <strong style={{ fontSize: '1.65rem', lineHeight: 1.1 }}>{stat.value}</strong>
          <span style={{ fontSize: '0.75rem', opacity: 0.7 }}>{stat.note}</span>
        </div>
      ))}
    </section>
  );
}
