import { useState } from 'react';
import StpMissions from './StpMissions';
import { packs } from './game';
import type { GrindState } from './grind-missions';
import { STP_MISSIONS } from './stp-missions';

/** DEV-only layout fixture; rewards and mission state live only in memory. */
export default function MissionsPreview() {
  const [grind, setGrind] = useState<GrindState>({ day: 'preview', week: 'preview', missions: Array.from({ length: 20 }, (_, i) => ({ id: `preview-${i}`, period: i < 10 ? 'day' : 'week', kind: 'preview', title: i % 2 ? 'Thi đấu và hoàn thành các trận GLXH' : 'Nâng cấp cầu thủ thành công', hint: 'Hoàn thành nhiệm vụ để nhận gói cầu thủ vào Kho vật phẩm.', goal: 10, progress: i % 3 === 0 ? 10 : 3, claimed: i === 2, rewards: [{ pack: packs[0].id, count: 1 }] })) });
  const [state, setState] = useState({ day: 'preview', missions: STP_MISSIONS.map((m, i) => ({ id: m.id, reward: m.reward, done: i % 2 === 0, claimed: false })) });
  return <div className="app reduced-motion" style={{ height: '100dvh', minHeight: 0, paddingTop: 24 }}><main className="main-content view-missions"><section className="workspace missions-page"><StpMissions state={state} grind={grind} stp={30} error="" onClose={() => {}} onClaim={async id => { setState(current => ({ ...current, missions: current.missions.map(m => m.id === id ? { ...m, claimed: true } : m) })); return true; }} onClaimGrind={async id => { setGrind(current => ({ ...current, missions: current.missions.map(m => m.id === id ? { ...m, claimed: true } : m) })); return true; }}/></section></main></div>;
}
