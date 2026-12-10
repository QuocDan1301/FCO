import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react';
import { History, LogOut, X } from 'lucide-react';
import { GOAT_ART_SIZE, GOAT_BOARD, GOAT_PACK_RATIO, goatArtCenter, goatCardH, goatCell, goatCellCenter, hexPoints, toPath } from './goat-board';
import { money } from './game';
import { asset } from './asset';
import { findPack } from './event';
import PackImage from './PackImage';
import { GOAT_ONCE, GOAT_PRICES, goatHistPrizes, goatNextPrice, goatSpinPath, goatStepDelay } from './goat-play';
import type { GoatConfig, GoatHistRow, GoatPrize, GoatSpinManyResult, GoatSpinResult } from './wallet-state';
import './goat.css';

// Sự kiện G.O.A.T (người dùng 2026-12-09: "Tạo sự kiện mới chạy song song với đường chuyền siêu sao, tên là G.O.A.T, đầu tiên đưa nền này vào trước").
// ĐANG DỰNG: mới có nền (bg-1.webp — C. Ronaldo trái, Messi phải, sân vận động vàng; dựng bằng scripts/make-goat-bg.py, đã xoá dấu sao góc dưới phải).
// Cùng cách dựng với Đường chuyền siêu sao (DcssPage): mỗi tầng là .goat-canvas giữ đúng hệ toạ độ ảnh nền 1920 × 1080 căn giữa, phần dư hai bên phủ
// bằng chính nền đó làm mờ; --u = 1 px ảnh nền = min(rộng / 1920, cao / 1080) nên màn đầu thấy trọn ảnh. Chi tiết sau này đặt bằng goatPx(x, y).
// Chỉ hiện ở bản chạy thử (EVENT_GOAT_PREVIEW) cho tới khi bật EVENT_GOAT_ENABLED; chạy song song, không thay Đường chuyền siêu sao.
export const GOAT_LAYERS = [
  { id: 'hero', file: 'bg-1.webp', h: 1080 },
] as const;
const A = (file: string) => `${import.meta.env.BASE_URL}assets/goat/${file}`;
// Toạ độ px trên nền 1920 × 1080 → vị trí trong .goat-canvas.
export const goatPx = (x: number, y: number): CSSProperties => ({ left: `calc(var(--u) * ${x})`, top: `calc(var(--u) * ${y})` });

