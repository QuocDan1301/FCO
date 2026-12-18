import { useEffect, useState, type CSSProperties } from 'react';
import { createPortal } from 'react-dom';
import { asset } from './asset';
import { shortBp } from './bilac';
import { findPack } from './event';
import PackImage from './PackImage';
import { TCSS_MILESTONES, TCSS_ROUND, TCSS_ROUND_PRIZES, TCSS_SHOP, type TcssItem, type TcssMilestone, type TcssReward } from './tcss-prizes';
import type { TcssState } from './wallet-state';

// Quà tích lũy + Shop quà tích lũy đặc biệt (ảnh mẫu người dùng 2026-12-18). Quà thật từ src/tcss-prizes.ts (danh-sach-qua.md, gói cầu thủ +2 cấp).
// Nhận / đổi qua máy chủ (fco_tcss_claim / fco_tcss_shop, 202612180005_fco_tcss.sql): mốc còn lượt nhận thì sáng lên, bấm quà (mốc chọn 1 trong N:
// bấm bộ quà muốn lấy) để nhận. Nằm đè lên tầng nền 2–3 của trang (top theo px ảnh nền, --u như TcssPage).
const fmt = (n: number) => n.toLocaleString('vi-VN');
// Khung Shop người dùng gửi (1670 × 806): dùng nguyên cho Shop, khung đen các mốc 80–1.650 dùng BOARD.
const FRAME = `${import.meta.env.BASE_URL}assets/tcss/ui/shop-frame.webp`;
// Khung đen các mốc: cùng khung đó, lòng và dải sáng sát viền tô đen, chỉ giữ viền vàng + lông vũ ở góc (frame-board.webp).
const BOARD = `${import.meta.env.BASE_URL}assets/tcss/ui/frame-board.webp`;
// Icon ĐÃ NHẬN (ảnh người dùng 2026-12-18) đè lên gói của mốc đã nhận.
const CLAIMED = `${import.meta.env.BASE_URL}assets/tcss/ui/claimed.webp`;
// Mốc từ 80 điểm trở xuống: máy chủ tự nhận (fco_tcss_auto_claim).
const TCSS_AUTO_MAX = 80;

// Vật phẩm sự kiện: tên + ảnh (thẻ ngôi sao / trái tim của bảng "Sử dụng cho lần tiếp theo", huy hiệu lớn của mục Tuyển chọn).
export const TCSS_ITEMS: Record<TcssItem, { name: string; img: string }> = {
  chance: { name: 'Thẻ cơ hội', img: 'card-star' },
  luck: { name: 'Thẻ khí vận', img: 'card-heart' },
  badge: { name: 'Huy Hiệu Tuyển Chọn Siêu Sao', img: 'crest' },
};
export const tcssRewardName = (r: TcssReward) => 'bp' in r ? `${fmt(r.bp)} BP` : 'fc' in r ? `${fmt(r.fc)} FC` : 'item' in r ? TCSS_ITEMS[r.item].name : findPack(r.pack)?.name ?? r.pack;

// Khoá khung thông tin (data-tcss-tip) của một món quà: TcssTipLayer đọc lại để dựng nội dung.
const tipKey = (r: TcssReward) => 'bp' in r ? `bp:${r.bp}` : 'fc' in r ? `fc:${r.fc}` : 'item' in r ? `item:${r.item}` : `pack:${r.pack}`;
// Một món quà: gói = ảnh gói (PackImage, kèm huy hiệu cấp); BP / FC = thẻ BP / FC của sự kiện ghi số ở góc.
export function TcssPrize({ r, className = '' }: { r: TcssReward; className?: string }) {
  const name = tcssRewardName(r), tip = tipKey(r);
  if ('bp' in r) return <span className={`tcss-pz tcss-pz-bp ${className}`} data-tcss-tip={tip}><img src={asset('/assets/event/bp-card.webp')} alt={name} draggable={false}/><b>{shortBp(r.bp)}</b></span>;
  if ('fc' in r) return <span className={`tcss-pz tcss-pz-bp ${className}`} data-tcss-tip={tip}><img src={asset('/assets/bilac/fc-card.webp')} alt={name} draggable={false}/><b>{fmt(r.fc)}</b></span>;
  if ('item' in r) return <span className={`tcss-pz tcss-pz-item is-${r.item} ${className}`} data-tcss-tip={tip}><img src={`${import.meta.env.BASE_URL}assets/tcss/ui/${TCSS_ITEMS[r.item].img}.webp`} alt={name} draggable={false}/></span>;
  const pack = findPack(r.pack);
  return <span className={`tcss-pz tcss-pz-pack ${className}`} data-tcss-tip={tip} role="img" aria-label={name}>{pack ? <PackImage pack={pack}/> : <i>{r.pack}</i>}</span>;
}
// Bộ quà; onPick có thì là nút bấm (ready: còn lượt nhận → sáng viền; không còn lượt thì bấm hiện thông báo).
export const Bundle = ({ rewards, onPick, label, ready = true }: { rewards: TcssReward[]; onPick?: () => void; label?: string; ready?: boolean }) => onPick
  ? <button type="button" className={`tcss-bundle n${rewards.length}${ready ? ' is-ready' : ''}`} onClick={onPick} aria-label={label} title={label}>{rewards.map((r, k) => <TcssPrize key={k} r={r}/>)}</button>
  : <span className={`tcss-bundle n${rewards.length}`}>{rewards.map((r, k) => <TcssPrize key={k} r={r}/>)}</span>;

