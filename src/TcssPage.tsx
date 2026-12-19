import { useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { LogOut, X } from 'lucide-react';
import TcssAccum, { Bundle, TcssPrize, TcssTipLayer, tcssMsAvail, tcssMsOptions, tcssRewardName } from './TcssAccum';
import TcssPick from './TcssPick';
import TcssRace from './TcssRace';
import TcssWheel from './TcssWheel';
import { players, type Card } from './game';
import { mBp } from './CtpDraft';
import TcssGuide, { TcssDraftRules } from './TcssGuide';
import { TCSS_GIFTS, TCSS_TIERS, type TcssItem, type TcssReward } from './tcss-prizes';
import { fetchJackpot, fetchTcssRace, tcssChoose, tcssClaim, tcssClaimMany, tcssDraft, tcssHistory, tcssMission, tcssPlay, tcssShop, tcssState, tcssWheel, tcssWheelClaim } from './wallet';
import type { ServerJackpot, ServerJackpotWin, TcssRace as TcssRaceData, TcssHistKind, TcssHistRow, TcssPed, TcssAuto, TcssServerReward, TcssShot, TcssState, Wallet } from './wallet-state';
import type { ServerRecord } from './inventory-sync';
import './tcss.css';

// Sự kiện Tuyển chọn siêu sao (người dùng 2026-12-18: "ẩn sự kiện bi lắc rồi khởi tạo sự kiện tuyển chọn siêu sao với các hình nền này trước").
// 4 ảnh nền (public/assets/tcss/bg-1..4.webp) xếp từ trên xuống theo thứ tự gửi:
//  1. stage  1920 × 1080 — sân khấu 7 bệ màu có bóng cầu thủ (cắt bớt 17 px đỉnh để màn đầu thấy trọn bảng chơi),
//  2. emblem 1920 × 1027 — nối tiếp ảnh 1, 3. texture 1920 × 2741, 4. hall 1920 × 1312.
// Phần đầu trang dựng theo ảnh mẫu người dùng gửi (cùng ngày, "Hãy điều chỉnh giao diện đầu trang như mẫu"): mẫu khớp ảnh nền 1 với
// x nền = 1,008 · x mẫu + 2, y nền = 1,008 · y mẫu + 85 → .tcss-ui đặt ở (2, 85) px nền, --s = 1 px ảnh mẫu, mọi toạ độ dưới đây là px ảnh mẫu 1883 × 907.
// Chi tiết giao diện (bệ, nút, khung…) là ảnh người dùng gửi: public/assets/tcss/ui/*.webp.
// Máy chủ: supabase/migrations/202612180005_fco_tcss.sql (người dùng 2026-12-18 "Nối máy chủ cho sự kiện tuyển chọn siêu sao") — mọi lượt chơi,
// quà, điểm, vật phẩm, vòng quay và tuyển chọn do máy chủ quyết; trang chỉ hiển thị. run = App.runTcss (cập nhật ví + kho máy chủ, báo lỗi).
// Không có run (trang xem thử offline) thì số liệu để 0, các nút chỉ báo chưa nối máy chủ.
export const TCSS_LAYERS = [
  { id: 'stage', file: 'bg-1.webp', h: 1080, crop: 17 },
  { id: 'emblem', file: 'bg-2.webp', h: 1027, crop: 0 },
  { id: 'texture', file: 'bg-3.webp', h: 2741, crop: 0 },
  { id: 'hall', file: 'bg-4.webp', h: 1312, crop: 0 },
] as const;
const A = (file: string) => `${import.meta.env.BASE_URL}assets/tcss/${file}`;
const U = (file: string) => A(`ui/${file}.webp`);
// Toạ độ px trên ảnh nền → vị trí trong .tcss-canvas.
export const tcssPx = (x: number, y: number): CSSProperties => ({ left: `calc(var(--u) * ${x})`, top: `calc(var(--u) * ${y})` });
// Hộp theo px ảnh mẫu (trong .tcss-ui).
const s = (v: number) => `calc(var(--s) * ${v})`;
const box = (x: number, y: number, w?: number, h?: number): CSSProperties => ({ left: s(x), top: s(y), ...(w != null && { width: s(w) }), ...(h != null && { height: s(h) }) });

// 7 bệ: tâm nhãn điểm theo ảnh mẫu; bệ đỏ (100 điểm) không có quà quanh.
export const TCSS_PEDESTALS = [
  { id: 'yellow', points: 20, x: 642, y: 275, glow: '#ffd23a' },
  { id: 'red', points: 100, x: 905, y: 325, glow: '#ff3b3b' },
  { id: 'green', points: 10, x: 1170, y: 275, glow: '#43f05a' },
  { id: 'blue', points: 6, x: 373, y: 488, glow: '#5b7bff' },
  { id: 'orange', points: 3, x: 642, y: 585, glow: '#ff8a1f' },
  { id: 'cyan', points: 2, x: 1170, y: 585, glow: '#2fe6f0' },
  { id: 'pink', points: 1, x: 1437, y: 488, glow: '#ff3fd2' },
] as const;
// Chú thích khi rê chuột vào Thẻ cơ hội / Thẻ khí vận (nguyên văn ảnh người dùng gửi 2026-12-18).
const BOOST_TIPS: Record<'star' | 'heart', { title: string; lines: string[] }> = {
  star: { title: 'Thẻ cơ hội', lines: [
    'Nhận ở mốc quà tích lũy 250 điểm. Khi dùng thẻ này hệ thống sẽ quay cho bạn 2 lần và bạn có thể Chọn xem mình thích quà ở lần quay nào. Ví dụ: Nếu bạn quay 50 lượt, hệ thống sẽ cho bạn xem Bộ quà A và Bộ quà B. Mỗi bộ 50 món. Bạn sẽ được lựa chọn 1 trong 2 bộ quà',
    'Mẹo: Dùng cùng lúc thẻ Cơ Hội + Khí Vận để loại bỏ 2 các quà không thích và chọn đúng bộ quà bạn muốn nhận!'] },
  heart: { title: 'Thẻ khí vận', lines: [
    'Nhận ở mốc quà tích lũy 550 điểm. Khi dùng thẻ này bạn sẽ được bỏ ra 2 màu (bộ quà) mà bạn không thích cho lượt quay kế tiếp',
    'Ví dụ: Nếu bạn chọn bỏ các quà ở 2 màu (Hồng, Xanh Dương Đậm) thì khi bạn quay hệ thống chỉ quay ra quà ở các màu còn lại (Xanh lá, Cam, Vàng, Xanh dương nhạt).',
    'Mẹo: Dùng cùng lúc thẻ Cơ Hội + Khí Vận để loại bỏ 2 loại quà không thích và được chọn đúng bộ quà bạn muốn nhận!'] },
};
// 6 ô quà quanh mỗi bệ (tâm ô so với tâm nhãn), ô 48 × 76.
const CARD_SLOTS = [[-45, -222], [45, -222], [-84, -140], [84, -140], [-69, -60], [69, -60]] as const;
// Giá chơi (ảnh mẫu + hướng dẫn người dùng gửi 2026-12-18): lượt chơi đầu tiên 10 FC, sau đó 1 lượt 20 FC, 10 lượt 190, 50 lượt 900, 100 lượt 1.800.
// Chỉ chơi bằng FC (người dùng "bỏ MC"). Lượt miễn phí: thắng 1 trận GLXH / ngày = 1 lượt; cứ 5 lượt trả FC = 1 lượt Vòng quay đặc biệt (tối đa 10 mốc).
// Phải khớp fco_tcss_rules() của máy chủ.
export const TCSS_COST = { first: 10, 1: 20, 10: 190, 50: 900, 100: 1800 } as const;

const fmt = (n: number) => n.toLocaleString('vi-VN');
type PedId = (typeof TCSS_PEDESTALS)[number]['id'];
// Hiệu ứng lượt chơi (người dùng 2026-12-19): bấm chơi → bóng bay vụt lên; có kết quả → nhiều tia sét đánh xuống bệ (màu) trúng, xong mới hiện bảng kết quả.
// Tia sét là đường gấp khúc ngẫu nhiên (toạ độ px ảnh mẫu trong .tcss-ui) từ trên cao xuống tâm bệ; mỗi bệ trúng 3 tia + 1 nhánh rẽ.
type Bolt = { points: string; branch: string; glow: string; delay: number };
const FLY_MIN_MS = 480, STRIKE_MS = 1250;
const sleep = (ms: number) => new Promise<void>(r => window.setTimeout(r, ms));
function makeBolts(peds: PedId[]): Bolt[] {
  const rnd = (a: number, b: number) => a + Math.random() * (b - a);
  return peds.flatMap((id, n) => {
    const p = TCSS_PEDESTALS.find(q => q.id === id)!;
    return [-1, 0, 1].map((side, k) => {
      const x0 = p.x + side * 70 + rnd(-30, 30), y0 = -140, x1 = p.x + side * 22 + rnd(-8, 8), y1 = p.y - 8, steps = 9;
      const pts: [number, number][] = Array.from({ length: steps + 1 }, (_, i) => {
        const t = i / steps, jit = i === 0 || i === steps ? 0 : rnd(-26, 26);
        return [x0 + (x1 - x0) * t + jit, y0 + (y1 - y0) * t];
      });
      const [bx, by] = pts[4], dir = side || (Math.random() < .5 ? -1 : 1);
      const branch = [[bx, by], [bx + dir * rnd(24, 40), by + rnd(30, 45)], [bx + dir * rnd(45, 70), by + rnd(70, 95)], [bx + dir * rnd(60, 95), by + rnd(105, 135)]];
      return { points: pts.map(q => q.join(',')).join(' '), branch: branch.map(q => q.join(',')).join(' '), glow: p.glow, delay: n * .06 + k * .14 };
    });
  });
}
const pedOf = (id: string) => TCSS_PEDESTALS.find(p => p.id === id) ?? TCSS_PEDESTALS[0];

// Quà máy chủ ({pack,count} / {bp} / {fc} / {item,count}) → quà hiển thị (TcssPrize) + số lượng.
const toPrize = (r: TcssServerReward): TcssReward => 'pack' in r ? { pack: r.pack } : 'bp' in r ? { bp: r.bp } : 'fc' in r ? { fc: r.fc } : { item: r.item };
const countOf = (r: TcssServerReward) => 'count' in r ? r.count : 1;
const rewardText = (r: TcssServerReward) => tcssRewardName(toPrize(r)) + (countOf(r) > 1 ? ` x ${countOf(r)}` : '');
// Gộp quà nhiều lượt: vật phẩm, gói (theo mã), FC, BP.
function sumRewards(list: TcssServerReward[]): { r: TcssReward; n: number }[] {
  const packs = new Map<string, number>(), items = new Map<TcssItem, number>();
  let bp = 0, fc = 0;
  for (const r of list) {
    if ('pack' in r) packs.set(r.pack, (packs.get(r.pack) ?? 0) + (r.count ?? 1));
    else if ('bp' in r) bp += r.bp;
    else if ('fc' in r) fc += r.fc;
    else items.set(r.item, (items.get(r.item) ?? 0) + (r.count ?? 1));
  }
  return [...[...items].map(([item, n]) => ({ r: { item } as TcssReward, n })), ...[...packs].map(([pack, n]) => ({ r: { pack } as TcssReward, n })),
    ...(fc ? [{ r: { fc } as TcssReward, n: 1 }] : []), ...(bp ? [{ r: { bp } as TcssReward, n: 1 }] : [])];
}

function Radio({ on, label, onPick, className }: { on: boolean; label: ReactNode; onPick: () => void; className?: string }) {
  return <button type="button" role="radio" aria-checked={on} className={`tcss-radio${className ? ` ${className}` : ''}`} onClick={onPick}>
    <img src={U(on ? 'radio-b' : 'radio-a')} alt="" draggable={false}/><span>{label}</span>
  </button>;
}

// Hộp thoại (Hướng dẫn / Lịch sử / Kết quả…): khung theo ảnh mẫu Lịch sử — nền nâu → cam, viền kem, tiêu đề lớn canh giữa.
// Gắn thẳng vào body (createPortal) để không phụ thuộc trang (.tcss-page có container-type); vụ khung lệch (người dùng 2026-12-18) do lưới
// của nền mờ — xem .tcss-dialog-backdrop trong tcss.css.
function TcssDialog({ title, onClose, children, wide, cls }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean; cls?: string }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return createPortal(<div className="tcss-dialog-backdrop" onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
    <section className={`tcss-dialog${wide ? ' is-wide' : ''}${cls ? ` ${cls}` : ''}`} role="dialog" aria-modal="true" aria-label={title}>
      <header><h2>{title}</h2><button type="button" onClick={onClose} aria-label="Đóng"><X aria-hidden="true"/></button></header>
      <div className="tcss-dialog-body">{children}</div>
    </section>
  </div>, document.body);
}