// Bảng lục giác giữa nền (2026-12-09): lục giác lớn + lục giác nhỏ đồng tâm, vành giữa 10 ô (goat-board.ts; 8 → 12 → gộp 2 ô trên + 2 ô dưới thành 1 theo người dùng). Ô để trống, chờ người dùng cho nội dung.
// SVG phủ khung vuông quanh tâm, toạ độ = px ảnh nền nên co giãn cùng nền theo --u.
const PAD = 32, B = GOAT_BOARD, BOX = { x: B.cx - B.outer - PAD, y: B.cy - B.outer - PAD, w: (B.outer + PAD) * 2, h: (B.outer + PAD) * 2 };
const pts = (p: [number, number][]) => p.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
// won: các ô vừa trúng ở lượt bấm gần nhất (quay 10 lần: theo thứ tự, có thể trùng → nhãn ×n).
type Look = { lit: number | null; won: number[] };
// Quà BP trong ô theo mẫu người dùng gửi 2026-12-09 ("đổi qua kiểu như này"): ảnh chồng xu BP (goat/bp-prize.webp — ảnh mẫu đã xoá chữ "90M" in sẵn),
// số BP viết tắt ghi lên tam giác tối góc dưới phải; số dài thì chữ nhỏ lại cho nằm gọn trong tam giác.
const PRIZE_SIZE = GOAT_ART_SIZE;
// Ô có gói: hiện thẳng ảnh gói như trang Tạo gói / Shop (PackImage: ảnh gói + huy hiệu cấp), cao goatCardH(i) px nền.
const prizeText = (p: NonNullable<GoatPrize>) => 'bp' in p ? `${money(p.bp)} BP` : `${findPack(p.pack)?.name ?? p.pack}${p.count > 1 ? ` x${p.count}` : ''}`;
function GoatPrizeArt({ x, y, prize, cardH }: { x: number; y: number; prize: NonNullable<GoatPrize>; cardH: number }) {
  if ('pack' in prize) {
    const pack = findPack(prize.pack), h = cardH, w = h * GOAT_PACK_RATIO;
    return pack ? <foreignObject className="goat-prize is-card" x={x - w / 2} y={y - h / 2} width={w} height={h} aria-hidden="true">
      <PackImage pack={pack} className="goat-pack-img"/>
    </foreignObject> : null;
  }
  const bp = prize.bp, S = PRIZE_SIZE, label = money(bp), size = S * (label.length <= 3 ? 0.16 : label.length === 4 ? 0.14 : 0.12);
  return <g className="goat-prize" aria-hidden="true">
    <image href={A('bp-prize.webp')} x={x - S / 2} y={y - S / 2} width={S} height={S}/>
    <text x={x + S * 0.457} y={y + S * 0.41} textAnchor="end" dominantBaseline="central" style={{ fontSize: size }}>{label}</text>
  </g>;
}
// Ô có quà hiện ảnh quà; ô chưa có quà hiện số ô. Từ 2026-12-10 quay KHÔNG loại ô ("Từ giờ quay các ô không loại bỏ nữa"); riêng ô chỉ trúng
// 1 lần (C.Ronaldo / L.Messi) đã nhận thì mờ + ✓ (is-claimed) và không quay ra nữa. Ô vừa trúng (is-won) sáng vàng tới lượt quay sau.
// Logo sự kiện trên đỉnh lục giác (người dùng 2026-12-10: "Thêm logo sự kiện G.O.A.T lên phía trên khung lục giác"). Chưa có file logo nên vẽ SVG
// tông vàng kim như nền: vương miện, chữ G.O.A.T, dòng GREATEST OF ALL TIME. Có ảnh logo thật thì thay phần SVG bằng <img>.
function GoatLogo() {
  return <svg className="goat-logo-svg" viewBox="40 -2 560 162" role="img" aria-label="G.O.A.T · Greatest Of All Time">
    <defs>
      <linearGradient id="goat-logo-gold" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#fffbe8"/><stop offset=".38" stopColor="#f6d77e"/><stop offset=".62" stopColor="#c8912e"/><stop offset="1" stopColor="#f3d27a"/>
      </linearGradient>
      <linearGradient id="goat-logo-band" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#3b2707"/><stop offset="1" stopColor="#120b02"/></linearGradient>
      <filter id="goat-logo-glow" x="-20%" y="-40%" width="140%" height="180%">
        <feGaussianBlur in="SourceAlpha" stdDeviation="9" result="b"/><feFlood floodColor="#ffc63a" floodOpacity=".85"/><feComposite in2="b" operator="in" result="g"/>
        <feMerge><feMergeNode in="g"/><feMergeNode in="SourceGraphic"/></feMerge>
      </filter>
    </defs>
    <g filter="url(#goat-logo-glow)" fill="url(#goat-logo-gold)" stroke="#2a1a04" strokeLinejoin="round">
      <path d="M296 26 L301 2 L312 15 L320 -1 L328 15 L339 2 L344 26 Z" strokeWidth="3.5"/>
      <text x="320" y="125" textAnchor="middle" className="goat-logo-word" strokeWidth="7" paintOrder="stroke">G.O.A.T</text>
    </g>
    {/* Dải băng tối viền vàng cho dòng phụ, ngay dưới chữ (cả logo nằm trên đỉnh lục giác, không đè). */}
    <path d="M168 134 H472 L486 147 L472 160 H168 L154 147 Z" fill="url(#goat-logo-band)" stroke="#f4d27a" strokeWidth="2.5"/>
    <text x="320" y="153.5" textAnchor="middle" className="goat-logo-sub" fill="#ffe7a3">GREATEST OF ALL TIME</text>
  </svg>;
}

