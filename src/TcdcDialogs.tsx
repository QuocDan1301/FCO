import { useEffect, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { mBp } from './CtpDraft';
import { players } from './game';
import { createPortal } from 'react-dom';
import { Confetti } from './TcdcFx';
import TcdcModal from './TcdcModal';
import { TCDC_DAILY, TCDC_GIFTS, TCDC_LEVELS, TCDC_MILESTONES, TCDC_RING, TCDC_ROUND, TCDC_SHOP, TCDC_STAGE } from './tcdc-prizes';
import type { TcdcGift } from './tcdc-prizes';
import { tcdcHistory } from './wallet';
import type { TcssAuto, TcssServerReward, TcdcPending, TcdcResult, TcdcShot, TcdcState, TcssHistKind, TcssHistRow } from './wallet-state';

// Các hộp thoại của Thăng cấp đỉnh cao (kết quả, chọn quà, vòng quay, nhiệm vụ, lịch sử…) trong khung chung TcdcModal. Quà hiển thị theo ô / mốc máy chủ trả về,
// tên + ảnh ở tcdc-prizes.ts (cùng thứ tự với fco_tcdc_data).
const U = (file: string) => `${import.meta.env.BASE_URL}assets/tcdc/ui/${file}.webp`;
const Q = (file: string) => `${import.meta.env.BASE_URL}assets/tcdc/qua/${file}.webp`;
const fmt = (n: number) => n.toLocaleString('vi-VN');
const pad = (n: number) => String(n).padStart(2, '0');
export type Tile = TcdcGift & { n?: number; tag?: string };

/** Số lượt chọn quà còn lại ở một mốc: mốc 1 điểm nhận 1 lần duy nhất (cần lượt trả phí); mốc khác mỗi vòng 1.300 điểm được thêm 1 lượt. */
export const tcdcPicks = (st: Pick<TcdcState, 'points' | 'paidPlays' | 'ms'>, points: number) =>
  Math.max(0, (st.points < points ? 0 : points === 1 ? Math.min(1, st.paidPlays) : Math.floor((st.points - points) / TCDC_ROUND) + 1) - (st.ms[points] ?? 0));
export const tcdcShopUsed = (st: Pick<TcdcState, 'shop'>) => Object.values(st.shop).reduce((a, n) => a + n, 0);
export const tcdcShopPicks = (st: Pick<TcdcState, 'points' | 'shop'>) => Math.max(0, Math.floor(st.points / TCDC_ROUND) - tcdcShopUsed(st));
/** Điểm còn thiếu để đổi thêm 1 lần quà Shop ô i. */
export const tcdcShopLack = (st: Pick<TcdcState, 'points' | 'shop'>, i: number) => Math.max(0, TCDC_SHOP[i].rounds * TCDC_ROUND * ((st.shop[i] ?? 0) + 1) - st.points);

// Máy chủ chưa chạy 202612250001 để 0 FC trong bảng Thẻ cơ hội: khi đó chỉ ghi tên giải.
export const shotGift = (x: TcdcShot): Tile => x.jackpot
  ? { name: `${x.jackpot === 'special' ? 'Giải đặc biệt' : 'Giải mini'}${'fc' in x.reward && x.reward.fc > 0 ? ` · ${fmt(x.reward.fc)} FC` : ''}`, img: x.jackpot === 'special' ? 'jp' : 'mini' }
  // BP hiện đúng số máy chủ đã phát (lượt cũ trước khi quà bàn gấp đôi 2026-12-24 vẫn ghi số cũ); mã ảnh gói BP = 500302642 + số triệu.
  : 'bp' in x.reward ? { name: `${x.reward.bp.toLocaleString('en-US')} BP`, img: String(500302642 + x.reward.bp / 1e6) } : TCDC_RING[x.lv - 1][x.slot];
// Gộp các lượt trúng cùng ô: quà hiếm (nhiều điểm) trước.
const sumShots = (shots: TcdcShot[]): Tile[] => {
  const map = new Map<string, Tile & { pts: number }>();
  for (const x of shots) { const g = shotGift(x), key = g.name, cur = map.get(key); if (cur) cur.n = (cur.n ?? 1) + 1; else map.set(key, { ...g, n: 1, pts: x.points, tag: `+${x.points} điểm` }); }
  return [...map.values()].sort((a, b) => b.pts - a.pts);
};

export function Tiles({ items, className = '' }: { items: Tile[]; className?: string }) {
  return <ul className={`tcdc-tiles ${className}`}>{items.map((g, i) => <li key={`${g.name}-${i}`} title={g.name}>
    <span className="tcdc-tile-img"><img src={Q(g.img)} alt="" loading="lazy" draggable={false}/>{(g.n ?? 1) > 1 && <b>x{fmt(g.n!)}</b>}</span>
    <span className="tcdc-tile-name">{g.name}</span>{g.tag && <small>{g.tag}</small>}
  </li>)}</ul>;
}
const Btn = ({ children, ...p }: { children: ReactNode; disabled?: boolean; onClick: () => void }) => <button type="button" className="tcdc-btn" {...p}>{children}</button>;

// Tên quà mốc ghi đúng số BP máy chủ đã phát: mốc nhận trước khi BP gấp đôi (2026-12-24) vẫn hiện số cũ. Mọi lựa chọn trong một mốc có cùng số BP.
export const msName = (name: string, rewards?: TcssServerReward[], times = 1) => {
  const bp = (rewards ?? []).reduce((n, r) => n + ('bp' in r ? r.bp : 0), 0) / times;
  return bp > 0 ? name.replace(/[\d,]+ BP/, `${bp.toLocaleString('en-US')} BP`) : name;
};
// Quà trao kèm một lệnh: quà lên cấp, mốc tự nhận, quà hằng ngày của ngày trước.
export const extraTiles = (r: Pick<TcdcResult, 'stages' | 'auto' | 'daily'>): (Tile & { lv?: number })[] => [
  ...(r.stages ?? []).flatMap(s => { const g = TCDC_STAGE.find(x => x.level === s.level); return g ? [{ ...g, lv: s.level, tag: 'Lên cấp' }] : []; }),
  ...(r.auto ?? []).flatMap(a => { const g = TCDC_MILESTONES.find(m => m.points === a.points)?.options[0]; return g ? [{ ...g, name: msName(g.name, (a as TcssAuto).rewards, a.times), n: a.times, tag: `Mốc ${fmt(a.points)} điểm` }] : []; }),
  ...(r.daily ? [{ ...TCDC_DAILY[r.daily.daily - 1], tag: `Quà ngày ${r.daily.day.slice(8, 10)}/${r.daily.day.slice(5, 7)}` }] : []),
];

// Khung CHÚC MỪNG (ảnh thiết kế 37.png, người dùng 2026-12-24): mỗi quà một dải đỏ = huy hiệu cấp + điểm + ảnh quà + tên, giờ nhận. Trúng 1 quà → khung nhỏ đúng ảnh;
// nhiều quà (10 / 50 / 100 lượt, kèm quà mốc, lên cấp…) → khung lớn, các dải xếp dọc, quà trùng gộp xN.
export type Shown = { line: string; shots?: TcdcShot[]; tiles?: Tile[]; extra: (Tile & { lv?: number })[]; level?: number; at: number };
type Win = Tile & { lv?: number };
const sumWins = (shots: TcdcShot[]): Win[] => {
  const map = new Map<string, Win & { pts: number }>();
  for (const x of shots) { const g = shotGift(x), key = `${x.lv}|${g.name}`, cur = map.get(key); if (cur) cur.n = (cur.n ?? 1) + 1; else map.set(key, { ...g, n: 1, pts: x.points, lv: x.lv, tag: `${x.points} điểm` }); }
  return [...map.values()].sort((a, b) => b.pts - a.pts || (b.lv ?? 0) - (a.lv ?? 0));
};
const stamp = (ms: number) => { const d = new Date(ms); return `${pad(d.getHours())}:${pad(d.getMinutes())}, ${pad(d.getDate())}-${pad(d.getMonth() + 1)}-${d.getFullYear()}`; };
const WinRow = ({ g, at }: { g: Win; at: number }) => <article className="tcdc-win">
  <span className="tcdc-win-lv">{g.lv ? <><img src={U(`emblem-${g.lv}`)} alt=""/><img className="is-cap" src={U(`lvcap-${g.lv}`)} alt={`Cấp ${g.lv}`}/></> : <img className="is-gift" src={U('gift-xmas')} alt=""/>}</span>
  <b className="tcdc-win-pts" style={{ backgroundImage: `url(${U('received-point')})` }}>{g.tag}</b>
  <span className="tcdc-win-img"><img src={Q(g.img)} alt=""/>{(g.n ?? 1) > 1 && <b>x{fmt(g.n!)}</b>}</span>
  <span className="tcdc-win-txt"><strong>{g.name}</strong><time dateTime={new Date(at).toISOString()}>{stamp(at)}</time></span>
</article>;
export function ResultDialog({ shown, live, onClose }: { shown: Shown; live: boolean; onClose: () => void }) {
  const wins: Win[] = shown.shots ? sumWins(shown.shots) : shown.tiles ?? [], one = wins.length === 1 && !shown.extra.length && !shown.level;
  const coins = !!shown.shots?.some(x => x.jackpot), big = !!shown.level || !!shown.tiles || !!shown.shots?.some(x => x.points >= 10);
  return <TcdcModal small={one} tall title="Chúc mừng" onClose={onClose}>{live && createPortal(<Confetti big={big} coins={coins}/>, document.body)}<div className={`tcdc-wins${one ? ' is-one' : ''}${live ? ' is-live' : ''}`}>
    {shown.level && <p className="tcdc-lvup"><img src={U(`emblem-${shown.level}`)} alt=""/><b>ĐÃ LÊN CẤP {shown.level}</b></p>}
    <p className="tcdc-win-head">BẠN ĐÃ NHẬN ĐƯỢC</p>
    {!one && shown.line && <p className="tcdc-win-line">{shown.line}</p>}
    {wins.map((g, i) => <WinRow key={i} g={g} at={shown.at}/>)}
    {shown.extra.length > 0 && <><p className="tcdc-win-head is-sub">QUÀ NHẬN KÈM</p>{shown.extra.map((g, i) => <WinRow key={i} g={g} at={shown.at}/>)}</>}
  </div></TcdcModal>;
}

export function ChooseDialog({ pending, busy, onPick, onClose }: { pending: TcdcPending; busy: boolean; onPick: (set: number) => void; onClose: () => void }) {
  return <TcdcModal tall title="Thẻ cơ hội" onClose={onClose}>
    <p className="tcdc-lead">Chọn 1 trong 2 bộ quà. Bộ còn lại sẽ bị bỏ.</p>
    <div className="tcdc-sets">{pending.sets.map((set, i) => <section key={i}>
      <h3>BỘ {i + 1} · +{fmt(set.reduce((a, x) => a + x.points, 0))} ĐIỂM</h3>
      <Btn disabled={busy} onClick={() => onPick(i)}>CHỌN BỘ {i + 1}</Btn>
      <Tiles items={sumShots(set)}/>
    </section>)}</div>
  </TcdcModal>;
}

// Mốc chọn 1 trong 3: nhiều lượt thì đặt số lượt cho từng phần quà rồi nhận một lần (tối đa 100).
export function MilestoneDialog({ points, left, busy, onClaim, onClose }: { points: number; left: number; busy: boolean; onClaim: (choices: number[]) => void; onClose: () => void }) {
  const options = TCDC_MILESTONES.find(m => m.points === points)!.options, max = Math.min(left, 100);
  const [qty, setQty] = useState<number[]>(() => options.map(() => 0));
  useEffect(() => setQty(options.map(() => 0)), [left]);  // eslint-disable-line react-hooks/exhaustive-deps
  const used = qty.reduce((a, n) => a + n, 0);
  const put = (i: number, n: number) => setQty(q => q.map((v, k) => k === i ? Math.max(0, Math.min(n, max - (used - q[i]))) : v));
  return <TcdcModal tall title={`Mốc ${fmt(points)} điểm`} onClose={onClose}>
    <p className="tcdc-lead">{options.length > 1 ? <>Số lần có thể chọn quà: <b>{fmt(left)}</b>{max > 1 ? ' — chia lượt cho từng phần quà rồi nhận một lần' : ''}</> : 'Quà mốc này tự vào kho ngay khi đủ điểm.'}</p>
    <div className="tcdc-opts">{options.map((g, i) => <section key={g.img} className={qty[i] ? 'is-on' : ''}>
      <button type="button" className="tcdc-opt" disabled={options.length < 2 || max < 1} onClick={() => max === 1 ? setQty(options.map((_, k) => k === i ? 1 : 0)) : put(i, qty[i] + 1)}><img src={Q(g.img)} alt=""/><span>{g.name}</span></button>
      {options.length > 1 && max > 1 && <div className="tcdc-step"><button type="button" onClick={() => put(i, qty[i] - 1)} disabled={!qty[i]} aria-label="Bớt 1">−</button><b>{qty[i]}</b><button type="button" onClick={() => put(i, qty[i] + 1)} disabled={used >= max} aria-label="Thêm 1">+</button><button type="button" className="is-all" onClick={() => put(i, max)} disabled={used >= max}>TẤT CẢ</button></div>}
    </section>)}</div>
    {options.length > 1 && <div className="tcdc-acts"><Btn disabled={busy || !used} onClick={() => onClaim(qty.flatMap((n, i) => Array<number>(n).fill(i)))}>{left < 1 ? 'CHƯA CÓ LƯỢT CHỌN' : used > 1 ? `NHẬN ${used} PHẦN QUÀ` : 'NHẬN QUÀ'}</Btn></div>}
  </TcdcModal>;
}

export function ShopDialog({ item, st, busy, onBuy, onClose }: { item: number; st: TcdcState; busy: boolean; onBuy: () => void; onClose: () => void }) {
  const g = TCDC_SHOP[item], lack = tcdcShopLack(st, item), picks = tcdcShopPicks(st);
  return <TcdcModal tall title="Shop đặc biệt" onClose={onClose}>
    <p className="tcdc-lead">Số lần có thể chọn quà: <b>{fmt(picks)}</b> · đã đổi quà này <b>{fmt(st.shop[item] ?? 0)}</b> lần</p>
    <div className="tcdc-opts"><section><span className="tcdc-opt"><img src={Q(g.img)} alt=""/><span>{g.name}</span></span></section></div>
    <p className="tcdc-lead">Mỗi lần đổi dùng 1 lượt chọn quà và cần thêm {fmt(g.rounds * TCDC_ROUND)} điểm tích lũy cho lần sau.</p>
    <div className="tcdc-acts"><Btn disabled={busy || lack > 0 || picks < 1} onClick={onBuy}>{lack > 0 ? `CẦN THÊM ${fmt(lack)} ĐIỂM` : picks < 1 ? 'HẾT LƯỢT CHỌN QUÀ' : 'ĐỔI QUÀ'}</Btn></div>
  </TcdcModal>;
}

// Quà của các tầng (ảnh thiết kế 49.png): 7 dòng cấp 8 → 2, quà cấp chưa đạt đen trắng + ổ khoá vàng; thẻ LỊCH SỬ đọc các dòng lên cấp trong lịch sử tích lũy.
// Toạ độ trong ảnh thiết kế (khung ở 17,30) × 1,225; --k ở .tcdc-modal.is-stage / .is-wheel.
const k = (n: number) => `calc(var(--k) * ${n})`;
const box = (x: number, y: number, w: number, h: number): CSSProperties => ({ left: k(x), top: k(y), width: k(w), height: k(h) });
const EMBLEM: Record<number, [cx: number, cy: number, h: number]> = { 8: [37, 34.5, 73], 7: [36.5, 35, 70], 6: [36.5, 34, 70], 5: [36.5, 34.5, 67], 4: [36.5, 34.5, 59], 3: [36.5, 34.5, 50], 2: [37, 35, 50] };
export function StageDialog({ level, onClose }: { level: number; onClose: () => void }) {
  const [tab, setTab] = useState<'gift' | 'log'>('gift'), [rows, setRows] = useState<TcssHistRow[] | 'error' | null>(null);
  useEffect(() => { if (tab !== 'log') return; let alive = true; setRows(null); tcdcHistory('accum').then(r => { if (alive) setRows(r.filter(x => x.data.stage)); }).catch(() => { if (alive) setRows('error'); }); return () => { alive = false; }; }, [tab]);
  return <TcdcModal look="stage" title="Quà của các tầng" onClose={onClose}>
    <div className="tcdc-stage-tabs" role="tablist">{([['gift', 'QUÀ LÊN CẤP'], ['log', 'LỊCH SỬ']] as const).map(([id, label]) =>
      <button key={id} type="button" role="tab" aria-selected={tab === id} style={{ backgroundImage: `url(${U('tab-pill')})` }} onClick={() => setTab(id)}>{label}</button>)}</div>
    {tab === 'gift' ? <>
      <p className="tcdc-stage-lead">GIỚI HẠN 1 LẦN TRONG SUỐT SỰ KIỆN</p>
      <ol className="tcdc-stages">{[...TCDC_STAGE].reverse().map(g => { const got = g.level <= level, [cx, cy, h] = EMBLEM[g.level], note = got ? 'đã nhận' : `cần ${fmt(TCDC_LEVELS[g.level - 1])} điểm`;
        return <li key={g.level} className={got ? 'is-got' : ''} style={{ backgroundImage: `url(${U(`stage-row-${g.level}`)})` }} title={`Cấp ${g.level}: ${g.name} (${note})`}>
          <img className={`tcdc-stage-emblem${g.level > 4 ? ' is-glow' : ''}`} src={U(`emblem-${g.level}`)} alt="" style={{ left: k(cx), top: k(cy - h / 2), height: k(h) }}/>
          <img className="tcdc-stage-gift" src={Q(g.img)} alt={`Cấp ${g.level}: ${g.name}, ${note}`}/>
          {got ? <b className="tcdc-stage-got">ĐÃ NHẬN</b> : <img className="tcdc-stage-lock" src={U('lock-gold')} alt=""/>}
        </li>; })}</ol>
    </> : <div className="tcdc-stage-log" tabIndex={0}>{rows === null ? <p>Đang tải…</p> : rows === 'error' ? <p>Không tải được lịch sử, hãy đóng rồi mở lại.</p> : !rows.length ? <p>Chưa có quà lên cấp nào.</p>
      : <div className="tcdc-hist">{rows.map((r, i) => { const l = histLine('accum', r.data); return <article key={i}><img src={Q(l.img)} alt="" loading="lazy"/><div><b>{l.title}</b><span>{l.text}</span></div><time dateTime={new Date(r.at).toISOString()}>{when(r.at)}</time></article>; })}</div>}</div>}
  </TcdcModal>;
}
export function DailyDialog({ level, paid, onClose }: { level: number; paid: boolean; onClose: () => void }) {
  return <TcdcModal tall title="Quà hằng ngày" onClose={onClose}>
    <p className="tcdc-lead">{paid ? <>Hôm nay bạn đã có lượt chơi trả phí, đang ở <b>cấp {level}</b>. Quà vào kho khi bạn mở trang này sau 0 giờ.</> : 'Chơi ít nhất 1 lượt trả phí hôm nay để nhận quà theo cấp cao nhất đạt được trong ngày.'}</p>
    <Tiles items={TCDC_DAILY.map((g, i) => ({ ...g, tag: `Cấp ${i + 1}${i + 1 === level ? ' · hiện tại' : ''}` }))}/>
  </TcdcModal>;
}

export function MissionDialog({ st, busy, onAccept, onPlay, onClose }: { st: TcdcState; busy: boolean; onAccept: () => void; onPlay: (n: number) => void; onClose: () => void }) {
  const { accepted, done } = st.mission, all = Math.min(100, st.free);
  return <TcdcModal tall title="Nhiệm vụ" onClose={onClose}>
    <div className="tcdc-quest" style={{ backgroundImage: `url(${U('mission-bg')})` }}><p><b>Thắng 1 trận Xếp hạng giả lập (GLXH)</b><small>Thưởng 1 lượt chơi miễn phí · làm mới mỗi ngày lúc 0 giờ</small></p>
      <Btn disabled={busy || accepted || done || !st.open} onClick={onAccept}>{done ? 'ĐÃ HOÀN THÀNH' : accepted ? 'ĐANG THỰC HIỆN' : 'NHẬN NHIỆM VỤ'}</Btn></div>
    <p className="tcdc-lead">Chỉ tính trận thắng sau khi bấm Nhận nhiệm vụ.</p>
    <p className="tcdc-lead">Lượt miễn phí đang có: <b>{fmt(st.free)}</b></p>
    <div className="tcdc-acts"><Btn disabled={busy || st.free < 1 || !st.open} onClick={() => onPlay(1)}>CHƠI 1 LƯỢT MIỄN PHÍ</Btn>{all > 1 && <Btn disabled={busy || !st.open} onClick={() => onPlay(all)}>CHƠI {all} LƯỢT</Btn>}</div>
  </TcdcModal>;
}

// Vòng quay đặc biệt: bảng 10 ô, tâm ô k ở 18° + 36°·k theo chiều kim đồng hồ (vạch chia ở đỉnh như ảnh thiết kế), kim ở giữa quay tới ô máy chủ trả.
export const TCDC_WHEEL = { every: 5, goals: 10, bonus: 1 } as const;
export const wheelAngle = (slot: number) => slot * 36 + 18;
// 10 mốc đi hình rắn từ dưới lên: góc trên trái ô + cạnh có số (trái / dưới / phải).
const GOALS: [x: number, y: number, side: 'l' | 'b' | 'r'][] = [[241.5, 559, 'l'], [358, 559, 'l'], [358, 442, 'b'], [241.5, 442, 'r'], [124.5, 442, 'r'], [124.5, 327, 'b'], [241.5, 326, 'l'], [358, 326, 'l'], [358, 206, 'b'], [242, 206, 'r']];
export function WheelDialog({ st, busy, rot, spinning, hits, onClaim, onSpin, onClose }: { st: TcdcState; busy: boolean; rot: number; spinning: boolean; hits: number[]; onClaim: (goal: number) => void; onSpin: (n: number) => void; onClose: () => void }) {
  const left = Math.max(0, st.wheel.earned - st.wheel.used), max = TCDC_WHEEL.every * TCDC_WHEEL.goals, lock = busy || spinning, played = Math.min(st.paidPlays, max);
  return <TcdcModal look="wheel" title="Vòng quay đặc biệt" onClose={onClose}>
    <div className="tcdc-wv">
      <p className="tcdc-wv-lead" style={box(0, 110, 1065, 42)}>Người chơi sử dụng Vé để tham gia Vòng Quay Đặc Biệt. Có thể thu thập Vé từ Tích Lũy Vé.<br/>Lưu ý: Vé sẽ chỉ sử dụng được trong thời gian sự kiện. Sau khi sự kiện kết thúc, Vé chưa dùng sẽ bị xóa.</p>
      <p className="tcdc-wv-left" style={box(233, 162, 190, 33)} aria-live="polite">LƯỢT QUAY HIỆN CÓ: {left}</p>
      {([1, 5, 11] as const).map((n, i) => <button key={n} type="button" className="tcdc-wv-btn" disabled={lock} aria-disabled={left < n} style={{ ...box(435 + i * 133.5, 163, 122, 31), backgroundImage: `url(${U('btn-red')})` }} onClick={() => onSpin(n)}>QUAY {n} LẦN</button>)}
      <p className="tcdc-wv-note" style={box(38, 212, 188, 54)}>Với mỗi 5 lần chơi trả phí bạn sẽ mở khóa 1 mốc tích lũy. Tối đa có 10 mốc trong suốt sự kiện.</p>
      <img src={U('wheel-line')} alt="" style={box(162.6, 243, 249, 369)}/>
      <i className="tcdc-wv-bar" style={box(190, 595.5, 62, 15)}/>
      <ol>{GOALS.map(([x, y, side], i) => { const g = i + 1, n = g * TCDC_WHEEL.every, on = g <= st.wheel.reached, got = st.wheel.claimed.includes(g), ready = on && !got, spins = g === TCDC_WHEEL.goals ? 1 + TCDC_WHEEL.bonus : 1;
        return <li key={g} style={box(x, y, 88, 88)}><button type="button" className={`is-${side}${ready ? ' is-ready' : ''}${got ? ' is-got' : ''}`} disabled={!ready || lock} onClick={() => onClaim(g)}
          title={`Mốc ${n} lượt: ${spins} lượt quay`} aria-label={`Mốc ${n} lượt, ${spins} lượt quay, ${got ? 'đã nhận' : on ? 'bấm để nhận' : 'chưa mở'}`}>
          <i style={{ backgroundImage: `url(${U(on ? 'item-accumulate-active' : 'item-accumulate')})` }}/><img src={U('gift-box')} alt=""/><small>{got ? 'ĐÃ NHẬN' : 'CLICK ĐỂ NHẬN'}</small><b style={{ backgroundImage: `url(${U('wheel-dot')})` }}>{n}</b></button></li>; })}</ol>
      <p className="tcdc-wv-count" style={{ ...box(122, 561, 76, 76), backgroundImage: `url(${U('wheel-total')})` }}>{played}/{max}</p>
      <p className="tcdc-wv-played" style={box(100, 639, 120, 24)}>ĐÃ CHƠI</p>
      <div className={`tcdc-disc${spinning ? ' is-spin' : ''}`} style={box(507.5, 243.3, 387, 368.4)}>
        <i style={{ backgroundImage: `url(${U('wheel')})` }}/>
        {TCDC_GIFTS.map((g, i) => <span key={i} className={!spinning && hits.includes(i) ? 'is-hit' : ''} style={{ '--a': `${wheelAngle(i)}deg` } as CSSProperties} title={g.name}><img src={Q(g.img)} alt={g.name}/></span>)}
        <img className="tcdc-needle" src={U('needle')} alt="" style={{ rotate: `${rot}deg`, transitionDuration: spinning ? undefined : '0s' }}/>
        <button type="button" disabled={lock} aria-disabled={left < 1} onClick={() => onSpin(1)}><img src={U('text-spin')} alt="Quay"/></button>
      </div>
    </div>
  </TcdcModal>;
}

const TABS: [TcssHistKind, string][] = [['got', 'QUÀ LƯỢT CHƠI'], ['accum', 'QUÀ TÍCH LŨY'], ['wheel', 'VÒNG QUAY'], ['pick', 'TUYỂN CHỌN']];
const when = (ms: number) => { const d = new Date(ms); return `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())} - ${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`; };
type Row = { title: string; text: string; img: string; ui?: boolean };
/** Một dòng lịch sử máy chủ → tiêu đề, nội dung, ảnh. */
export function histLine(kind: TcssHistKind, row: Record<string, any>): Row {
  if (kind === 'got') { const g = shotGift(row as unknown as TcdcShot); return { title: g.name, text: `Cấp ${row.lv} · +${row.points} điểm`, img: g.img }; }
  if (kind === 'pick') return { title: `${players.find(p => p.id === row.playerId)?.name ?? `#${row.playerId}`} +${row.level}`, text: `Chọn từ ${row.size} cầu thủ · tổng ${mBp(row.total)} BP`, img: 'crest', ui: true };
  if (kind === 'wheel') { const n = new Map<number, number>(); for (const k of row.slots as number[]) n.set(k, (n.get(k) ?? 0) + 1);
    return { title: `Vòng quay đặc biệt x ${row.slots.length}`, text: [...n].map(([k, c]) => TCDC_GIFTS[k].name + (c > 1 ? ` x ${c}` : '')).join(', '), img: TCDC_GIFTS[row.slots[0]].img }; }
  if (row.stage) { const g = TCDC_STAGE.find(x => x.level === row.stage)!; return { title: `Lên cấp ${row.stage}`, text: g.name, img: g.img }; }
  if (row.daily) return { title: `Quà hằng ngày ${row.day.slice(8, 10)}/${row.day.slice(5, 7)} · cấp ${row.daily}`, text: TCDC_DAILY[row.daily - 1].name, img: TCDC_DAILY[row.daily - 1].img };
  if (row.shop != null) return { title: 'Shop quà tích lũy đặc biệt', text: TCDC_SHOP[row.shop].name, img: TCDC_SHOP[row.shop].img };
  const options = TCDC_MILESTONES.find(m => m.points === row.points)!.options, picks: [number, number][] = row.picks ? Object.entries(row.picks as Record<string, number>).map(([k, c]) => [+k, c]) : [[row.option ?? 0, row.times ?? 1]];
  return { title: `Mốc ${fmt(row.points)} điểm`, text: picks.map(([k, c]) => msName(options[k].name, row.rewards, picks.reduce((n, [, x]) => n + x, 0)) + (c > 1 ? ` x ${c}` : '')).join(', '), img: options[picks[0][0]].img };
}
export function HistoryDialog({ onClose }: { onClose: () => void }) {
  const [tab, setTab] = useState<TcssHistKind>('got'), [rows, setRows] = useState<TcssHistRow[] | 'error' | null>(null);
  useEffect(() => { let alive = true; setRows(null); tcdcHistory(tab).then(r => { if (alive) setRows(r); }).catch(() => { if (alive) setRows('error'); }); return () => { alive = false; }; }, [tab]);
  return <TcdcModal tall title="Lịch sử" onClose={onClose}>
    <div className="tcdc-tabs" role="tablist">{TABS.map(([id, label]) => <button key={id} type="button" role="tab" aria-selected={tab === id} onClick={() => { if (id !== tab) { setRows(null); setTab(id); } }}>{label}</button>)}</div>
    {rows === null ? <p className="tcdc-lead">Đang tải…</p> : rows === 'error' ? <p className="tcdc-lead">Không tải được lịch sử, hãy đóng rồi mở lại.</p> : !rows.length ? <p className="tcdc-lead">Chưa có lịch sử.</p>
      : <div className="tcdc-hist">{rows.map((r, i) => { const l = histLine(tab, r.data); return <article key={i}><img src={l.ui ? U(l.img) : Q(l.img)} alt="" loading="lazy"/><div><b>{l.title}</b><span>{l.text}</span></div><time dateTime={new Date(r.at).toISOString()}>{when(r.at)}</time></article>; })}</div>}
  </TcdcModal>;
}
