import { useEffect, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { mBp } from './CtpDraft';
import { players } from './game';
import TcdcModal from './TcdcModal';
import { TCDC_DAILY, TCDC_GIFTS, TCDC_LEVELS, TCDC_MILESTONES, TCDC_RING, TCDC_ROUND, TCDC_SHOP, TCDC_STAGE } from './tcdc-prizes';
import type { TcdcGift } from './tcdc-prizes';
import { tcdcHistory } from './wallet';
import type { TcdcPending, TcdcResult, TcdcShot, TcdcState, TcssHistKind, TcssHistRow } from './wallet-state';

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

export const shotGift = (x: TcdcShot): Tile => x.jackpot
  ? { name: `${x.jackpot === 'special' ? 'Giải đặc biệt' : 'Giải mini'} · ${fmt('fc' in x.reward ? x.reward.fc : 0)} FC`, img: x.jackpot === 'special' ? 'jp' : 'mini' }
  : TCDC_RING[x.lv - 1][x.slot];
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

// Quà trao kèm một lệnh: quà lên cấp, mốc tự nhận, quà hằng ngày của ngày trước.
export const extraTiles = (r: Pick<TcdcResult, 'stages' | 'auto' | 'daily'>): (Tile & { lv?: number })[] => [
  ...(r.stages ?? []).flatMap(s => { const g = TCDC_STAGE.find(x => x.level === s.level); return g ? [{ ...g, lv: s.level, tag: 'Lên cấp' }] : []; }),
  ...(r.auto ?? []).flatMap(a => { const g = TCDC_MILESTONES.find(m => m.points === a.points)?.options[0]; return g ? [{ ...g, n: a.times, tag: `Mốc ${fmt(a.points)} điểm` }] : []; }),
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
export function ResultDialog({ shown, onClose }: { shown: Shown; onClose: () => void }) {
  const wins: Win[] = shown.shots ? sumWins(shown.shots) : shown.tiles ?? [], one = wins.length === 1 && !shown.extra.length && !shown.level;
  return <TcdcModal small={one} tall title="Chúc mừng" onClose={onClose}><div className={`tcdc-wins${one ? ' is-one' : ''}`}>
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

export function StageDialog({ level, onClose }: { level: number; onClose: () => void }) {
  return <TcdcModal tall title="Quà các tầng" onClose={onClose}>
    <p className="tcdc-lead">Lần đầu đạt mỗi cấp, quà của cấp đó tự vào kho.</p>
    <Tiles className="is-wide" items={TCDC_STAGE.map(g => ({ ...g, tag: g.level <= level ? `Cấp ${g.level} · đã nhận` : `Cấp ${g.level} · cần ${fmt(TCDC_LEVELS[g.level - 1])} điểm` }))}/>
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

// Vòng quay đặc biệt: bảng 10 ô (ô 0 ở đỉnh, thuận chiều kim đồng hồ mỗi ô 36°), kim ở giữa quay tới ô máy chủ trả.
export const TCDC_WHEEL = { every: 5, goals: 10, bonus: 1 } as const;
export function WheelDialog({ st, busy, rot, spinning, hits, onClaim, onSpin, onClose }: { st: TcdcState; busy: boolean; rot: number; spinning: boolean; hits: number[]; onClaim: (goal: number) => void; onSpin: (n: number) => void; onClose: () => void }) {
  const left = Math.max(0, st.wheel.earned - st.wheel.used), max = TCDC_WHEEL.every * TCDC_WHEEL.goals, lock = busy || spinning;
  return <TcdcModal tall title="Vòng quay đặc biệt" onClose={onClose}>
    <div className="tcdc-wheel-view">
      <div className="tcdc-goals">
        <p>Cứ 5 lượt chơi bằng FC mở 1 mốc, bấm hộp quà để nhận lượt quay. Mốc 50 nhận 2 lượt.</p>
        <p><b>ĐÃ CHƠI {Math.min(st.paidPlays, max)}/{max}</b></p>
        <ol>{Array.from({ length: TCDC_WHEEL.goals }, (_, i) => i + 1).map(g => { const on = g <= st.wheel.reached, got = st.wheel.claimed.includes(g), ready = on && !got;
          return <li key={g}><button type="button" className={`${ready ? 'is-ready' : ''}${got ? ' is-got' : ''}`} disabled={!ready || lock} onClick={() => onClaim(g)} style={{ backgroundImage: `url(${U(on ? 'item-accumulate-active' : 'item-accumulate')})` }}>
            <b>{g * TCDC_WHEEL.every} LƯỢT</b><img src={U('gift-xmas')} alt=""/>{g === TCDC_WHEEL.goals && <em>x2</em>}<small>{got ? 'ĐÃ NHẬN' : on ? 'BẤM NHẬN' : 'CHƯA MỞ'}</small></button></li>; })}</ol>
        <div className="tcdc-acts"><p>LƯỢT QUAY: <b>{left}</b></p><Btn disabled={lock || left < 1} onClick={() => onSpin(1)}>QUAY 1 LẦN</Btn>{left > 1 && <Btn disabled={lock} onClick={() => onSpin(left)}>QUAY {left} LẦN</Btn>}</div>
      </div>
      <div className="tcdc-disc" style={{ backgroundImage: `url(${U('wheel')})` }}>
        {TCDC_GIFTS.map((g, k) => <span key={k} className={!spinning && hits.includes(k) ? 'is-hit' : ''} style={{ '--a': `${k * 36}deg` } as CSSProperties} title={g.name}><img src={Q(g.img)} alt={g.name}/></span>)}
        <img className="tcdc-needle" src={U('needle')} alt="" style={{ rotate: `${rot}deg`, transitionDuration: spinning ? undefined : '0s' }}/>
        <button type="button" disabled={lock || left < 1} onClick={() => onSpin(1)}>QUAY</button>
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
  return { title: `Mốc ${fmt(row.points)} điểm`, text: picks.map(([k, c]) => options[k].name + (c > 1 ? ` x ${c}` : '')).join(', '), img: options[picks[0][0]].img };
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