// Như fco_tcss_ms_reach: mốc 1 chỉ khi đã có lượt trả phí; mốc 1 lần = 1; còn lại cứ thêm 1 vòng 1.800 điểm được thêm 1 lần — trừ số đã nhận.
// Mốc 1.800 (quà vòng) = st.roundAvail.
export function tcssMsAvail(st: TcssState | null, points: number): number {
  if (!st) return 0;
  if (points === TCSS_ROUND) return st.roundAvail;
  const m = TCSS_MILESTONES.find(x => x.points === points);
  if (!m) return 0;
  return Math.max(0, msReach(st, m) - (st.ms[String(m.points)] ?? 0));
}
const msReach = (st: TcssState, m: TcssMilestone) => st.points < m.points || (m.points === 1 && st.paidPlays < 1) ? 0 : m.once ? 1 : Math.floor((st.points - m.points) / TCSS_ROUND) + 1;
// Các bộ quà của một mốc (chọn 1 trong N).
export const tcssMsOptions = (points: number): TcssReward[][] => points === TCSS_ROUND ? TCSS_ROUND_PRIZES : TCSS_MILESTONES.find(m => m.points === points)?.options ?? [];

// onOpen: mốc chọn 1 trong N — bấm biển mốc / bộ quà mở hộp "Vui lòng chọn 1 trong N món quà" (ảnh mẫu người dùng 2026-12-18), chọn ở đó.
// onNone: bấm quà không còn lượt nhận → hộp THÔNG BÁO "Bạn không có lượt chọn quà này." (ảnh mẫu người dùng 2026-12-18).
type Props = { st: TcssState | null; busy: boolean; top: number; onClaim: (points: number, option: number) => void; onOpen: (points: number) => void; onNone: () => void; onShop: (item: number) => void };
export default function TcssAccum({ st, busy, top, onClaim, onOpen, onNone, onShop }: Props) {
  const points = st?.points ?? 0;
  const rounds = st?.roundAvail ?? 0, next = TCSS_ROUND - points % TCSS_ROUND;
  const avail = (m: TcssMilestone) => tcssMsAvail(st, m.points);
  // Mốc ≤ 80 điểm máy chủ tự nhận (202612180007) nên không có nút bấm. Icon ĐÃ NHẬN: mốc đã nhận và không còn lượt nhận (có lượt mới thì bỏ icon, sáng lên chờ bấm).
  const can = (m: TcssMilestone) => avail(m) > 0 && m.points > TCSS_AUTO_MAX;
  const pick = (m: TcssMilestone, k: number) => () => { if (busy) return; if (can(m)) onClaim(m.points, k); else onNone(); };
  const openMs = (points: number, left: number) => () => { if (left > 0) onOpen(points); else onNone(); };
  // Mốc ≤ 80 điểm (tự nhận): đạt điểm là đã nhận — hiện icon theo điểm, không chờ số đã nhận của máy chủ (người dùng 2026-12-18 "sao có nút không hiện icon").
  const done = (m: TcssMilestone) => !!st && (m.points <= TCSS_AUTO_MAX ? msReach(st, m) > 0 : (st.ms[String(m.points)] ?? 0) > 0 && avail(m) === 0);
  const stamp = (m: TcssMilestone) => done(m) ? <img className="tcss-claimed" src={CLAIMED} alt="Đã nhận" draggable={false}/> : null;
  const label = (m: TcssMilestone) => `Nhận quà mốc ${fmt(m.points)} điểm`;
  const singles = TCSS_MILESTONES.filter(m => m.points <= 60), board = TCSS_MILESTONES.filter(m => m.points > 60);
  return <section className="tcss-acc" style={{ top: `calc(var(--u) * ${top})` }} aria-label="Quà tích lũy">
    <h2 className="tcss-acc-title">Quà tích lũy</h2>
    <p className="tcss-acc-sub">Chỉ cần tích lũy đủ điểm bạn sẽ nhận được những phần quà tương ứng</p>
    <div className="tcss-acc-score">
      <b>TỔNG ĐIỂM HIỆN CÓ: <em>{fmt(points)}</em></b>
      <span><span>Số vòng tích lũy: <em>{fmt(rounds)}</em></span><span>Số điểm cần để hoàn thành vòng tiếp theo: <em>{fmt(next)}</em></span></span>
    </div>
    <div className="tcss-acc-top">
      {singles.map(m => <div key={m.points} className={`tcss-acc-single${done(m) ? ' is-done' : ''}`}>
        <span className="tcss-acc-pz"><Bundle rewards={m.options[0]} onPick={pick(m, 0)} ready={can(m)} label={label(m)}/>{stamp(m)}</span>
        <span className="tcss-plate">{fmt(m.points)} ĐIỂM</span>
        {m.points === 1 ? <small className="tcss-plate-note">Nhận 1 lần duy nhất<br/>với lượt quay trả phí</small> : null /* người dùng 2026-12-18: xoá chữ "Giới hạn 1 lần" (mốc vẫn nhận 1 lần) */}
      </div>)}
    </div>

    <div className="tcss-acc-board" style={{ '--frame': `url(${BOARD})` } as CSSProperties}>
      {board.map(m => m.options.length === 1
        ? <div key={m.points} className={`tcss-acc-cell is-single${can(m) ? ' is-ready' : ''}${done(m) ? ' is-done' : ''}`}><div className="tcss-acc-opts"><Bundle rewards={m.options[0]} onPick={pick(m, 0)} ready={can(m)} label={label(m)}/>{stamp(m)}</div>
          <span className="tcss-plate">{fmt(m.points)} ĐIỂM</span></div>
        : <div key={m.points} className={`tcss-acc-cell${avail(m) ? ' is-ready' : ''}${done(m) ? ' is-done' : ''}`}>
          <div className="tcss-acc-opts">{m.options.map((o, k) => <Bundle key={k} rewards={o} onPick={openMs(m.points, avail(m))} ready={false} label={`${label(m)} · bộ ${k + 1}`}/>)}{stamp(m)}</div>
          <button type="button" className="tcss-plate2 is-btn" aria-haspopup="dialog" onClick={openMs(m.points, avail(m))} title={`${label(m)} · chọn 1 trong ${m.options.length}`}><b>{fmt(m.points)} ĐIỂM (CHỌN 1 TRONG {m.options.length})</b><small>SỐ LẦN CÓ THỂ CHỌN QUÀ: {avail(m)}</small></button>
        </div>)}
    </div>

    <div className="tcss-shop" style={{ backgroundImage: `url(${FRAME})` }}>
      <h3 className="tcss-shop-title"><img src={`${import.meta.env.BASE_URL}assets/tcss/ui/title-shop.webp`} alt="Shop quà tích lũy đặc biệt" draggable={false}/></h3>
      <p className="tcss-shop-turns">SỐ LẦN CÓ THỂ CHỌN QUÀ: {rounds}</p>
      <div className="tcss-acc-opts tcss-shop-round">{TCSS_ROUND_PRIZES.map((o, k) => <Bundle key={k} rewards={o} onPick={openMs(TCSS_ROUND, rounds)} ready={false} label={`Nhận quà mốc ${fmt(TCSS_ROUND)} điểm · bộ ${k + 1}`}/>)}</div>
      <button type="button" className={`tcss-plate tcss-shop-plate is-btn${rounds > 0 ? ' is-ready' : ''}`} aria-haspopup="dialog" onClick={openMs(TCSS_ROUND, rounds)}>{fmt(TCSS_ROUND)} ĐIỂM (CHỌN 1 TRONG {TCSS_ROUND_PRIZES.length})</button>
      <p className="tcss-shop-hint">Bạn có thể chọn quà này sau khi đạt số điểm tương ứng:</p>
      {/* Mỗi ô đổi 1 lần, trừ 1 lượt mốc 1.800 điểm. */}
      <div className="tcss-shop-grid">{TCSS_SHOP.map((it, k) => { const open = points >= it.unlock, done = !!st?.shop.includes(k);
        return <div key={k} className={`tcss-shop-item${open ? ' is-open' : ''}${done ? ' is-done' : ''}`}>
          <Bundle rewards={it.rewards} label="Đổi quà Shop" ready={open && !done && rounds > 0} onPick={() => { if (busy) return; if (open && !done && rounds > 0) onShop(k); else onNone(); }}/>
          <div className="tcss-plate2 is-small"><b>{open ? 'ĐÃ MỞ KHÓA' : `MỞ KHÓA SAU ${fmt(it.unlock - points)} ĐIỂM`}</b><small>ĐÃ ĐỔI {done ? 1 : 0}/1</small></div>
        </div>; })}</div>
      <ul className="tcss-shop-notes">
        <li><span aria-hidden="true">🔹</span> Lưu ý: Lượt đổi quà sẽ được trừ từ lượt đổi quà của mốc {fmt(TCSS_ROUND)} điểm. Số lần chọn quà ở mốc {fmt(TCSS_ROUND)} đang có: {rounds}</li>
        <li><span aria-hidden="true">📌</span> Ví dụ: Nếu ở mốc {fmt(TCSS_ROUND)} điểm bạn có 5 lượt đổi, khi đủ điểm và muốn đổi quà ở mốc {fmt(TCSS_SHOP[0].unlock)}, bạn sẽ mất 1 lượt, còn lại 4 lượt.</li>
      </ul>
    </div>
  </section>;
}

