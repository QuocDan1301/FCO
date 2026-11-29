import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Eye, Radio } from 'lucide-react';
import PenaltyPage from './PenaltyPage';
import type { PenaltyKeep, PenaltyShot } from './penalty';
import { PVP_LIVE_POLL_MS, PVP_POLL_MS, PVP_RULES, REASON_LABEL, roundLabel, secondsLeft, shooterOf, watchKicks, watchLabel, watchScore } from './pvp';
import type { PvpLiveRow, PvpOutcome, PvpShot, PvpWatch, PvpWatchRound } from './pvp';
import { clubLogoUrl } from './club-logo';

// XEM TRỰC TIẾP Penalty đối kháng (người dùng 2026-11-29: "Thêm cơ chế người chơi có thể xem trận đấu penalty đang diễn ra" — "Xem trực tiếp").
// Máy chủ (202611290002_fco_pvp_spectate.sql) chỉ trả các quả ĐÃ có kết quả; mỗi quả mới diễn lại trên sân Penalty (PenaltyPage chế độ
// spectator) đúng điểm sút / kiểu sút / hướng bay người thật. Vào giữa trận thì bắt đầu từ quả đang đá, không diễn lại các quả cũ.

const dot = (o: PvpOutcome | undefined) => o === 'goal' ? 'is-goal' : o ? 'is-fail' : '';
const missKind = (shot: PvpShot) => shot.kind === 'power' || shot.y > .6 ? 'bar' as const : 'post' as const;
const toShot = (r: PvpWatchRound): PenaltyShot => ({ goal: r.o === 'goal', over: false, streak: 0, best: 0, keeper: r.dive, saved: r.o === 'save', miss: r.o === 'miss' ? missKind(r.shot) : null, kind: r.shot.kind });
const noStart = async () => ({ streak: 0, best: 0 });
const noShoot = async (): Promise<PenaltyShot> => { throw new Error('Đang xem trực tiếp.'); };
const noKeep = async (): Promise<PenaltyKeep> => { throw new Error('Đang xem trực tiếp.'); };
const Logo = ({ club }: { club: string | null }) => clubLogoUrl(club) ? <img src={clubLogoUrl(club)!} alt="" width={22} height={22}/> : <i className="pvp-noclub"/>;

// Danh sách trận đang đá (sảnh đối kháng). Tự làm mới khi tab đang mở.
export function LiveMatches({ live, onWatch }: { live: () => Promise<PvpLiveRow[]>; onWatch: (id: number) => void }) {
  const [rows, setRows] = useState<PvpLiveRow[] | null>(null);
  const [error, setError] = useState('');
  useEffect(() => {
    let on = true;
    const load = () => { if (document.visibilityState !== 'visible') return; live().then(r => { if (on) { setRows(r); setError(''); } }).catch(e => { if (on) setError((e as Error).message); }); };
    load();
    const id = window.setInterval(load, PVP_LIVE_POLL_MS);
    return () => { on = false; clearInterval(id); };
  }, [live]);
  return <section className="pvp-live" aria-label="Trận đang diễn ra">
    <h2><Radio size={17}/>Đang diễn ra{rows?.length ? <span className="pvp-live-count">{rows.length}</span> : null}</h2>
    {error ? <p className="pvp-error" role="alert">{error}</p>
      : !rows ? <p className="pvp-note">Đang tải…</p>
      : rows.length === 0 ? <p className="pvp-note">Chưa có trận nào đang đá. Danh sách tự làm mới.</p>
      : <ul>{rows.map(r => <li key={r.id}>
          <div className="pvp-live-teams">
            <span className="is-p1"><Logo club={r.p1.club}/><b>{r.p1.name}</b></span>
            <strong>{r.score[0]} – {r.score[1]}</strong>
            <span className="is-p2"><b>{r.p2.name}</b><Logo club={r.p2.club}/></span>
          </div>
          <small>{roundLabel(Math.max(1, r.round))} · {r.mode === 'random' ? 'Xếp hạng' : 'Giao hữu'}</small>
          <button type="button" className="secondary-button" onClick={() => onWatch(r.id)}><Eye size={15}/>Xem</button>
        </li>)}</ul>}
  </section>;
}