const RewardGrid = ({ list }: { list: TcssServerReward[] }) => {
  const sum = sumRewards(list);
  return sum.length ? <ul className="tcss-rgrid">{sum.map(({ r, n }, k) => <li key={k}><span className="tcss-rcard"><TcssPrize r={r}/>{n > 1 && <b>x{fmt(n)}</b>}</span><small>{tcssRewardName(r)}</small></li>)}</ul>
    : <p className="tcss-empty">Không có quà.</p>;
};
const ballBonus = (s: TcssShot) => s.jackpot === 'special' ? 'GIẢI ĐẶC BIỆT' : s.jackpot === 'mini' ? 'GIẢI MINI' : s.ball === 'x2' ? 'X2' : s.ball === 'free' ? '+1 LƯỢT MIỄN PHÍ' : '';

// Kết quả lượt chơi theo ảnh mẫu người dùng 2026-12-18 ("bảng kết quả lượt quay"): CHÚC MỪNG · BẠN ĐÃ NHẬN ĐƯỢC, mỗi lượt 1 khung viền kem —
// bóng (màu bệ trúng, như Lịch sử) · bệ điểm · thẻ quà · số quà gạch chân + giờ. Nhiều lượt: khung nhỏ 2 cột, thêm dòng tổng điểm và tổng quà.
const resTime = (ms: number) => { const d = new Date(ms); return `${pad(d.getHours())}:${pad(d.getMinutes())}, ${pad(d.getDate())}-${pad(d.getMonth() + 1)}-${d.getFullYear()}`; };
function ShotRow({ x, at }: { x: TcssShot; at: number }) {
  const ped = pedOf(x.ped), bonus = ballBonus(x), fc = 'fc' in x.reward ? x.reward.fc : 0;
  const label = x.jackpot ? `${x.jackpot === 'special' ? 'Giải đặc biệt' : 'Giải mini đặc biệt'} · ${fc > 0 ? `${fmt(fc)} FC` : 'FC theo quỹ lúc chọn bộ'}` : rewardText(x.reward);
  return <li className="tcss-res-row">
    <span className="tcss-hball" style={{ '--c': ped.glow } as CSSProperties}><img src={U(`ball-${ped.id}`)} alt="" draggable={false}/>{bonus && <b>{bonus}</b>}</span>
    <span className="tcss-hped"><img src={U(`ped-${ped.id}`)} alt="" draggable={false}/><b>{x.points} ĐIỂM</b></span>
    <span className="tcss-res-card"><TcssPrize r={toPrize(x.reward)}/></span>
    <span className="tcss-res-info"><b>{label}</b><time dateTime={new Date(at).toISOString()}>{resTime(at)}</time></span>
  </li>;
}
function TcssShots({ shots, at }: { shots: TcssShot[]; at: number }) {
  const pts = shots.reduce((a, x) => a + x.points, 0), free = shots.filter(x => x.ball === 'free').length, x2 = shots.filter(x => x.ball === 'x2').length;
  const many = shots.length > 1;
  return <>
    {many && <p className="tcss-res-sum">{shots.length} LƯỢT · +{fmt(pts)} ĐIỂM{free ? ` · +${free} LƯỢT MIỄN PHÍ` : ''}{x2 ? ` · ${x2} BÓNG X2` : ''}</p>}
    <ul className={`tcss-res-list${many ? ' is-many' : ''}`}>{shots.map((x, k) => <ShotRow key={k} x={x} at={at}/>)}</ul>
    {shots.length > 10 && <><h3 className="tcss-res-head">Tổng quà</h3><RewardGrid list={shots.map(x => x.reward)}/></>}
  </>;
}