// Khung thông tin khi rê chuột / chạm vào một món quà (người dùng 2026-12-18 "rê chuột vào hiển thị thông tin gói"): một khung nổi duy nhất gắn vào body
// (không bị khung cha cắt, nằm trên cả hộp thoại), canh giữa trên món quà — sát đỉnh màn hình thì hiện bên dưới.
const ITEM_TIPS: Record<TcssItem, string> = {
  chance: 'Dùng ở bảng "Sử dụng cho lần tiếp theo": hệ thống quay 2 bộ kết quả, bạn chọn 1 bộ để nhận.',
  luck: 'Dùng ở bảng "Sử dụng cho lần tiếp theo": loại 2 màu (bệ) không thích khỏi lượt quay kế tiếp.',
  badge: 'Dùng để tuyển chọn 1 cầu thủ ở mục Tự chọn siêu sao.',
};
function tipContent(key: string): { title: string; lines: string[] } {
  const k = key.indexOf(':'), kind = key.slice(0, k), v = key.slice(k + 1);
  if (kind === 'bp') return { title: `${fmt(+v)} BP`, lines: ['BP cộng thẳng vào kho.'] };
  if (kind === 'fc') return { title: `${fmt(+v)} FC`, lines: ['FC cộng vào ví.'] };
  if (kind === 'item') return { title: TCSS_ITEMS[v as TcssItem]?.name ?? v, lines: [ITEM_TIPS[v as TcssItem] ?? ''] };
  const p = findPack(v);
  if (!p) return { title: v, lines: [] };
  const lv = p.levels ? (p.levels[0] === p.levels[1] ? `+${p.levels[0]}` : `+${p.levels[0]} ~ +${p.levels[1]}`) : '';
  return { title: p.name, lines: [
    p.description.replace(/\s*Quà (mốc )?sự kiện Tuyển chọn siêu sao\.?\s*$/, ''),
    [p.range && `OVR: ${p.range}`, lv && `Cấp thẻ: ${lv}`].filter(Boolean).join(' · '),
    p.choose ? 'Mở gói được tự chọn 1 cầu thủ trong danh sách.' : '',
  ].filter(Boolean) };
}
export function TcssTipLayer() {
  const [tip, setTip] = useState<{ key: string; x: number; y: number; below: boolean } | null>(null);
  useEffect(() => {
    const show = (e: Event) => {
      const el = (e.target as Element | null)?.closest?.('[data-tcss-tip]') as HTMLElement | null;
      if (!el) return;
      const r = el.getBoundingClientRect(), below = r.top < 190;
      setTip({ key: el.dataset.tcssTip ?? '', x: Math.min(Math.max(r.left + r.width / 2, 170), window.innerWidth - 170), y: below ? r.bottom : r.top, below });
    };
    const hide = (e: Event) => {
      const el = (e.target as Element | null)?.closest?.('[data-tcss-tip]');
      const to = (e as MouseEvent).relatedTarget as Element | null;
      if (el && (!to || !el.contains(to))) setTip(null);
    };
    const clear = () => setTip(null);
    document.addEventListener('mouseover', show); document.addEventListener('focusin', show);
    document.addEventListener('mouseout', hide); document.addEventListener('focusout', hide);
    document.addEventListener('scroll', clear, true);
    return () => {
      document.removeEventListener('mouseover', show); document.removeEventListener('focusin', show);
      document.removeEventListener('mouseout', hide); document.removeEventListener('focusout', hide);
      document.removeEventListener('scroll', clear, true);
    };
  }, []);
  if (!tip?.key) return null;
  const c = tipContent(tip.key);
  return createPortal(<div className={`tcss-ptip${tip.below ? ' is-below' : ''}`} role="tooltip" style={{ left: tip.x, top: tip.y }}>
    <b>{c.title}</b>{c.lines.map((l, i) => <span key={i}>{l}</span>)}
  </div>, document.body);
}