export default function PenaltyWatch({ id, watch, reduced = false, onBack }: { id: number; watch: (id: number) => Promise<PvpWatch>; reduced?: boolean; onBack: () => void }) {
  const [match, setMatch] = useState<PvpWatch | null>(null);
  const latest = useRef<PvpWatch | null>(null);
  const [error, setError] = useState('');
  const [offset, setOffset] = useState(0);
  const [, tick] = useState(0);
  // Số quả đã diễn cho người xem (null: chưa nhận trạng thái đầu); quả đang diễn.
  const [shown, setShown] = useState<number | null>(null);
  const [anim, setAnim] = useState<PvpWatchRound | null>(null);
  const animRef = useRef<PvpWatchRound | null>(null); animRef.current = anim;

  useEffect(() => {
    let on = true;
    const load = () => {
      if (document.visibilityState !== 'visible' || latest.current?.status === 'done') return;
      watch(id).then(w => {
        if (!on) return;
        latest.current = w; setMatch(w); setOffset(w.now - Date.now()); setError('');
        setShown(s => s === null ? w.rounds.length : s);
      }).catch(e => { if (on) setError((e as Error).message); });
    };
    load();
    const t = window.setInterval(load, PVP_POLL_MS);
    return () => { on = false; clearInterval(t); };
  }, [id]);
  useEffect(() => { const t = window.setInterval(() => tick(x => x + 1), 500); return () => clearInterval(t); }, []);
  // Có quả mới có kết quả mà chưa diễn → diễn lần lượt.
  useEffect(() => { if (match && shown !== null && !anim && match.rounds.length > shown) setAnim(match.rounds[shown]); }, [match, shown, anim]);
  // Lưới an toàn: sân không diễn được (tab bị dừng khung hình…) thì sau 15 giây vẫn sang quả sau.
  useEffect(() => { if (!anim) return; const t = setTimeout(() => { setShown(anim.r); setAnim(null); }, 15000); return () => clearTimeout(t); }, [anim]);

  const back = <button type="button" className="pvp-back" onClick={onBack}><ArrowLeft size={16}/>Danh sách trận</button>;
  if (!match) return <section className="workspace pvp-page">
    <header className="pvp-head">{back}<h1><Eye aria-hidden="true"/>Xem trực tiếp</h1></header>
    <p className={error ? 'pvp-error' : 'pvp-note'} role={error ? 'alert' : undefined}>{error || 'Đang vào khán đài…'}</p>
  </section>;

  const names: [string, string] = [match.p1.name, match.p2.name];
  const vis = match.rounds.slice(0, anim ? anim.r - 1 : shown ?? match.rounds.length);
  const score = watchScore(vis);
  const done = match.status === 'done';
  const kick = anim ? anim.r : done ? Math.max(1, match.rounds.length) : Math.max(1, match.round);
  const shooter = anim ? anim.shooter : match.shooter ?? shooterOf(match.id, kick);
  const waitingKick = !done && !anim;
  const left = waitingKick ? secondsLeft(match.deadline, offset) : 0;
  const finished = done && !anim && (shown ?? 0) >= match.rounds.length;
  const k1 = watchKicks(vis, 1), k2 = watchKicks(vis, 2);
  const slots = (n: number) => Math.max(PVP_RULES.kicks, n + (finished ? 0 : 1));
  const role = (side: 1 | 2) => finished ? '' : side === shooter ? 'đang sút' : 'đang bắt';
  const head = <div className="pvp-stage-head">
    <div className="pvp-sb is-watch">
      <span className="pvp-sb-name is-me">{match.p1.name}<small>{role(1)}{waitingKick && match.picked[0] ? ' · đã chốt' : ''}</small></span>
      <b>{score[0]}</b>
      <div className="pvp-sb-mid">
        <span>{finished ? 'Kết thúc' : roundLabel(kick)}</span>
        {waitingKick && <strong className={left <= 3 ? 'is-hurry' : undefined}>{left}s</strong>}
        <div className="pvp-dots" aria-label="Diễn biến từng quả">
          <div>{Array.from({ length: slots(k1.length) }, (_, i) => <i key={i} className={dot(k1[i])}/>)}</div>
          <div>{Array.from({ length: slots(k2.length) }, (_, i) => <i key={i} className={dot(k2[i])}/>)}</div>
        </div>
      </div>
      <b>{score[1]}</b>
      <span className="pvp-sb-name is-opp">{match.p2.name}<small>{role(2)}{waitingKick && match.picked[1] ? ' · đã chốt' : ''}</small></span>
    </div>
    <div className="pvp-watch-bar">
      {back}
      <span className="pvp-live-tag"><Radio size={13}/>TRỰC TIẾP</span>
      <span className="pvp-watch-note">{match.stale ? 'Hai bên đang mất kết nối…' : anim ? `${names[anim.shooter - 1]} sút…` : waitingKick ? `${names[shooter - 1]} chuẩn bị sút · ${names[2 - shooter]} bắt${vis.length ? ` · Quả trước: ${watchLabel(vis[vis.length - 1], names)}` : ''}` : ''}</span>
      <small>{match.mode === 'random' ? 'Xếp hạng' : 'Giao hữu'}</small>
    </div>
  </div>;
  const winnerName = match.winner === 1 || match.winner === 2 ? names[match.winner - 1] : null;
  const loserName = match.winner === 1 || match.winner === 2 ? names[2 - match.winner] : null;
  const overlay = finished ? <div className="pvp-result is-me">
    <h2>{winnerName ? `${winnerName} THẮNG` : 'HOÀ'}</h2>
    <p>{match.p1.name} {match.score[0]} – {match.score[1]} {match.p2.name}</p>
    {match.reason === 'leave' || match.reason === 'away' ? <p>{loserName} {match.reason === 'leave' ? 'đã rời trận' : 'mất kết nối'}</p>
      : match.reason && REASON_LABEL[match.reason] ? <p>{REASON_LABEL[match.reason]}</p> : null}
    <div className="pvp-actions"><button type="button" className="primary-button" onClick={onBack}><Eye size={16}/>Xem trận khác</button></div>
  </div> : undefined;
  // Người xem luôn đứng sau lưng người sút: tag thủ môn = người bắt, tag cầu thủ = người sút.
  return <PenaltyPage online reduced={reduced} onStart={noStart} onShoot={noShoot} pvp={{
    role: 'shooter', kick, deadline: null, header: head, meName: names[shooter - 1], oppName: names[2 - shooter], overlay, spectator: true,
    auto: anim ? { key: `${match.id}:${anim.r}`, shot: anim.shot } : undefined,
    onShoot: async () => { const r = animRef.current; if (!r) throw new Error('Không có quả để diễn.'); return toShot(r); },
    onKeep: noKeep,
    onShown: () => { const r = animRef.current; if (r) { setShown(r.r); setAnim(null); } },
  }}/>;
}
