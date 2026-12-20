interface SnapshotStatusBarProps {
  snapshotId: string;
  generatedAtUtc: string;
  mode: string;
}

export function SnapshotStatusBar({
  snapshotId,
  generatedAtUtc,
  mode,
}: SnapshotStatusBarProps) {
  return (
    <header>
      <div>
        <strong>Amplify Scam Radar</strong> · Snapshot:{' '}
        <code>{snapshotId}</code>
      </div>
      <div>
        UTC: <code>{generatedAtUtc}</code> · Mode: <code>{mode}</code>
      </div>
    </header>
  );
}