// Lịch sử nhận quà (người dùng 2026-12-10, máy chủ 202612100016_fco_goat_history.sql): 100 lần quay gần nhất, mới nhất trước.
// Mỗi dòng: giờ, số lượt + FC đã trả, quà gộp lại (gói cùng loại "x n", BP cộng dồn); quay 1 lượt ghi thêm số ô.
const histTime = (at: string) => new Date(at).toLocaleString('vi-VN', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
function GoatHistory({ load, onClose }: { load?: () => Promise<GoatHistRow[]>; onClose: () => void }) {
  const [rows, setRows] = useState<GoatHistRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    if (!load) { setError('Cần đăng nhập để xem lịch sử.'); return; }
    load().then(r => live && setRows(r)).catch(e => live && setError((e as Error).message));
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', esc);
    return () => { live = false; window.removeEventListener('keydown', esc); };
  }, [load, onClose]);
  return <div className="goat-hist-backdrop" onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
    <section className="goat-hist" role="dialog" aria-modal="true" aria-label="Lịch sử nhận quà G.O.A.T">
      <header><h2>Lịch sử nhận quà</h2><button type="button" className="goat-hist-close" onClick={onClose} aria-label="Đóng"><X aria-hidden="true"/></button></header>
      <p className="goat-hist-note">100 lần quay gần nhất · quà đã cộng vào kho</p>
      <div className="goat-hist-list">
        {error ? <p className="goat-hist-empty is-error" role="alert">{error}</p>
          : !rows ? <p className="goat-hist-empty">Đang tải…</p>
          : !rows.length ? <p className="goat-hist-empty">Chưa có lượt quay nào.</p>
          : rows.map((row, i) => {
            const prizes = goatHistPrizes(row.rewards);
            return <article key={i} className="goat-hist-row">
              <div className="goat-hist-head">
                <time dateTime={row.at}>{histTime(row.at)}</time>
                <b>{row.count > 1 ? `Quay ${row.count} lần` : `Quay 1 lần · ô ${(row.cells[0] ?? 0) + 1}`}</b>
                <span>−{vn(row.paid)} FC</span>
              </div>
              <div className="goat-hist-prizes">{prizes.length ? prizes.map(p => <span key={p.key} className={`goat-hist-prize is-${p.kind}`}>{p.text}</span>) : <span className="goat-hist-prize">Không có quà</span>}</div>
            </article>;
          })}
      </div>
    </section>
  </div>;
}

function GoatBoard({ lit, won, prizes, claimed }: Look & { prizes: readonly GoatPrize[]; claimed: readonly number[] }) {
  const slotClass = (i: number) => `goat-slot${claimed.includes(i) ? ' is-claimed' : ''}${lit === i ? ' is-lit' : ''}${won.includes(i) ? ' is-won' : ''}`;
  const times = (i: number) => won.filter(c => c === i).length;
  return <svg className="goat-board" viewBox={`${BOX.x} ${BOX.y} ${BOX.w} ${BOX.h}`} style={{ left: `calc(var(--u) * ${BOX.x})`, top: `calc(var(--u) * ${BOX.y})`, width: `calc(var(--u) * ${BOX.w})`, height: `calc(var(--u) * ${BOX.h})` }} role="group" aria-label={`Bảng G.O.A.T ${B.cells} ô`}>
    <defs>
      <linearGradient id="goat-gold" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#fff6d6"/><stop offset=".45" stopColor="#f1cf74"/><stop offset="1" stopColor="#9c6a1c"/></linearGradient>
      <radialGradient id="goat-cell" cx="50%" cy="50%" r="60%"><stop offset="0" stopColor="#3a2a0e" stopOpacity=".55"/><stop offset="1" stopColor="#120c04" stopOpacity=".82"/></radialGradient>
      <radialGradient id="goat-core" cx="50%" cy="45%" r="60%"><stop offset="0" stopColor="#4a3510" stopOpacity=".7"/><stop offset="1" stopColor="#0b0703" stopOpacity=".92"/></radialGradient>
      <filter id="goat-glow" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="8" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
    </defs>
    <polygon className="goat-hex-halo" points={pts(hexPoints(B.outer + 13, B.cx, B.cy))}/>
    {/* Lớp 1: nền ô. Lớp 2 (vẽ sau mọi ô): ảnh quà / số ô — để ô vẽ sau không che phần ảnh / chữ của ô trước. */}
    {Array.from({ length: B.cells }, (_, i) => <g key={i} className={slotClass(i)}>
      <path className="goat-cell" d={toPath(goatCell(i))} data-cell={i} tabIndex={0} aria-label={`Ô ${i + 1}${prizes[i] ? ` · ${prizeText(prizes[i]!)}` : ''}${claimed.includes(i) ? ' · đã nhận, không quay ra nữa' : won.includes(i) ? ` · vừa trúng${won.length > 1 ? ` ${times(i)} lần` : ''}` : ''}`}/>
    </g>)}
    {Array.from({ length: B.cells }, (_, i) => {
      const [x, y] = goatCellCenter(i), [ax, ay] = goatArtCenter(i);
      return <g key={i} className={`${slotClass(i)} goat-over`}>
        {prizes[i] && <GoatPrizeArt x={ax} y={ay} prize={prizes[i]!} cardH={goatCardH(i)}/>}
        {(claimed.includes(i) || !prizes[i]) && <text className="goat-cell-mark" x={x} y={y} textAnchor="middle" dominantBaseline="central" aria-hidden="true">{claimed.includes(i) ? '✓' : i + 1}</text>}
        {won.length > 1 && times(i) > 0 && <g className={`goat-times${times(i) >= 10 ? ' is-wide' : ''}`} aria-hidden="true">
          <circle cx={ax + GOAT_TIMES_DX} cy={ay - GOAT_TIMES_DY} r={times(i) >= 10 ? 28 : 22}/>
          <text x={ax + GOAT_TIMES_DX} y={ay - GOAT_TIMES_DY} textAnchor="middle" dominantBaseline="central">×{times(i)}</text>
        </g>}
      </g>;
    })}
    <polygon className="goat-hex-core" points={pts(hexPoints(B.inner, B.cx, B.cy))}/>
    <polygon className="goat-hex is-outer" points={pts(hexPoints(B.outer, B.cx, B.cy))}/>
    <polygon className="goat-hex is-inner" points={pts(hexPoints(B.inner, B.cx, B.cy))}/>
  </svg>;
}