// Lịch sử (ảnh mẫu người dùng 2026-12-18): 4 tab, dữ liệu fco_tcss_history (50 dòng mới nhất mỗi loại).
// "khi trúng ô quà màu nào thì màu của bóng sẽ theo màu đó": bóng theo màu bệ trúng — ảnh ui/ball-<màu>.webp.
const HIST_TABS = [['got', 'Quà nhận được'], ['accum', 'Quà tích lũy'], ['pick', 'Chọn cầu thủ'], ['wheel', 'Quà vòng quay đặc biệt']] as const;
// Dữ liệu mẫu chỉ cho trang xem thử offline.
const DEMO_HIST: TcssHistRow[] = [
  { at: Date.parse('2026-12-18T13:42:13'), data: { ped: 'orange', slot: 2, ball: 'free', points: 3, reward: { bp: 150_000_000 } } },
  { at: Date.parse('2026-12-18T12:58:35'), data: { ped: 'cyan', slot: 0, ball: 'normal', points: 2, reward: { bp: 35_000_000 } } },
];
const pad = (n: number) => String(n).padStart(2, '0');
const histTime = (ms: number) => { const d = new Date(ms); return `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())} - ${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`; };

function HistRow({ kind, row }: { kind: TcssHistKind; row: TcssHistRow }) {
  const time = <time dateTime={new Date(row.at).toISOString()}>{histTime(row.at)}</time>;
  if (kind === 'got') {
    const x = row.data as unknown as TcssShot, ped = pedOf(x.ped), bonus = ballBonus(x);
    return <li className="tcss-hrow">
      <span className="tcss-hball" style={{ '--c': ped.glow } as CSSProperties}><img src={U(`ball-${ped.id}`)} alt="" draggable={false}/>{bonus && <b>{bonus}</b>}</span>
      <span className="tcss-hped"><img src={U(`ped-${ped.id}`)} alt="" draggable={false}/><b>{x.points} ĐIỂM</b></span>
      <span className="tcss-hcard"><TcssPrize r={toPrize(x.reward)}/></span>
      <span className="tcss-hinfo"><b>{rewardText(x.reward)}</b>{time}<span>Đã gửi</span></span>
    </li>;
  }
  if (kind === 'pick') {
    const d = row.data as { playerId: number; level: number; total: number; size: number }, p = players.find(q => q.id === d.playerId);
    return <li className="tcss-hrow">
      <span className="tcss-hcard is-crest"><img src={U('crest')} alt="" draggable={false}/></span>
      <span className="tcss-hinfo"><b>{p?.name ?? `#${d.playerId}`} +{d.level}</b>{time}<span>Chọn từ {d.size} cầu thủ · tổng {mBp(d.total)} BP</span></span>
    </li>;
  }
  const d = row.data as { points?: number; shop?: number; times?: number; rewards?: TcssServerReward[] }, rewards = d.rewards ?? [];
  const title = kind === 'wheel' ? `Vòng quay đặc biệt x ${rewards.length}` : d.shop != null ? `Shop · mốc ${fmt(d.points ?? 0)} điểm` : `Mốc ${fmt(d.points ?? 0)} điểm${(d.times ?? 1) > 1 ? ` x ${d.times}` : ''}`;
  return <li className="tcss-hrow">
    <span className="tcss-hcard">{rewards[0] && <TcssPrize r={toPrize(rewards[0])}/>}</span>
    <span className="tcss-hinfo"><b>{title}</b>{time}<span className="tcss-hlist-txt">{sumRewards(rewards).map(({ r, n }) => tcssRewardName(r) + (n > 1 ? ` x ${n}` : '')).join(', ')}</span></span>
  </li>;
}

function TcssHistory({ live, demo }: { live: boolean; demo: boolean }) {
  const [tab, setTab] = useState<TcssHistKind>('got');
  const [rows, setRows] = useState<TcssHistRow[] | null>(null);
  useEffect(() => {
    let alive = true;
    setRows(null);
    if (!live) { setRows(demo && tab === 'got' ? DEMO_HIST : []); return; }
    tcssHistory(tab).then(r => { if (alive) setRows(r); }).catch(() => { if (alive) setRows([]); });
    return () => { alive = false; };
  }, [tab, live, demo]);
  return <>
    <div className="tcss-htabs" role="tablist">
      {HIST_TABS.map(([id, label]) => <button key={id} type="button" role="tab" aria-selected={tab === id} className={tab === id ? 'is-on' : undefined} onClick={() => setTab(id)}>{label}</button>)}
    </div>
    {!live && demo && rows?.length ? <p className="tcss-hdemo">Dữ liệu mẫu · bản xem thử</p> : null}
    {rows == null ? <p className="tcss-empty">Đang tải…</p> : rows.length ? <ul className="tcss-hlist">{rows.map((r, k) => <HistRow key={k} kind={tab} row={r}/>)}</ul>
      : <p className="tcss-empty">Chưa có lịch sử.</p>}
  </>;
}

