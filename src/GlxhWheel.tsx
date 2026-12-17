import { useEffect, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import { Gift, History, X } from 'lucide-react';
import { money } from './game';
import { asset } from './asset';
import { findPack } from './event';
import PackImage from './PackImage';
import { WHEEL_DAILY_CAP, WHEEL_MAX_SPIN, WHEEL_PRIZES, wheelLabel, wheelOdds, wheelSummary, wheelTurn } from './glxh-wheel';
import type { WheelHistRow, WheelSpinResult, WheelState } from './glxh-wheel';
import './glxh-wheel.css';

// Vòng quay quà GLXH (202612170002_fco_glxh_wheel.sql): mở từ sảnh GLXH. Máy chủ chọn ô + cộng quà ngay khi quay; game GIỮ kết quả tới khi
// vòng dừng (claim) rồi mới nhận bản lưu, giống G.O.A.T. Quay nhiều lượt: vòng dừng ở ô của lượt cuối, bảng bên phải liệt kê đủ quà.
export type WheelTurn = { result: WheelSpinResult; claim: () => void };
type Props = {
  state: WheelState | null; spin: (count: number) => Promise<WheelTurn | null>; onState: (state: WheelState) => void; onClose: () => void;
  // Lịch sử đã nhận (người dùng 2026-12-17, 202612170004_fco_glxh_wheel_history.sql).
  history?: () => Promise<WheelHistRow[]>;
};

const SPIN_MS = 5200;
// Ảnh ô BP (người dùng 2026-12-17: "Thêm ảnh các gói bp"): chồng xu BP của G.O.A.T (goat/bp-prize.webp) đã bỏ tam giác nền tối ở góc.
const BP_IMG = asset('/assets/glxh/bp-prize.webp');
// Màu theo ô (thứ tự WHEEL_PRIZES): ô BP tông xanh / vàng, ô gói thẻ tông tím / đỏ / cam.
const COLORS = ['#1d4f91', '#6a3fb5', '#2a6fb8', '#a32c5b', '#0f766e', '#c2410c', '#b8860b', '#7c2d12'];
const STEP = 360 / WHEEL_PRIZES.length;
const DISC = `conic-gradient(${COLORS.map((c, i) => `${c} ${i * STEP}deg ${(i + 1) * STEP}deg`).join(', ')})`;
const pct = (v: number) => `${new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 1 }).format(v * 100)}%`;
const segLabel = (i: number) => { const p = WHEEL_PRIZES[i]; return 'bp' in p ? `${money(p.bp / 1e9)}B` : (findPack(p.pack)?.name ?? p.pack).replace(/^Gói\s+/, ''); };

const histTime = (at: string) => new Date(at).toLocaleString('vi-VN', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
// Lịch sử đã nhận: 100 lần quay gần nhất, mới nhất trước; mỗi dòng gộp quà (gói cùng loại "x n", BP cộng dồn).
function WheelHistory({ rows, error }: { rows: WheelHistRow[] | null; error: string }) {
  return <section className="gw-hist" aria-label="Lịch sử đã nhận">
    <p className="gw-hist-note">100 lần quay gần nhất · quà đã cộng vào kho</p>
    <div className="gw-hist-list">
      {error ? <p className="gw-hist-empty is-error" role="alert">{error}</p>
        : !rows ? <p className="gw-hist-empty">Đang tải…</p>
        : !rows.length ? <p className="gw-hist-empty">Chưa có lượt quay nào.</p>
        : rows.map((row, i) => <article key={i} className="gw-hist-row">
          <div className="gw-hist-head"><time dateTime={row.at}>{histTime(row.at)}</time><b>Quay {row.count} lần</b></div>
          <div className="gw-hist-prizes">{wheelSummary(row.rewards).map(p => <span key={p.key} className={`gw-hist-prize is-${p.kind}`}>{p.text}</span>)}</div>
        </article>)}
    </div>
  </section>;
}

export default function GlxhWheel({ state, spin, onState, onClose, history }: Props) {
  const [angle, setAngle] = useState(0);
  const [fast, setFast] = useState(false);
  const [busy, setBusy] = useState(false);
  const [won, setWon] = useState<WheelSpinResult | null>(null);
  const [hist, setHist] = useState<{ open: boolean; rows: WheelHistRow[] | null; error: string }>({ open: false, rows: null, error: '' });
  // Mở lịch sử luôn tải mới (lần quay vừa xong có ngay); đang quay thì khoá nút để không lộ quà trước khi vòng dừng.
  const toggleHist = () => {
    if (hist.open) { setHist(h => ({ ...h, open: false })); return; }
    if (!history || busy) return;
    setHist({ open: true, rows: null, error: '' });
    history().then(rows => setHist(h => h.open ? { ...h, rows } : h)).catch(e => setHist(h => h.open ? { ...h, error: (e as Error).message } : h));
  };
  const pending = useRef<WheelTurn | null>(null);
  const timer = useRef(0);
  const onStateRef = useRef(onState); onStateRef.current = onState;
  // Nhận quà của lượt đang quay (vòng dừng / bấm bỏ qua / đóng bảng giữa chừng).
  const settle = () => {
    window.clearTimeout(timer.current);
    const turn = pending.current;
    if (!turn) return null;
    pending.current = null;
    turn.claim();
    onStateRef.current(turn.result.state);
    return turn.result;
  };
  useEffect(() => () => { settle(); }, []);
  const finish = () => { const result = settle(); if (result) setWon(result); setBusy(false); };
  const skip = () => { if (!pending.current) return; setFast(true); finish(); };
  const go = async (count: number) => {
    if (busy || !state || count < 1 || count > state.spins) return;
    setBusy(true); setWon(null);
    const turn = await spin(count);
    if (!turn) { setBusy(false); return; }
    pending.current = turn;
    const last = turn.result.cells[turn.result.cells.length - 1] ?? 0;
    const reduce = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    setFast(false);
    setAngle(a => wheelTurn(a, last, WHEEL_PRIZES.length, reduce ? 1 : 6, (Math.random() - .5) * .6));
    timer.current = window.setTimeout(finish, reduce ? 700 : SPIN_MS);
  };
  const spins = state?.spins ?? 0, cap = state?.cap ?? WHEEL_DAILY_CAP, all = Math.min(spins, WHEEL_MAX_SPIN);
  const odds = wheelOdds();
  return <div className="gw-backdrop" role="dialog" aria-modal="true" aria-labelledby="gw-title" onClick={e => { if (e.target === e.currentTarget && !busy) onClose(); }}>
    <div className="gw-panel">
      <header className="gw-head">
        <h2 id="gw-title"><Gift size={22}/>Vòng quay quà GLXH</h2>
        <div className="gw-head-actions">
          {history && <button type="button" className={`gw-hist-btn${hist.open ? ' is-on' : ''}`} onClick={toggleHist} disabled={busy} aria-pressed={hist.open}><History size={18}/>{hist.open ? 'Về vòng quay' : 'Lịch sử đã nhận'}</button>}
          <button type="button" className="gw-close" onClick={onClose} aria-label="Đóng"><X size={22}/></button>
        </div>
      </header>
      <p className="gw-rule">Mỗi trận GLXH <b>thắng</b> được <b>1 lượt quay</b>, mỗi ngày nhận tối đa <b>{cap} lượt</b>. Lượt chưa quay được giữ lại, cộng dồn qua các ngày.</p>
      {hist.open ? <WheelHistory rows={hist.rows} error={hist.error}/> : <div className="gw-body">
        <div className="gw-wheel-wrap">
          <i className="gw-pointer" aria-hidden="true"/>
          <div className={`gw-wheel${busy ? ' is-spinning' : ''}`} style={{ background: DISC, transform: `rotate(${angle}deg)`, transitionDuration: fast ? '0ms' : `${SPIN_MS}ms` }}
            onClick={skip} title={busy ? 'Bấm để xem kết quả ngay' : undefined} aria-hidden="true">
            {WHEEL_PRIZES.map((p, i) => { const pack = 'pack' in p ? findPack(p.pack) : null; return <div key={i} className="gw-seg" style={{ '--i': i, '--step': `${STEP}deg` } as CSSProperties}>
              <div className={`gw-seg-in${won && won.cells[won.cells.length - 1] === i ? ' is-hit' : ''}`}>
                {pack ? <PackImage pack={pack} className="gw-pack"/> : <img className="gw-bp" src={BP_IMG} alt="" draggable={false}/>}
                <span>{segLabel(i)}{'bp' in p && <small>BP</small>}</span>
              </div>
            </div>; })}
          </div>
          <button type="button" className="gw-hub" onClick={() => void go(1)} disabled={busy || spins < 1}>QUAY</button>
        </div>
        <aside className="gw-side">
          <div className="gw-count"><small>Lượt còn lại</small><b>{money(spins)}</b><small>Hôm nay đã nhận {state?.earnedToday ?? 0}/{cap} lượt</small></div>
          <div className="gw-actions">
            <button type="button" className="primary-button" onClick={() => void go(1)} disabled={busy || spins < 1}>Quay 1 lần</button>
            <button type="button" className="secondary-button" onClick={() => void go(10)} disabled={busy || spins < 10}>Quay 10 lần</button>
            {all > 10 && <button type="button" className="secondary-button" onClick={() => void go(all)} disabled={busy}>Quay {all} lần</button>}
          </div>
          {busy && pending.current && <button type="button" className="gw-skip" onClick={skip}>Bỏ qua hiệu ứng</button>}
          {!state && <p className="gw-note">Đang tải lượt quay…</p>}
          {state && spins < 1 && !won && <p className="gw-note">Chưa có lượt quay. Thắng 1 trận GLXH để nhận lượt.</p>}
          {won && <div className="gw-won" role="status">
            <h3>Bạn nhận được{won.rewards.length > 1 ? ` (${won.rewards.length} lượt)` : ''}</h3>
            <ul>{wheelSummary(won.rewards).map(r => <li key={r.key} className={`is-${r.kind}`}>{r.text}</li>)}</ul>
          </div>}
          <h3 className="gw-odds-title">Tỉ lệ mỗi lượt</h3>
          <ul className="gw-odds">{WHEEL_PRIZES.map((p, i) => <li key={i}><i style={{ background: COLORS[i] }}/><span>{wheelLabel(p)}</span><b>{pct(odds[i])}</b></li>)}</ul>
        </aside>
      </div>}
    </div>
  </div>;
}
