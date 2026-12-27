import snapshotData from './data/snapshots/latest.json';
import { SnapshotStatusBar } from './components/SnapshotStatusBar';
import { RadarStatsStrip } from './components/RadarStatsStrip';
import { TriageSandbox } from './components/TriageSandbox';
import { LinkRedirectSandbox } from './components/LinkRedirectSandbox';
import { RegionalScamsMatrix } from './components/RegionalScamsMatrix';
import type { Playbook } from './types/playbook';

import './App.css';

const playbooks = snapshotData.playbooks as Playbook[];

export function App() {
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
    </main>
  );
}

export default App;
