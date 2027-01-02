import { useEffect, useState } from 'react';
import { money } from './game';
import { clubLogoUrl } from './club-logo';
import { ImperialCrown } from './imperial';
import { marketNow } from './market';
import { nameEffectClass } from './name-effects';
import { RANK_TOP, RANK_VISIBLE, roundLeft } from './rank-round';
import type { DuelBoardState } from './stat-duel-run';

export const fmt = (n: number) => n.toLocaleString('vi-VN');
export const fmtSeconds = (ms: number) => `${(ms / 1000).toLocaleString('vi-VN', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} giây`;
const endDay = (ms: number) => new Intl.DateTimeFormat('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', weekday: 'long', hour: '2-digit', minute: '2-digit', hour12: false }).formatToParts(ms)
  .reduce((o, p) => ({ ...o, [p.type]: p.value }), {} as Record<string, string>);
/** '23:59 Chủ nhật' */
export const endText = (ms: number) => { const p = endDay(ms); return `${p.hour}:${p.minute} ${p.weekday}`; };

/** Đếm ngược tới giờ chốt đợt (đồng hồ máy chủ); hết giờ thì gọi onEnd một lần. */
export function DuelCountdown({ endsAt, onEnd }: { endsAt: number; onEnd: () => void }) {
  const [now, setNow] = useState(() => marketNow());
  useEffect(() => { const id = window.setInterval(() => setNow(marketNow()), 1000); return () => window.clearInterval(id); }, []);
  const left = roundLeft(endsAt, now);
  useEffect(() => { if (!left.done) return; const id = window.setTimeout(onEnd, 2500); return () => window.clearTimeout(id); }, [left.done, onEnd]);
  return <>{left.done ? 'Đang chốt đợt…' : `Còn ${left.text}`}</>;
}

// BXH Đấu trí chỉ số: chốt cùng lúc với GLXH (mỗi tuần 2 đợt), quà Top 1–5 ghi ngay trên từng dòng.
export default function DuelBoard({ state }: { state: DuelBoardState }) {
  const [last, setLast] = useState(false);
  const prizes = state.round.prizes, winners = state.round.last.duel ?? [];
  const rows = state.top.slice(0, RANK_TOP);
  const blank = Math.max(0, RANK_VISIBLE - (last ? winners.length : rows.length));
  return <section className="duel-rank" aria-label="Bảng xếp hạng Đấu trí chỉ số">
    <div className="duel-tabs" role="tablist">
      <button type="button" role="tab" aria-selected={!last} onClick={() => setLast(false)}>Đợt này</button>
      <button type="button" role="tab" aria-selected={last} onClick={() => setLast(true)}>Đợt trước</button>
    </div>
    <ol tabIndex={0} aria-label={last ? 'Người nhận quà đợt trước' : 'Top 30 đợt này'}>
      {last ? winners.map(w => <li key={w.rank} className={w.mine ? 'is-mine' : ''}>
        <span>{w.rank}</span><b>{w.name}</b><strong>{fmt(w.score)}</strong><small/><em>{money(w.fc)} FC</em></li>)
        : rows.map((r, i) => <li key={i} className={r.mine ? 'is-mine' : ''}>
          <span>{i + 1}</span>
          <b>{clubLogoUrl(r.club) && <img src={clubLogoUrl(r.club)!} alt=""/>}<i className={nameEffectClass(r.effect as never).trim() || undefined}>{r.name}</i><ImperialCrown name={r.name}/></b>
          <strong>{fmt(r.score)}</strong><small>{fmtSeconds(r.ms)}</small><em>{prizes[i] ? `${money(prizes[i])} FC` : ''}</em></li>)}
      {Array.from({ length: blank }, (_, k) => { const i = (last ? winners.length : rows.length) + k; return <li key={`trong-${i}`} className="is-empty">
        <span>{i + 1}</span><b>Chưa có</b><strong/><small/><em>{!last && prizes[i] ? `${money(prizes[i])} FC` : ''}</em></li>; })}
    </ol>
    <p>{state.me ? <>Hạng của bạn: <b>{state.me.rank}</b>, {fmt(state.me.score)} điểm trong {fmtSeconds(state.me.ms)}.</> : 'Bạn chưa có điểm trong đợt này.'}</p>
  </section>;
}