// Chọn nhanh quà mốc: từ 2 lượt, tối đa 100 lượt mỗi lần (giới hạn của fco_tcss_claim_many).
const MS_QUICK_MIN = 2, MS_QUICK_MAX = 100;
// Dùng nhanh lượt miễn phí (người dùng 2026-12-19; máy chủ 202612190002_fco_tcss_free_quick.sql): từ 2 lượt, tối đa 100 lượt mỗi lần.
const FREE_QUICK_MIN = 2, FREE_QUICK_MAX = 100;
type Shown = { sub: string; at: number; shots?: TcssShot[]; rewards?: TcssServerReward[]; auto?: TcssAuto[] };
type Panel = 'guide' | 'history' | 'pick' | 'wheel' | 'choose' | 'result' | 'ms' | 'none' | 'free' | 'mission' | null;
type Out = { state: TcssState; jackpot?: ServerJackpot; wallet?: Wallet; save?: ServerRecord | null };
export type TcssRun = <T extends { wallet?: Wallet; save?: ServerRecord | null }>(task: () => Promise<T>) => Promise<T | null>;
// fc: số FC đang có (ví), hiện ở ô dưới "Chơi bằng FC".
type Props = { preview: boolean; name: string; fc?: number; run?: TcssRun; renderCard?: (card: Card) => ReactNode; onExit: () => void };