// Lượt quay: máy chủ chọn ô theo tỉ lệ (202612100004 … 0006), ở đây chỉ chạy đèn qua các ô còn quay được rồi dừng đúng ô đó.
// Quay 10 lần (202612100007): MANY lượt, đèn chạy nhanh MANY_STEP ms / ô, dừng MANY_HOLD ms ở mỗi ô trúng.
const MANY = 10, MANY_STEP = 45, MANY_HOLD = 260;
// Quay 100 lần (người dùng 2026-12-10, 202612100012_fco_goat_spin_100.sql): chạy đèn từng lượt như quay 10 sẽ mất ~1 phút → chỉ quét nhanh
// HUNDRED_LAPS vòng qua các ô còn quay được rồi hiện cùng lúc mọi ô trúng kèm nhãn ×n.
const HUNDRED = 100, HUNDRED_LAPS = 3;
// Nhãn ×n (ô trúng nhiều lần trong 10 lượt): góc trên phải ảnh quà.
const GOAT_TIMES_DX = 40, GOAT_TIMES_DY = 44;
const reduceMotion = () => typeof window !== 'undefined' && (!!document.querySelector('.reduced-motion') || !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
const vn = (n: number) => n.toLocaleString('vi-VN');
// Lượt quay từ App: result = kết quả máy chủ; claim() = ghi quà + FC vào save — gọi khi đèn dừng (người dùng: "chưa quay xong nhưng bp đã cộng").
export type GoatSpinTurn = { result: GoatSpinResult | GoatSpinManyResult; claim: () => void };
type Props = { preview: boolean; name: string; fc: number; bp: number; loadConfig: () => Promise<GoatConfig>; loadHistory?: () => Promise<GoatHistRow[]>; onSpin: (count?: number) => Promise<GoatSpinTurn | null>; onExit: () => void };
export default function GoatPage({ preview, name, fc: fcSaved, bp, loadConfig, loadHistory, onSpin, onExit }: Props) {
  const [histOpen, setHistOpen] = useState(false);
  const closeHist = useCallback(() => setHistOpen(false), []);
  // FC đã trả cho lượt đang chạy đèn: trừ ngay trên bảng, save chỉ đổi khi claim() lúc đèn dừng.
  const [held, setHeld] = useState(0);
  const fc = fcSaved - held;
  const pending = useRef<(() => void) | null>(null);
  const claimNow = () => { const c = pending.current; pending.current = null; c?.(); setHeld(0); };
  const [cfg, setCfg] = useState<GoatConfig | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const [look, setLook] = useState<Look>({ lit: null, won: [] });
  const [busy, setBusy] = useState(false);
  const timers = useRef<number[]>([]);
  useEffect(() => {
    let live = true;
    loadConfig().then(c => { if (!live) return; setCfg(c); setLook({ lit: null, won: [] }); }).catch(e => live && setFailed((e as Error).message));
    // Rời trang khi đèn còn chạy: vẫn nhận quà ngay (máy chủ đã cộng rồi).
    return () => { live = false; timers.current.forEach(clearTimeout); const c = pending.current; pending.current = null; c?.(); };
  }, [loadConfig]);
  const later = (ms: number, fn: () => void) => { timers.current.push(window.setTimeout(fn, ms)); };
  const prices = cfg?.rules.prices?.length ? cfg.rules.prices : [...GOAT_PRICES];
  const cells = cfg?.rules.cells ?? B.cells;
  // Quà trong ô lấy từ MÁY CHỦ (fco_goat_rules().prizes). Trước đây thiếu thì vẽ bảng quà dựng sẵn GOAT_PRIZES → máy chủ chưa chạy
  // 202612090007 / 202612090008 vẫn thấy quà nhưng quay trúng không được cộng (người dùng 2026-12-10: "sao tôi quay trúng lại chưa cộng").
  // Giờ máy chủ chưa có quà thì ô để trống + báo thiếu migration.
  const noPrizes = !!cfg && !cfg.rules.prizes?.length;
  const prizes: readonly GoatPrize[] = cfg?.rules.prizes ?? [];
  const claimed: readonly number[] = cfg?.state.claimed ?? [];
  const price = goatNextPrice(cfg?.state.hits.length ?? 0, prices);
  const closed = !!cfg && !cfg.open;
  const short = !!cfg && fc < price;
  // Nút QUAY 10 LẦN (người dùng 2026-12-10): giá = tổng 10 lượt kế tiếp (200 FC / lượt → 2.000 FC).
  const hitsLen = cfg?.state.hits.length ?? 0;
  const priceOf = (n: number) => Array.from({ length: n }, (_, k) => goatNextPrice((hitsLen + k) % cells, prices)).reduce((a, b) => a + b, 0);
  const price10 = priceOf(MANY), price100 = priceOf(HUNDRED);
  const short10 = !!cfg && fc < price10, short100 = !!cfg && fc < price100;
  const once = cfg?.rules.once ?? GOAT_ONCE;
  const spin = async (count = 1) => {
    if (busy || !cfg || closed) return;
    setBusy(true); setLook(l => ({ ...l, won: [] }));
    const turn = await onSpin(count);
    if (!turn) { setBusy(false); return; }
    const r = turn.result;
    const got = 'cells' in r ? r.cells : [r.cell];
    pending.current = turn.claim; setHeld(r.paid);
    const finish = () => {
      claimNow();
      setCfg(c => c && { ...c, state: r.state });
      setLook({ lit: null, won: got }); setBusy(false);
    };
    let live = Array.from({ length: cells }, (_, i) => i).filter(i => !claimed.includes(i));
    let t = 0;
    if (got.length > MANY) {
      if (!reduceMotion()) for (let lap = 0; lap < HUNDRED_LAPS; lap++) live.forEach(c => { later(t, () => setLook(l => ({ ...l, lit: c }))); t += MANY_STEP; });
      later(t, finish);
      return;
    }
    if (got.length > 1) {
      // Quay 10 lần: đèn chạy nhanh tới từng ô theo thứ tự, mỗi ô dừng một nhịp rồi cộng vào danh sách ô trúng (nhãn ×n).
      got.forEach((cell, k) => {
        const path = reduceMotion() ? [] : goatSpinPath(live, cell, 0);
        path.forEach(c => { later(t, () => setLook(l => ({ ...l, lit: c }))); t += MANY_STEP; });
        const seen = got.slice(0, k + 1);
        later(t, () => setLook({ lit: null, won: seen }));
        t += reduceMotion() ? 0 : MANY_HOLD;
        if (once.includes(cell)) live = live.filter(i => i !== cell);
      });
      later(t, finish);
      return;
    }
    const path = reduceMotion() ? [] : goatSpinPath(live, got[0]);
    path.forEach((c, k) => { later(t, () => setLook(l => ({ ...l, lit: c }))); t += goatStepDelay(k, path.length); });
    later(t, finish);
  };
  const label = !cfg ? (failed ? 'Không tải được' : 'Đang tải…') : closed ? 'Chưa mở' : busy ? 'Đang quay…' : 'QUAY';
  return <section className="workspace goat-page" aria-label="Sự kiện G.O.A.T">
    <header className="goat-bar">
      {/* Người dùng 2026-12-10 "xóa chữ trên này, thêm lịch sử nhận quà": bỏ chữ G.O.A.T trên thanh (đã có logo trên lục giác), chỗ đó là nút Lịch sử nhận quà. */}
      <button type="button" className="goat-bar-history" onClick={() => setHistOpen(true)}><History aria-hidden="true"/>Lịch sử nhận quà</button>
      <span className="goat-bar-user">Hi <b>{name}</b></span>
      <button type="button" className="goat-bar-exit" onClick={onExit} aria-label="Thoát sự kiện, về trang chủ" title="Thoát · về trang chủ"><LogOut aria-hidden="true"/></button>
    </header>
    {preview && <p className="goat-preview">Sự kiện G.O.A.T · đang dựng (chỉ bản chạy thử, người chơi chưa thấy)</p>}
    {noPrizes && <p className="goat-preview is-warn" role="alert">Máy chủ chưa có quà trong ô — quay trúng sẽ KHÔNG được cộng. Chạy migration 202612090007_fco_goat_prizes.sql + 202612090008_fco_goat_pack_prizes.sql rồi Đồng bộ dữ liệu.</p>}
    {GOAT_LAYERS.map((layer, i) => <div key={layer.id} className={`goat-row goat-${layer.id}`} style={{ '--h': layer.h } as CSSProperties}>
      <i className="goat-fill" aria-hidden="true" style={{ backgroundImage: `url(${A(layer.file)})` }}/>
      <div className="goat-canvas">
        <img className="goat-bg" src={A(layer.file)} alt="" draggable={false} loading={i ? 'lazy' : 'eager'} decoding="async"/>
        {layer.id === 'hero' && <>
          <div className="goat-logo"><GoatLogo/></div>
          <GoatBoard {...look} prizes={prizes} claimed={claimed}/>
          <div className="goat-core-info" style={goatPx(B.cx, B.cy)}>
            {/* Người dùng 2026-12-09: "Fc và BP hiện bên trong ô lục giác", rồi "đưa nút quay vào trong ngay bên dưới bp, thay icon fc và bp sang icon bên ngoài luôn, thu độ rộng lại"
                → FC, BP (icon giống thanh trên của game) rồi nút QUAY, gọn giữa lục giác nhỏ; không hiện vòng, FC đã dùng hay số ô — ô đã trúng chỉ thấy qua dấu ✓. */}
            <span className="goat-chip is-fc" title="FC đang có"><img src={asset('/assets/currency-fc.png')} alt="FC"/><b>{vn(fc)}</b></span>
            <span className="goat-chip is-bp" title={`BP đang có: ${vn(bp)}`}><img src={asset('/assets/currency-bp-v2.png')} alt="BP"/><b>{money(bp)}</b></span>
            <button type="button" className="goat-spin" onClick={() => spin(1)} disabled={!cfg || closed || busy || short}
              title={short ? `Không đủ FC · lượt này cần ${vn(price)} FC` : `Quay 1 lượt · ${vn(price)} FC · ô C.Ronaldo / L.Messi đã nhận sẽ không ra lại`}>
              <b>{label}</b>{cfg && !closed && <small>{short ? 'Không đủ FC · ' : ''}{vn(price)} FC</small>}
            </button>
            {/* Người dùng 2026-12-10 "Căn chỉnh gọn, đẹp các nút này": QUAY to ở trên, 10 LẦN / 100 LẦN cùng cỡ xếp cạnh nhau bên dưới.
                Không đủ FC thì nút mờ đi (lý do ở title), dòng dưới chỉ ghi giá cho khỏi tràn. */}
            <div className="goat-spin-row">
            <button type="button" className="goat-spin is-many" onClick={() => spin(MANY)} disabled={!cfg || closed || busy || short10}
              title={short10 ? `Không đủ FC · quay ${MANY} lần cần ${vn(price10)} FC` : `Quay liền ${MANY} lượt · ${vn(price10)} FC`}>
              <b>{MANY} LẦN</b>{cfg && !closed && <small>{vn(price10)} FC</small>}
            </button>
            <button type="button" className="goat-spin is-many is-hundred" onClick={() => spin(HUNDRED)} disabled={!cfg || closed || busy || short100}
              title={short100 ? `Không đủ FC · quay ${HUNDRED} lần cần ${vn(price100)} FC` : `Quay liền ${HUNDRED} lượt · ${vn(price100)} FC`}>
              <b>{HUNDRED} LẦN</b>{cfg && !closed && <small>{vn(price100)} FC</small>}
            </button>
            </div>
          </div>
        </>}
      </div>
    </div>)}
    {histOpen && <GoatHistory load={loadHistory} onClose={closeHist}/>}
  </section>;
}