export default function TcssPage({ preview, name, fc = 0, run, renderCard, onExit }: Props) {
  const live = !!run;
  const [panel, setPanel] = useState<Panel>(null);
  const [st, setSt] = useState<TcssState | null>(null);
  const [jp, setJp] = useState<ServerJackpot | null>(null);
  const [busy, setBusy] = useState(false);
  const [warn, setWarn] = useState('');
  const [shown, setShown] = useState<Shown | null>(null);
  const [hits, setHits] = useState<number[]>([]);
  // Vòng quay: kim (độ, chỉ tăng) + đang quay; kết quả quay hiện đè lên hộp Vòng quay (resOver) để quay tiếp không phải mở lại.
  const [rot, setRot] = useState(0);
  const [spinning, setSpinning] = useState(false);
  const [resOver, setResOver] = useState(false);
  const [useStar, setUseStar] = useState(false);
  const [useHeart, setUseHeart] = useState(false);
  const [skip, setSkip] = useState<PedId[]>([]);
  const [fx, setFx] = useState(true);
  // Mốc đang mở hộp chọn quà (chọn 1 trong N).
  const [msPick, setMsPick] = useState<number | null>(null);
  // Chọn nhanh: số lượt đặt cho từng phần quà của mốc đang mở (như Bi Lắc / Đường chuyền siêu sao).
  const [quick, setQuick] = useState<number[]>([]);
  // Số lượt miễn phí định dùng nhanh.
  const [freeQty, setFreeQty] = useState(0);
  // Hiệu ứng lượt chơi: bóng đang bay / sét đang đánh xuống các bệ trúng.
  const [fly, setFly] = useState(false);
  const [strike, setStrike] = useState<{ at: number; peds: PedId[]; bolts: Bolt[] } | null>(null);
  const animRef = useRef(false);
  // Đua top 2 đợt (202612190005_fco_tcss_race.sql): tải lúc mở trang + mỗi 60 giây (máy chủ chưa chạy migration thì không hiện bảng).
  const [race, setRace] = useState<TcssRaceData | null>(null);

  // Trạng thái + quỹ Giải đặc biệt lúc mở trang; quỹ chung với các sự kiện khác nên cập nhật lại mỗi 15 giây.
  // run (App.runTcss) đổi mỗi lần App vẽ lại: giữ trong ref để load không chạy lại liên tục.
  const runRef = useRef(run); runRef.current = run;
  const load = useCallback(async () => {
    if (!live) return;
    try {
      const r = await tcssState(); setSt(r.state); setJp(r.jackpot);
      // Vừa tự nhận quà mốc ≤ 80 điểm đạt từ trước: cập nhật ví + kho như các lệnh khác.
      if (r.wallet && runRef.current) await runRef.current(async () => r);
    } catch { /* máy chủ chưa có sự kiện: để số 0 */ }
  }, [live]);
  useEffect(() => { void load(); }, [load]);
  useEffect(() => {
    if (!live) return;
    const t = window.setInterval(() => { fetchJackpot().then(setJp).catch(() => {}); }, 15_000);
    return () => window.clearInterval(t);
  }, [live]);
  useEffect(() => {
    if (!live) return;
    const get = () => { fetchTcssRace().then(setRace).catch(() => {}); };
    get();
    const t = window.setInterval(get, 60_000);
    return () => window.clearInterval(t);
  }, [live, st?.points]); // điểm đổi (vừa chơi) thì tải lại bảng ngay
  // Còn bộ Thẻ cơ hội chưa chọn (vd. tải lại trang giữa chừng) → mở hộp chọn.
  useEffect(() => { if (st?.pending) setPanel(p => p ?? 'choose'); }, [st?.pending]);
  useEffect(() => { if (!warn) return; const t = window.setTimeout(() => setWarn(''), 6000); return () => window.clearTimeout(t); }, [warn]);

  const act = async <T extends Out>(task: () => Promise<T>): Promise<T | null> => {
    if (!run) { setWarn('Bản xem thử chưa nối máy chủ.'); return null; }
    if (busy) return null;
    setBusy(true); setWarn('');
    try {
      const out = await run(task);
      if (out) { setSt(out.state); if (out.jackpot) setJp(out.jackpot); } else void load();
      return out;
    } finally { setBusy(false); }
  };

  const cards = st?.cards ?? { chance: 0, luck: 0 };
  const freePlays = st?.free ?? 0, totalPoints = st?.points ?? 0, played = st?.paidPlays ?? 0;
  // Số trên nút Vòng quay: lượt đang có + lượt chờ nhận ở các mốc đã mở (mốc 10 = 2 lượt).
  const wheelOpen = st ? Array.from({ length: st.wheel.reached }, (_, i) => i + 1).filter(g => !st.wheel.claimed.includes(g)) : [];
  const wheelLeft = st ? Math.max(0, st.wheel.earned - st.wheel.used) + wheelOpen.length + (wheelOpen.includes(10) ? 1 : 0) : 0;

  // Bóng bay + sét: tắt khi TẮT HIỆU ỨNG hoặc máy giảm chuyển động; đang chạy hiệu ứng thì không nhận lượt mới.
  const animOn = () => fx && !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const strikeThen = async (shots: TcssShot[], t0: number) => {
    if (!animOn() || !shots.length) return;
    animRef.current = true;
    try {
      const wait = FLY_MIN_MS - (Date.now() - t0);
      if (wait > 0) await sleep(wait);
      const peds = [...new Set(shots.map(x => x.ped))].filter((id): id is PedId => TCSS_PEDESTALS.some(q => q.id === id));
      setStrike({ at: Date.now(), peds, bolts: makeBolts(peds) });
      await sleep(STRIKE_MS);
    } finally { setStrike(null); setFly(false); animRef.current = false; }
  };
  const play = async (count: number, free = false) => {
    if (animRef.current) return;
    if (st?.pending) { setPanel('choose'); return; }
    if (useStar && cards.chance < 1) { setWarn('Bạn không còn Thẻ cơ hội.'); return; }
    if (useHeart && cards.luck < 1) { setWarn('Bạn không còn Thẻ khí vận.'); return; }
    if (useHeart && skip.length !== 2) { setWarn('Thẻ khí vận: bấm vào 2 bệ muốn loại khỏi lượt chơi.'); return; }
    const t0 = Date.now();
    if (animOn()) setFly(true);
    const out = await act(() => tcssPlay(count, { free, chance: useStar, luck: useHeart ? skip : null }));
    if (!out) { setFly(false); return; }
    if (out.state.cards.chance < 1) setUseStar(false);
    if (out.state.cards.luck < 1) { setUseHeart(false); setSkip([]); }
    if (out.pending) { setFly(false); setPanel('choose'); return; }
    if (out.plays) { await strikeThen(out.plays, t0); setShown({ sub: `${count} lượt`, at: Date.now(), shots: out.plays, auto: out.auto }); setPanel('result'); }
    setFly(false);
  };
  const choose = async (set: number) => {
    if (animRef.current) return;
    const out = await act(() => tcssChoose(set));
    if (out?.plays) { setPanel(null); await strikeThen(out.plays, 0); setShown({ sub: `Thẻ cơ hội · bộ ${set + 1}`, at: Date.now(), shots: out.plays, auto: out.auto }); setPanel('result'); }
  };
  // Bấm NHẬN NHIỆM VỤ: nhận trên máy chủ rồi mở bảng "Nhiệm vụ hằng ngày" (ảnh mẫu người dùng 2026-12-19); đã nhận / đã xong thì chỉ mở bảng.
  const mission = async () => {
    if (st && !st.mission.accepted && !st.mission.done && !(await act(() => tcssMission()))) return;
    setPanel('mission');
  };
  const claim = async (points: number, option: number) => {
    const out = await act(() => tcssClaim(points, option));
    if (out?.rewards) { setShown({ sub: `Quà mốc ${fmt(points)} điểm`, at: Date.now(), rewards: out.rewards }); setPanel('result'); }
  };
  const claimMany = async (points: number, choices: number[]) => {
    const out = await act(() => tcssClaimMany(points, choices));
    if (out?.rewards) { setQuick([]); setShown({ sub: `Quà mốc ${fmt(points)} điểm · chọn nhanh ${choices.length} lượt`, at: Date.now(), rewards: out.rewards }); setPanel('result'); }
  };
  const shop = async (item: number) => {
    const out = await act(() => tcssShop(item));
    if (out?.rewards) { setShown({ sub: 'Shop quà tích lũy đặc biệt', at: Date.now(), rewards: out.rewards }); setPanel('result'); }
  };
  const spin = async (n: number) => {
    if (spinning) return;
    const out = await act(() => tcssWheel(n));
    if (!out?.slots?.length) return;
    const slots = out.slots, rewards = out.rewards ?? [], last = slots[slots.length - 1];
    const done = () => { setSpinning(false); setShown({ sub: `Vòng quay đặc biệt x ${n}`, at: Date.now(), rewards }); setResOver(true); };
    setHits(slots);
    if (!fx) { setRot(last * 36); done(); return; }
    // Kim quay 5 vòng rồi dừng ở ô quà cuối cùng (ô k ở góc k · 36°).
    setSpinning(true);
    setRot(r => r + 360 * 5 + ((last * 36 - r % 360) + 360) % 360);
    window.setTimeout(done, 3300);
  };
  const wheelClaim = (goal: number) => void act(() => tcssWheelClaim(goal));
  const draft = (ids: number[]) => act(() => tcssDraft(ids));
  const toggleSkip = (id: PedId) => setSkip(l => l.includes(id) ? l.filter(x => x !== id) : [...l, id].slice(-2));

  // Tin trúng giải: lần trúng Giải đặc biệt / mini mới nhất trong quỹ chung (feed mới nhất trước).
  const feed: ServerJackpotWin[] = jp?.feed ?? [];
  const winners = (['special', 'mini'] as const).map(kind => feed.find(w => w.kind === kind) ?? null);
  const pot = jp?.pot ?? 0;
  const hint = useHeart ? `Thẻ khí vận: đã loại ${skip.length}/2 bệ — bấm vào bệ để chọn.` : '';

  return <section className={`workspace tcss-page${fx ? '' : ' tcss-nofx'}${useHeart ? ' is-luck' : ''}`} aria-label="Sự kiện Tuyển chọn siêu sao" aria-busy={busy}>
    <header className="tcss-bar">
      <h1 className="tcss-sr">Tuyển chọn siêu sao</h1>
      <button type="button" className="tcss-bar-tab" aria-haspopup="dialog" onClick={() => setPanel('guide')}>HƯỚNG DẪN</button>
      <button type="button" className="tcss-bar-tab" aria-haspopup="dialog" onClick={() => setPanel('history')}>LỊCH SỬ</button>
      {preview && <span className="tcss-bar-note">Đang dựng · chỉ bản chạy thử</span>}
      <span className="tcss-bar-user">Hi <b>{name}</b></span>
      <button type="button" className="tcss-bar-exit" onClick={onExit} aria-label="Thoát sự kiện, về trang chủ" title="Thoát · về trang chủ"><LogOut aria-hidden="true"/></button>
    </header>
    {TCSS_LAYERS.map((layer, i) => <div key={layer.id} className={`tcss-row tcss-${layer.id}`} style={{ '--h': layer.h - layer.crop } as CSSProperties}>
      <i className="tcss-fill" aria-hidden="true" style={{ backgroundImage: `url(${A(layer.file)})` }}/>
      <div className="tcss-canvas" style={{ '--h': layer.h, top: `calc(var(--u) * ${-layer.crop})` } as CSSProperties}>
        <img className="tcss-bg" src={A(layer.file)} alt="" draggable={false} loading={i ? 'lazy' : 'eager'} decoding="async"/>
        {layer.id === 'stage' && <div className="tcss-ui">
          {/* Tin trúng giải */}
          {winners.map((w, k) => <div key={k} className="tcss-news" style={box(170, 23 + k * 77, 343, 67)}>
            <img src={U('gift')} alt="" draggable={false}/>
            <p>{w ? <>Chúc mừng HLV <b>{w.name}</b> đã<br/>trúng {k ? 'Giải mini' : 'Giải đặc biệt'} {fmt(w.amount)} FC</> : <>Chưa có HLV trúng<br/>{k ? 'Giải mini đặc biệt' : 'Giải đặc biệt'}</>}</p>
          </div>)}
          {/* Giải đặc biệt: cả quỹ chung; giải mini: 1/10 quỹ. */}
          <div className="tcss-jackpot" style={{ ...box(725, 23, 170, 49), backgroundImage: `url(${U('box-pill')})` }}><small>Giải đặc biệt</small><b>{fmt(pot)} FC</b></div>
          <div className="tcss-jackpot" style={{ ...box(907, 23, 170, 49), backgroundImage: `url(${U('box-pill')})` }}><small>Giải mini đặc biệt</small><b>{fmt(Math.floor(pot / 10))} FC</b></div>
          {/* Logo: bồng bềnh + vệt sáng lướt qua (vệt cắt theo hình logo bằng --mask) — hiệu ứng 2026-12-19. */}
          <div className="tcss-title" style={{ ...box(1295, 0, 385), '--mask': `url(${U('title')})` } as CSSProperties}>
            <img src={U('title')} alt="Tuyển chọn siêu sao 18.12 - 23.12" draggable={false}/>
          </div>
          <button type="button" className="tcss-wheel" style={box(1709, 336, 112, 113)} aria-label={`Vòng quay đặc biệt · ${wheelLeft} lượt`} aria-haspopup="dialog"
            onClick={() => { setHits([]); setPanel('wheel'); }}>
            <img src={U('wheel')} alt="" draggable={false}/>{wheelLeft > 0 && <b className="tcss-wheel-n">{wheelLeft}</b>}
          </button>
          {/* Bệ + ô quà */}
          {TCSS_PEDESTALS.map(p => { const off = skip.includes(p.id);
            return <div key={p.id} className={`tcss-ped tcss-ped-${p.id}${off ? ' is-skip' : ''}${strike?.peds.includes(p.id) ? ' is-struck' : ''}`} style={{ '--glow': p.glow } as CSSProperties}>
              {/* 6 ô quà của bậc ứng với bệ (src/tcss-prizes.ts TCSS_TIERS, danh-sach-qua.md); thiếu quà thì ô trống "?". */}
              {p.id !== 'red' && CARD_SLOTS.map(([dx, dy], k) => { const r = TCSS_TIERS.find(t => t.ped === p.id)?.rewards[k];
                return <span key={k} className={`tcss-slot${r ? ' has-prize' : ''}`} style={box(p.x + dx - 24, p.y + dy - 38, 48, 76)}>{r ? <TcssPrize r={r}/> : null}</span>; })}
              {/* Thẻ khí vận: bấm bệ để loại (2 bệ). */}
              <div className="tcss-ped-base" style={box(p.x - 65, p.y - 23, 130, 62)} {...(useHeart && { role: 'button', tabIndex: 0, 'aria-pressed': off,
                'aria-label': `Loại bệ ${p.points} điểm`, onClick: () => toggleSkip(p.id), onKeyDown: (e: React.KeyboardEvent) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggleSkip(p.id); } } })}>
                <img src={U(`ped-${p.id}`)} alt="" draggable={false}/>
                <b>{p.points} ĐIỂM</b>
                {off && <X className="tcss-ped-x" aria-hidden="true"/>}
              </div>
            </div>; })}
          {/* Dùng cho lần tiếp theo */}
          <div className="tcss-boost" style={box(245, 565, 318, 238)}>
            <h2 style={box(25, -20, 268, 33)}>Sử dụng cho lần tiếp theo</h2>
            {([['star', useStar, (v: boolean) => setUseStar(v), 'Thẻ cơ hội', cards.chance], ['heart', useHeart, (v: boolean) => { setUseHeart(v); if (!v) setSkip([]); }, 'Thẻ khí vận', cards.luck]] as const)
              .map(([id, on, set, label, qty], k) => <div key={id} className={`tcss-boost-item is-${id}${on ? ' is-on' : ''}`} style={box(32 + k * 142, 20, 111, 210)} role="radiogroup" aria-label={label}>
                <img src={U(`card-${id}`)} alt={label} draggable={false} tabIndex={0} aria-describedby={`tcss-tip-${id}`}/>
                <span className="tcss-tip" id={`tcss-tip-${id}`} role="tooltip"><b>{BOOST_TIPS[id].title}</b>{BOOST_TIPS[id].lines.map((l, i) => <span key={i}>{l}</span>)}</span>
                <span className="tcss-qty">SỐ LƯỢNG: {qty}</span>
                <Radio on={on} label="CÓ" onPick={() => { if (qty < 1) { setWarn(`Bạn chưa có ${label}.`); return; } set(true); }}/>
                <Radio on={!on} label="KHÔNG" onPick={() => set(false)}/>
              </div>)}
          </div>
          <img className="tcss-kicker" src={U('kicker')} alt="" draggable={false} style={box(614, 604, 172)}/>
          <img className={`tcss-ball${fly ? ' is-fly' : ''}`} src={U('ball')} alt="" draggable={false} style={box(785, 742, 49, 48)}/>
          {/* Sét đánh xuống bệ trúng (key đổi mỗi lần để chạy lại hoạt ảnh). */}
          {strike && <svg key={strike.at} className="tcss-strike" style={box(0, 0, 1883, 907)} viewBox="0 0 1883 907" aria-hidden="true">
            <defs><filter id="tcss-bolt-blur" x="-50%" y="-10%" width="200%" height="120%"><feGaussianBlur stdDeviation="5"/></filter></defs>
            {strike.peds.map(id => { const p = TCSS_PEDESTALS.find(q => q.id === id)!;
              return <ellipse key={id} className="tcss-strike-hit" cx={p.x} cy={p.y} rx="120" ry="46" fill={p.glow} filter="url(#tcss-bolt-blur)"/>; })}
            {strike.bolts.map((b, k) => <g key={k} className="tcss-bolt" style={{ animationDelay: `${b.delay}s` }}>
              <polyline points={b.points} stroke={b.glow} strokeWidth="16" opacity=".7" filter="url(#tcss-bolt-blur)"/>
              <polyline points={b.branch} stroke={b.glow} strokeWidth="9" opacity=".6" filter="url(#tcss-bolt-blur)"/>
              <polyline points={b.points} stroke="#fff" strokeWidth="4"/>
              <polyline points={b.branch} stroke="#fff" strokeWidth="2.2"/>
            </g>)}
          </svg>}
          <button type="button" className="tcss-fx" style={box(1491, 593)} aria-pressed={!fx} onClick={() => setFx(v => !v)}>
            <img src={U('eye')} alt="" draggable={false}/><span>{fx ? 'TẮT HIỆU ỨNG' : 'BẬT HIỆU ỨNG'}</span>
          </button>
          {/* Bảng chơi */}
          <div className="tcss-play" style={box(1027, 640, 630, 178)}>
            <div className="tcss-pay" style={box(16, 10, 132, 90)}>
              <b>CHƠI BẰNG</b>
              <span className="tcss-pay-fc"><img src={U('radio-b')} alt="" draggable={false}/>FC</span>
            </div>
            {/* Người dùng 2026-12-18: ô này hiện FC đang có (thay "1 lượt 20 FC"); số dài thì chữ nhỏ lại cho vừa ô. */}
            <div className={`tcss-rate${fmt(fc).length > 9 ? ' is-long' : ''}`} style={box(16, 110, 132, 50)}><small>FC ĐANG CÓ</small>{fmt(fc)} FC</div>
            {/* Chữ nhỏ (tcss-go-free) chỉ cho nhãn dài: LƯỢT ĐẦU 10 FC / CHƠI MIỄN PHÍ; "20 FC" cùng cỡ các nút khác. */}
            <button type="button" className={`tcss-go${freePlays || !played ? ' tcss-go-free' : ''}`} style={box(155, 15, 121, 70)} disabled={busy} onClick={() => void play(1, freePlays > 0)}>
              <img src={U('btn-1')} alt="" draggable={false}/><b>{freePlays ? 'CHƠI MIỄN PHÍ' : played ? `${TCSS_COST[1]} FC` : `LƯỢT ĐẦU ${TCSS_COST.first} FC`}</b></button>
            {([[10, 'btn-10', 283, 15], [50, 'btn-50', 155, 90], [100, 'btn-100', 283, 90]] as const).map(([n, img, x, y]) =>
              <button key={n} type="button" className="tcss-go" style={box(x, y, 121, 70)} disabled={busy} onClick={() => void play(n)} aria-label={`Chơi ${n} lượt · ${fmt(TCSS_COST[n])} FC`}>
                <img src={U(img)} alt="" draggable={false}/><b>{fmt(TCSS_COST[n])} FC</b></button>)}
            <button type="button" className={`tcss-mission${st?.mission.done ? ' is-done' : st?.mission.accepted ? ' is-on' : ''}`} style={{ ...box(410, 16, 204, 44), backgroundImage: `url(${U('btn-mission')})` }}
              disabled={busy} onClick={() => void mission()}>{st?.mission.done ? 'ĐÃ HOÀN THÀNH NHIỆM VỤ' : st?.mission.accepted ? 'ĐANG LÀM NHIỆM VỤ' : 'NHẬN NHIỆM VỤ'}</button>
            {/* Từ 2 lượt miễn phí: bấm ô này mở hộp Dùng nhanh (chọn số lượt dùng một lần). */}
            {freePlays >= FREE_QUICK_MIN
              ? <button type="button" className="tcss-stat is-btn" style={box(410, 66, 204, 45)} disabled={busy}
                  onClick={() => { setFreeQty(Math.min(freePlays, FREE_QUICK_MAX)); setPanel('free'); }} aria-label={`Dùng nhanh lượt miễn phí · đang có ${fmt(freePlays)} lượt`}>
                  <small>LƯỢT MIỄN PHÍ ĐANG CÓ:</small><b>{fmt(freePlays)}</b><i className="tcss-stat-quick">DÙNG NHANH</i></button>
              : <div className="tcss-stat" style={box(410, 66, 204, 45)}><small>LƯỢT MIỄN PHÍ ĐANG CÓ:</small><b>{fmt(freePlays)}</b></div>}
            <div className="tcss-stat tcss-stat-pts" style={box(410, 116, 204, 44)}><small>TỔNG ĐIỂM ĐANG CÓ:</small><b>{fmt(totalPoints)}</b></div>
          </div>
          {(warn || hint) && <p className="tcss-warn" style={box(1027, 634, 455)} role={warn ? 'alert' : 'status'}>{warn || hint}</p>}
        </div>}
        {/* Tầng sảnh: Tuyển chọn siêu sao (src/TcssPick.tsx). */}
        {layer.id === 'hall' && <TcssPick badges={st?.badges ?? 0} opened={st?.draftOpened ?? 0} busy={busy} onDraft={live ? draft : undefined}
          renderCard={renderCard} onDetail={() => setPanel('pick')}/>}
      </div>
    </div>)}
    {/* Quà tích lũy + Shop: đè lên tầng 2–3, bắt đầu dưới huy hiệu (y 300 của nền 2; nền 1 cao 1063 sau khi cắt). */}
    <TcssAccum st={st} busy={busy} top={1063 + 300} onClaim={(p, o) => void claim(p, o)} onOpen={p => { setMsPick(p); setQuick([]); setPanel('ms'); }} onNone={() => setPanel('none')} onShop={k => void shop(k)}/>
    {race && <TcssRace race={race}/>}
    <TcssTipLayer/>
    {panel === 'guide' && <TcssDialog title="Sự kiện Tuyển chọn siêu sao" onClose={() => setPanel(null)}>
      <TcssGuide cost={TCSS_COST}/>
    </TcssDialog>}
    {panel === 'pick' && <TcssDialog title="Tự chọn siêu sao" onClose={() => setPanel(null)}>
      <TcssDraftRules/>
    </TcssDialog>}
    {panel === 'history' && <TcssDialog title="Lịch sử" onClose={() => setPanel(null)}>
      <TcssHistory live={live} demo={preview}/>
    </TcssDialog>}
    {panel === 'wheel' && <TcssDialog title="Vòng quay đặc biệt" cls="is-wheel" onClose={() => setPanel(null)}>
      <TcssWheel st={st} busy={busy} spinning={spinning} rot={rot} hits={hits} onSpin={n => void spin(n)} onClaim={wheelClaim}/>
    </TcssDialog>}
    {panel === 'choose' && st?.pending && <TcssDialog title="Thẻ cơ hội · chọn 1 bộ" wide onClose={() => setPanel(null)}>
      <p className="tcss-res-note">Thẻ cơ hội quay 2 bộ kết quả cho {st.pending.count} lượt — chọn 1 bộ để nhận quà và điểm (đóng hộp này thì lần chơi sau sẽ hỏi lại).</p>
      <div className="tcss-choose">{st.pending.sets.map((set, k) => <section key={k}>
        <h3>BỘ {k + 1}</h3>
        <TcssShots shots={set} at={Date.now()}/>
        <div className="tcss-dlg-btns"><button type="button" disabled={busy} onClick={() => void choose(k)}>CHỌN BỘ {k + 1}</button></div>
      </section>)}</div>
    </TcssDialog>}
    {/* Chọn 1 trong N món quà của mốc (ảnh mẫu người dùng 2026-12-18): bộ quà, mô tả, nút CHỌN; hết lượt thì chỉ xem. */}
    {/* Chọn nhanh: còn từ 2 lượt thì mỗi phần quà có −/+/Tất cả để đặt số lượt, bấm NHẬN NHANH nhận một lần (tối đa 100 lượt). */}
    {panel === 'ms' && msPick !== null && (() => {
      const opts = tcssMsOptions(msPick), left = tcssMsAvail(st, msPick), quickMode = left >= MS_QUICK_MIN, cap = Math.min(left, MS_QUICK_MAX);
      const counts = opts.map((_, o) => quick[o] ?? 0), total = counts.reduce((n, c) => n + c, 0);
      const bump = (o: number, d: number) => { const others = total - counts[o]; setQuick(counts.map((c, k) => k === o ? Math.max(0, Math.min(c + d, cap - others)) : c)); };
      return <TcssDialog title={`Vui lòng chọn 1 trong ${opts.length} món quà bên dưới`} cls="is-mspick" onClose={() => setPanel(null)}>
        <p className="tcss-mspick-left">Số lần có thể chọn quà: {left}</p>
        {quickMode && <p className="tcss-mspick-note"><b>Chọn nhanh</b> · đã chọn <b>{total}</b> lượt{left > MS_QUICK_MAX ? ` (tối đa ${MS_QUICK_MAX} lượt mỗi lần)` : ''} — đặt số lượt cho từng phần quà rồi bấm Nhận nhanh.</p>}
        <div className="tcss-mspick">{opts.map((o, k) => <section key={k} className={quickMode && counts[k] > 0 ? 'is-on' : undefined}>
          <Bundle rewards={o}/>
          <p>{o.map(r => `${tcssRewardName(r)} x 1`).join(' & ')}</p>
          {quickMode
            ? <div className="tcss-mspick-qty" role="group" aria-label={`Số lượt chọn quà ${k + 1}`}>
                <button type="button" disabled={busy || !counts[k]} onClick={() => bump(k, -1)} aria-label="Bớt 1">−</button>
                <b>{counts[k]}</b>
                <button type="button" disabled={busy || total >= cap} onClick={() => bump(k, 1)} aria-label="Thêm 1">+</button>
                <button type="button" className="is-all" disabled={busy} onClick={() => setQuick(opts.map((_, j) => j === k ? cap : 0))}>Tất cả</button>
              </div>
            : <button type="button" className="tcss-mspick-go" disabled={busy || left < 1} onClick={() => void claim(msPick, k)}>CHỌN</button>}
        </section>)}</div>
        {quickMode && <div className="tcss-mspick-foot"><button type="button" className="tcss-mspick-go" disabled={busy || !total}
          onClick={() => void claimMany(msPick, counts.flatMap((n, o) => Array.from({ length: n }, () => o)))}>NHẬN NHANH{total ? ` ${total} LƯỢT` : ''}</button></div>}
      </TcssDialog>; })()}
    {/* Dùng nhanh lượt miễn phí: −10 / − / + / +10 / Tất cả rồi bấm Dùng; Thẻ cơ hội / khí vận đang bật áp dụng cho lần này. */}
    {panel === 'free' && (() => {
      const cap = Math.min(freePlays, FREE_QUICK_MAX), n = Math.max(1, Math.min(freeQty, cap)), set = (v: number) => setFreeQty(Math.max(1, Math.min(v, cap)));
      return <TcssDialog title="Dùng nhanh lượt miễn phí" cls="is-mspick is-freeq" onClose={() => setPanel(null)}>
        <p className="tcss-mspick-left">Lượt miễn phí đang có: {fmt(freePlays)}</p>
        <p className="tcss-mspick-note">Chọn số lượt muốn dùng một lần{freePlays > FREE_QUICK_MAX ? ` (tối đa ${FREE_QUICK_MAX} lượt mỗi lần)` : ''}.
          {useStar || useHeart ? ` Đang bật ${[useStar && 'Thẻ cơ hội', useHeart && 'Thẻ khí vận'].filter(Boolean).join(' + ')}: áp dụng cho lần dùng này.` : ''}</p>
        <div className="tcss-mspick-qty tcss-freeq-qty" role="group" aria-label="Số lượt miễn phí dùng">
          <button type="button" disabled={busy || n <= 1} onClick={() => set(n - 10)} aria-label="Bớt 10">−10</button>
          <button type="button" disabled={busy || n <= 1} onClick={() => set(n - 1)} aria-label="Bớt 1">−</button>
          <b>{n}</b>
          <button type="button" disabled={busy || n >= cap} onClick={() => set(n + 1)} aria-label="Thêm 1">+</button>
          <button type="button" disabled={busy || n >= cap} onClick={() => set(n + 10)} aria-label="Thêm 10">+10</button>
          <button type="button" className="is-all" disabled={busy || n >= cap} onClick={() => set(cap)}>Tất cả</button>
        </div>
        <div className="tcss-mspick-foot"><button type="button" className="tcss-mspick-go" disabled={busy || cap < 1}
          onClick={() => { setPanel(null); void play(n, true); }}>DÙNG {n} LƯỢT MIỄN PHÍ</button></div>
      </TcssDialog>; })()}
    {/* Nhiệm vụ hằng ngày (ảnh mẫu người dùng 2026-12-19): game chỉ có GLXH nên điều kiện là thắng 1 trận Xếp hạng giả lập. */}
    {panel === 'mission' && st && <TcssDialog title="Nhiệm vụ hằng ngày" cls="is-notice is-mission" onClose={() => setPanel(null)}>
      <p className="tcss-mission-text">Hoàn thành nhiệm vụ bên dưới để nhận được 10 lượt chơi miễn phí. Nhiệm vụ này sẽ được làm mới mỗi ngày</p>
      <p className="tcss-mission-task">Thắng 1 trận bất kỳ ở chế độ Xếp hạng giả lập (GLXH) ({st.mission.done ? 1 : 0}/1)</p>
      <div className="tcss-notice-btns"><button type="button" className={`tcss-notice-ok tcss-mission-status${st.mission.done ? ' is-done' : ''}`} autoFocus onClick={() => setPanel(null)}>
        TRẠNG THÁI: {st.mission.done ? 'ĐÃ HOÀN THÀNH' : 'CHƯA HOÀN THÀNH'}</button></div>
    </TcssDialog>}
    {/* Bấm quà không còn lượt nhận (ảnh mẫu người dùng 2026-12-18). */}
    {panel === 'none' && <TcssDialog title="Thông báo" cls="is-notice" onClose={() => setPanel(null)}>
      <p className="tcss-notice-text">Bạn không có lượt chọn quà này.</p>
      <div className="tcss-notice-btns"><button type="button" className="tcss-notice-ok" autoFocus onClick={() => setPanel(null)}>XÁC NHẬN</button></div>
    </TcssDialog>}
    {(panel === 'result' || resOver) && shown && <TcssDialog title="Chúc mừng" cls="is-result" onClose={() => { if (resOver) setResOver(false); else setPanel(null); }}>
      <p className="tcss-res-sub">Bạn đã nhận được</p>
      {shown.shots ? <TcssShots shots={shown.shots} at={shown.at}/> : <><p className="tcss-res-sum">{shown.sub}</p><RewardGrid list={shown.rewards ?? []}/></>}
      {shown.auto?.length ? <><h3 className="tcss-res-head">Quà tích lũy đã tự nhận · mốc {shown.auto.map(a => fmt(a.points)).join(', ')} điểm</h3><RewardGrid list={shown.auto.flatMap(a => a.rewards)}/></> : null}
    </TcssDialog>}
  </section>;
}
