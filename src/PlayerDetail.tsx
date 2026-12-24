import { useEffect, useMemo, useRef, useState } from 'react';
import { physicalOf } from './physical';
import { faceOf, personKey } from './portraits';
import { ovrStyle } from './ovr-color';
import type { ReactNode } from 'react';
import { ArrowLeftRight, Check, Star, X } from 'lucide-react';
import LevelPicker from './LevelPicker';
import { getPlayer, money, ovr, players, seasons } from './game';
import type { Card, Player } from './game';
import { seasonShort } from './badges';
import { LINEUP_BONUS, NOT_CLUBS, playerClubs, playerPositions, positionGroup, slotOvr } from './squad';
import { PRICE_EPOCH, PRICE_PERIOD_MS, formatMarketPrice, marketNow, priceAt } from './market';
import { summaryStats } from './player-stats';
import { playerDetailStats, positionDetailStats } from './player-detail-stats';
import { flagImageUrl } from './flags';
import { goldSlotOpen, goldSlotsFor, goldTraitIcon, goldTraitName, goldTraitOf } from './gold-traits';
import { careerOf } from './career';
import { clubFullName, clubFullNames } from './club-names';
import { emblemLogo } from './teamLogos';
import { baseTraitDesc, baseTraitIcon, baseTraitName, extraOf, traitLockIcon } from './player-extra';
import type { GoldSlot } from './gold-traits';
import GoldExtraPicker from './GoldExtraPicker';
import TraitPicker, { pickIcon, pickName } from './TraitPicker';
import { PICK_LEVEL, pickOpen } from './trait-picks';
import type { PickSlot } from './trait-picks';
import { SEASON_CODE } from './latest-season';
import './player-detail.css';
import './player-detail-fco.css';

// Tên mùa đầy đủ trong danh sách đổi mùa ở thanh tên (kiểu FC Online, người dùng 2026-11-25).
const SEASON_TITLES: Partial<Record<string, string>> = { origin: 'Number 7', stellar: '26 TOTS', eternal: 'ICON TM', prime: 'Infinite Prime', vietnam: 'Viet Nam', prm: 'Prime',
  mdl: 'Medalist', amb: 'FC Ambassador', wg: 'Warriors of Glory', gru: 'Greatest Runner-Ups', rtn: 'Returnees', dc: 'Decade', cc: 'Century Club', bld: 'Best Legends',
  wb: 'Wonderboys', spt: 'Spartan', bdo: 'Ballon d’Or', hw23: '23 Hard Worker', ep24: '24 Energetic Player', ptg: 'Path to Glory', le: 'Legend of Europa', hg: 'Home Grown',
  spl: 'Spotlight', ln: 'Legendary Numbers', fa: 'Free Agent', lol: 'Legend of the Loan', cap: 'Captain Class', boe21: 'Best of Europe 21', btb: 'Back to Back',
  ebs: 'European Best Stars', juventus: 'Ambassador Juventus', jnm: 'Journeyman', hr25: '25 Heroes', up26: '26 Up', live: 'Live', hr24: '24 Heroes',
  chelsea: 'Ambassador Chelsea FC', hr26: '26 Heroes', ld: 'Last Dance', ws: 'Winning Streak', el: 'Eternal Legends', tsubasa: 'Captain Tsubasa', ch: 'Continental Heroes',
  naruto: 'Naruto Shippuden', dcb: 'Dramatic Comebacks', tkl: 'Three Kingdoms Legend', dr: 'Derby Rivals', ts25: '25 Team of the Season', ty26: '26 Team of the Year', ml: 'Mythical Legend', my: 'Mythic', db: 'Dragon Ball', pxr: 'Phoenix Rising', ucl25: '25 UEFA Champions League', fac: 'Football Association Champions', ty26n: '26 TOTY Nominee', bluelock: 'Blue Lock' };
const seasonTitle = (tier: string) => SEASON_TITLES[tier] ?? seasons[tier as keyof typeof seasons] ?? tier;

// Thanh tên: bấm mở danh sách mọi mùa của cùng cầu thủ (cùng tên + quốc tịch), mùa mới trước; chọn để xem thông tin mùa đó (chỉ xem, thẻ thật không đổi).
function SeasonSwitch({ player, versions, onPick }: { player: Player; versions: Player[]; onPick: (id: number) => void }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); setOpen(false); } };
    document.addEventListener('pointerdown', away); document.addEventListener('keydown', key, true);
    return () => { document.removeEventListener('pointerdown', away); document.removeEventListener('keydown', key, true); };
  }, [open]);
  const name = <><b className={`squad-season season-tag-${player.tier}`}>{seasonShort(player.tier)}</b><strong>{player.name}</strong></>;
  if (versions.length < 2) return <p className="pd-name">{name}</p>;
  return <div ref={box} className={`pd-name-wrap${open ? ' is-open' : ''}`}>
    <button type="button" className="pd-name is-switch" aria-haspopup="listbox" aria-expanded={open} title="Xem mùa khác của cầu thủ này" onClick={() => setOpen(o => !o)}>{name}<i aria-hidden="true"/></button>
    {open && <ul className="pd-seasons" role="listbox" aria-label="Mùa khác của cầu thủ">{versions.map(v => <li key={v.id} role="option" aria-selected={v.id === player.id} className={v.id === player.id ? 'is-on' : undefined}
      onClick={() => { onPick(v.id); setOpen(false); }}>{v.id === player.id ? <Check className="pd-season-check" size={14} strokeWidth={3.4}/> : <span className="pd-season-check"/>}
      <b className={`squad-season season-tag-${v.tier}`}>{seasonShort(v.tier)}</b><span>{seasonTitle(v.tier)}</span></li>)}</ul>}
  </div>;
}

type Props = {
  card: Card;
  favorites?: readonly number[];
  onFavorite?: (playerId: number) => void;
  compareCards?: readonly Card[];
  bonusOf?: (card: Card) => number;
  // Phần OVR cộng thêm (team color + đội hình riêng), giống trên thẻ.
  bonus?: number;
  maxLevel: number;
  levelBadge: (level: number) => string;
  renderCard: (card: Card) => ReactNode;
  onUpgrade?: () => void;
  onClose: () => void;
  // Miniface (ảnh mặt trên sân / dòng): lựa chọn hiện tại của cầu thủ này (null = mặc định) và hàm đổi. Không truyền = không cho đổi.
  miniface?: { value: string | null; onChoose: (value: string | null) => void };
  // Tên bộ đội hình đang dùng (A / B / C). Không còn hiện ở đâu từ 2026-12-21 (người dùng bỏ nhãn "Đội hình X" dòng Chỉ số ẩn mới); giữ prop cho App.
  lineupName?: string;
  // Cầu thủ thuộc bộ đội hình đang dùng: cấp độ ⑤ chính là +LINEUP_BONUS "vào đội hình" (người dùng 2026-11-24), nên mặc định ⑤ và bonus đã gồm trong `bonus`; còn lại ① (+0).
  inLineup?: boolean;
  // CSA vàng thêm (+7 / +11) của thẻ mình; không truyền = chỉ xem.
  onGold?: (slot: GoldSlot, trait: string | null) => Promise<void> | void;
  // Chỉ số ẩn tự chọn xám (+5) / bạc (+8) của thẻ mình (src/trait-picks.ts); không truyền = chỉ xem, 3 ô khóa (TTCN).
  onPick?: (slot: PickSlot, trait: number | null) => Promise<void> | void;
};

const DAY = 86_400_000, HISTORY_DAYS = 14;
// Cỡ tối đa của bảng Thông tin cầu thủ (2026-12-21 phóng to 20%): khung riêng theo mùa .8332 → 1; khung thường từ 2026-12-23 bằng đúng khung riêng (rộng 1120).
const PD_FRAME_MAX_ZOOM = 1, PD_MAX_ZOOM = PD_FRAME_MAX_ZOOM * 1120 / 1146;
const dayLabel = (at: number) => new Date(at).toLocaleDateString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', day: 'numeric', month: 'numeric' });

// Lịch sử giá: mỗi kỳ giá (PRICE_PERIOD_HOURS giờ) một điểm, 14 ngày gần nhất (không trước lúc bắt đầu giá dao động).
export function priceHistory(card: Pick<Card, 'playerId' | 'level'>, now = marketNow()) {
  const from = Math.max(PRICE_EPOCH, now - HISTORY_DAYS * DAY), out: { at: number; price: number }[] = [];
  for (let at = PRICE_EPOCH + Math.ceil((from - PRICE_EPOCH) / PRICE_PERIOD_MS) * PRICE_PERIOD_MS; at <= now; at += PRICE_PERIOD_MS) {
    const price = priceAt(card, at + 1);
    if (price !== null) out.push({ at, price });
  }
  const current = priceAt(card, now);
  if (current !== null && (!out.length || out[out.length - 1].at < now)) out.push({ at: now, price: current });
  return out;
}

function PriceChart({ points }: { points: { at: number; price: number }[] }) {
  const W = 400, H = 170, L = 8, R = 362, T = 22, B = 140;
  const prices = points.map(p => p.price), max = Math.max(...prices), min = Math.min(...prices), span = max - min || max * .1 || 1;
  const t0 = points[0].at, t1 = points[points.length - 1].at, tw = t1 - t0 || 1;
  const xy = points.map(p => [L + (p.at - t0) / tw * (R - L), B - (p.price - min) / span * (B - T)] as const);
  const peak = prices.indexOf(max), last = xy.length - 1;
  // Mốc ngày dưới trục: 5 điểm chia đều, bỏ ngày trùng (khoảng ngắn hơn 5 ngày).
  const seen = new Set<string>(), ticks = Array.from({ length: 5 }, (_, i) => t0 + tw * i / 4).filter(at => { const k = dayLabel(at); if (seen.has(k)) return false; seen.add(k); return true; });
  return <svg className="pd-chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Giá từ ${money(min)} đến ${money(max)} BP`}>
    {[0, 1 / 3, 2 / 3].map(f => <line key={f} x1={L} x2={R + 14} y1={T + (B - T) * f} y2={T + (B - T) * f} className="pd-grid"/>)}
    {/* Trục dạng chữ L (người dùng 2026-11-24): trục dọc bên trái và trục ngày phía dưới. */}
    <path d={`M${L} ${T - 12}V${B}H${R + 14}`} className="pd-axis" fill="none"/>
    <polyline points={xy.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ')} className="pd-line"/>
    <circle cx={xy[peak][0]} cy={xy[peak][1]} r="3" className="pd-dot"/>
    <text x={Math.min(R - 30, Math.max(L + 30, xy[peak][0]))} y={xy[peak][1] - 8} className="pd-label" textAnchor="middle">{money(max)}</text>
    {last !== peak && prices[last] !== max && <><circle cx={xy[last][0]} cy={xy[last][1]} r="3" className="pd-dot is-now"/>
      <text x={Math.min(R - 30, xy[last][0])} y={Math.min(H - 22, xy[last][1] + 16)} className="pd-label" textAnchor="middle">{money(prices[last])}</text></>}
    {(() => { const lo = prices.indexOf(min); return lo !== peak && lo !== last ? <text x={Math.min(R - 30, Math.max(L + 30, xy[lo][0]))} y={Math.min(H - 22, xy[lo][1] + 16)} className="pd-label" textAnchor="middle">{money(min)}</text> : null; })()}
    <text x={R + 12} y={H - 4} className="pd-tick" textAnchor="start">Ngày</text>
    {ticks.map(at => { const x = L + (at - t0) / tw * (R - L); return <text key={at} x={x} y={H - 4} className="pd-tick" textAnchor={x < L + 20 ? 'start' : x > R - 20 ? 'end' : 'middle'}>{dayLabel(at)}</text>; })}
  </svg>;
}


// Hình bàn chân theo ảnh người dùng gửi (2026-11-24): bàn chân xanh lá nguyên khối, chấm trắng nhỏ ở mũi (chỉ chân thuận), số điểm trắng lớn ở giữa; chân phải lật ngang.
// Chân thuận màu xanh lá, chân còn lại màu xám.
export function Foot({ side, value, main }: { side: 'left' | 'right'; value: number; main: boolean }) {
  const flip = side === 'right' ? 'translate(18 0) scale(-1 1)' : undefined;
  return <svg className={`pd-foot${main || value === 5 ? ' is-main' : ''}`} viewBox="0 0 18 35" role="img" aria-label={`Chân ${side === 'left' ? 'trái' : 'phải'} ${value}`}>
    <g transform={flip}>
      <path d="M8 1.5C4 1.5 1.5 5 1.8 9.5c.2 3.5 1.7 6 2 9.5.2 3.5 1 6 1.7 9C6.2 31 8 33.5 11 33.5c3.5 0 5.2-2.5 5-6-.2-3-2-5.5-2.2-9-.2-4 2.2-6.5 2.2-10 0-4-3.5-7-8-7z"/>
      {main && <circle className="pd-foot-dot" cx="9" cy="5.5" r="1.2"/>}
    </g>
    <text x="9" y="23" textAnchor="middle">{value}</text>
  </svg>;
}

// Ô chọn dạng danh sách xổ xuống kiểu FC Online (người dùng 2026-11-24): nút hiện giá trị + mũi tên ▼ / ▲, danh sách nền xám đậm chữ trắng căn giữa,
// mục đang chọn nền sáng chữ tối có dấu tích xanh bên trái. Đóng khi chọn, bấm ra ngoài hoặc nhấn Esc.
function PdDrop({ label, value, head, options, onChange, className, ring }: { label: string; value: number; head: string; options: { value: number; text: string }[]; onChange: (value: number) => void; className?: string; ring?: boolean }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); setOpen(false); } };
    document.addEventListener('pointerdown', away); document.addEventListener('keydown', key, true);
    box.current?.querySelector<HTMLElement>('[aria-selected=true]')?.scrollIntoView({ block: 'nearest' });
    return () => { document.removeEventListener('pointerdown', away); document.removeEventListener('keydown', key, true); };
  }, [open]);
  return <div ref={box} className={`pd-drop ${className ?? ''}${open ? ' is-open' : ''}`}>
    <button type="button" className="pd-drop-head" aria-haspopup="listbox" aria-expanded={open} aria-label={`${label}: ${head}`} onClick={() => setOpen(o => !o)}>{ring ? <span className="pd-ring">{value}</span> : <span>{head}</span>}<i aria-hidden="true"/></button>
    {open && <ul className="pd-drop-list" role="listbox" aria-label={label}>{options.map(o => <li key={o.value} role="option" aria-selected={o.value === value} className={o.value === value ? 'is-on' : undefined} onClick={() => { onChange(o.value); setOpen(false); }}>{o.value === value && <b aria-hidden="true"><Check size={14} strokeWidth={4}/></b>}{ring ? <span className="pd-ring">{o.value}</span> : o.text}</li>)}</ul>}
  </div>;
}

// Mọi vị trí trên sân (tab Tất cả vị trí): OVR của thẻ khi đá ở từng vị trí (đã trừ đá trái vị trí, cộng team color).
// Sơ đồ vị trí (x, y theo % khung sân): ST ở trên cùng, GK ở dưới cùng, đúng bố cục mẫu của người dùng 2026-11-24.
const ROLE_SPOTS: [string, number, number][] = [['ST', 50, 6], ['LW', 17, 18], ['CF', 50, 18], ['RW', 83, 18], ['CAM', 50, 30], ['LM', 32, 42], ['CM', 50, 42], ['RM', 68, 42], ['CDM', 50, 54],
  ['LWB', 17, 67], ['CB', 50, 67], ['RWB', 83, 67], ['LB', 27, 79], ['SW', 50, 79], ['RB', 73, 79], ['GK', 50, 91]];
const ALL_ROLES = ROLE_SPOTS.map(x => x[0]);

// Thông tin cầu thủ, bố cục kiểu FC Online (người dùng 2026-11-24): trái = tên / vị trí + OVR / CLB · quốc tịch · lương, mini face,
// ô chọn mức cộng, dải 6 chỉ số tóm tắt, tab C.Số ẩn / Giá / Sự nghiệp CLB; phải = tab C.Số chung / Tất cả vị trí.
export default function PlayerDetail({ card: owned, bonus: realBonus = 0, maxLevel, levelBadge, onClose, miniface, inLineup, onGold, onPick, favorites, onFavorite, compareCards = [], bonusOf }: Props) {
  // Đổi mức cộng để xem (OVR, chỉ số, giá theo cấp đó); thẻ thật không đổi.
  const [level, setLevel] = useState(owned.level);
  useEffect(() => setLevel(owned.level), [owned.uid, owned.level]);
  // Đổi mùa ở thanh tên (2026-11-25): viewId = mùa đang xem; khác thẻ thật thì chỉ xem (không CSA vàng thêm của thẻ mình).
  const [viewId, setViewId] = useState(owned.playerId);
  useEffect(() => setViewId(owned.playerId), [owned.uid, owned.playerId]);
  const other = viewId !== owned.playerId;
  const card = useMemo(() => !other && level === owned.level ? owned : { ...owned, playerId: viewId, level, ...(other ? { gold: undefined } : {}) }, [owned, level, viewId, other]);
  const p = getPlayer(card);
  const versions = useMemo(() => { const me = getPlayer(owned); return players.filter(q => q.name === me.name && q.nation === me.nation)
    .sort((a, b) => (SEASON_CODE[b.tier] ?? 0) - (SEASON_CODE[a.tier] ?? 0) || b.id - a.id); }, [owned.playerId]);
  // Khung mùa INFINITE PRIME (pd-ip, player-detail.css) cỡ cố định 1120×753: thu cả khung vừa màn hình bằng biến --pd-ip-zoom (tối đa .8332 như các khung khác; 2026-11-25 thu nhỏ 25%).
  const rootRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const host = rootRef.current?.closest<HTMLElement>('.pd-modal');
    if (!host) return;
    // Đổi mùa ngay trong bảng: bật / tắt khung riêng theo mùa đang xem (IP: pd-ip 1120×753; TSUBASA: pd-tsu, EL: pd-el 1120×760, 2026-11-25).
    host.classList.toggle('pd-ip', p.tier === 'prime');
    host.classList.toggle('pd-tsu', p.tier === 'tsubasa');
    host.classList.toggle('pd-el', p.tier === 'el');
    host.classList.toggle('pd-itm', p.tier === 'eternal');
    host.classList.toggle('pd-nar', p.tier === 'naruto');   // NARUTO: nền mây kem (người dùng 2026-12-01), cùng cách khung ITM
    host.classList.toggle('pd-my', p.tier === 'my');   // MY: nền cẩm thạch hồng góc ngọc (người dùng 2026-12-06), cùng cách khung ITM
    host.classList.toggle('pd-db', p.tier === 'db');   // DB: nền giấy kem rồng thần + 7 viên ngọc rồng (người dùng 2026-12-09), cùng cách khung NARUTO
    host.classList.toggle('pd-pxr', p.tier === 'pxr');   // PXR: giấy kem viền đỏ, phượng hoàng hai góc (người dùng 2026-12-15)
    host.classList.toggle('pd-bl', p.tier === 'bluelock');   // BLUE LOCK: giấy xanh trắng viền thép neon, ổ khoá ngũ giác + xích (người dùng 2026-12-23), cùng cách khung PXR
    const standard = !['prime', 'tsubasa', 'el', 'eternal', 'naruto', 'my', 'db', 'pxr', 'bluelock'].includes(p.tier);
    host.classList.toggle('pd-fco', standard);
    // Người dùng 2026-12-21 "phóng to khung thông tin lên 20%": cỡ tối đa 1 → 1,2 (khung thường) và .8332 → 1 (khung riêng IP / EL / ITM…); màn nhỏ vẫn thu vừa màn hình.
    // Người dùng 2026-12-23: khung thường to hơn khung mùa có họa tiết → cỡ tối đa khung thường = 1120×753, bằng khung riêng (1120×751–760).
    const fitStandard = () => host.style.setProperty('--pd-fco-scale', String(Math.min(PD_MAX_ZOOM, (window.innerWidth - 24) / 1146, (window.innerHeight - 24) / 771)));
    if (standard) {
      fitStandard(); window.addEventListener('resize', fitStandard);
      return () => window.removeEventListener('resize', fitStandard);
    }
    const frameH = p.tier === 'prime' ? 753 : p.tier === 'tsubasa' || p.tier === 'el' ? 760 : p.tier === 'eternal' || p.tier === 'naruto' || p.tier === 'my' || p.tier === 'db' || p.tier === 'pxr' ? 751 : p.tier === 'bluelock' ? 847 : 0;
    // BLUE LOCK: viền thép nằm NGOÀI bảng (~48 px mỗi phía) → tính cả viền khi thu vừa màn hình để viền không bị cắt; ổ khoá / gai chìa xa hơn thì chấp nhận bị cắt ở màn nhỏ.
    const frameW = p.tier === 'bluelock' ? 1220 : 1120;
    if (!frameH) return;
    const fit = () => host.style.setProperty('--pd-ip-zoom', String(Math.min(PD_FRAME_MAX_ZOOM, (window.innerWidth - 24) / frameW, (window.innerHeight - 24) / frameH)));
    fit(); window.addEventListener('resize', fit);
    return () => window.removeEventListener('resize', fit);
  }, [p.tier]);
  // Hai ô xem thử (2026-11-24): Cấp độ ① / ⑤ (⑤ cộng TRAIN5_BONUS) và Team Color (-) / +1…+9; mặc định team color là phần cộng thật của thẻ trong đội hình.
  const [train, setTrain] = useState<1 | 5>(inLineup ? 5 : 1);
  useEffect(() => setTrain(inLineup ? 5 : 1), [owned.uid, inLineup]);
  const [teamColor, setTeamColor] = useState<number | null>(null);
  // Phần team color thật = bonus thật trừ +LINEUP_BONUS của người trong đội hình.
  const realTc = Math.max(0, realBonus - (inLineup ? LINEUP_BONUS : 0));
  const tc = teamColor ?? realTc;
  // Cầu thủ đang đá chính / trong đội hình và được cộng team color thật: chưa tự chọn mức thì hiện "Đội hình hiện tại" (-1) (người dùng 2026-11-24).
  const showCurrent = !!inLineup && realTc > 0, onCurrent = showCurrent && teamColor === null;
  const bonus = tc + (train === 5 ? LINEUP_BONUS : 0);
  const [tab, setTab] = useState<'hidden' | 'price' | 'career'>('hidden');
  // Tab bên phải: 'stats' = C.Số chung, 'roles' = Tất cả vị trí, hoặc một vị trí sở trường (ST, RW…) = chỉ số khi đá vị trí đó.
  const [side, setSide] = useState<string>('stats');
  const [compareUid, setCompareUid] = useState('');
  const compareCard = compareCards.find(c => c.uid === compareUid) ?? compareCards.find(c => c.uid !== owned.uid) ?? compareCards[0];
  const comparedPlayer = compareCard ? getPlayer(compareCard) : null;
  const comparedStats = compareCard && comparedPlayer ? playerDetailStats(comparedPlayer, ovr(compareCard)) : [];
  const comparedBonus = compareCard ? bonusOf?.(compareCard) ?? 0 : 0;
  const positions = playerPositions(p).slice(0, 3).map(pos => ({ pos, value: slotOvr(card, pos) + bonus }));
  const main = positions[0] ?? { pos: p.pos, value: ovr(card) + bonus };
  const stats = useMemo(() => playerDetailStats(p, ovr(card)), [p, card]);
  // Tab vị trí: chọn các thành phần tương ứng, giữ nguyên giá trị ở C.Số chung.
  const posStats = useMemo(() => positionDetailStats(p, ovr(card), side), [p, card, side]);
  const summary = useMemo(() => summaryStats(p, ovr(card)), [p, card]);
  const roles = useMemo(() => new Map(ALL_ROLES.map(pos => [pos, slotOvr(card, pos) + bonus])), [card, bonus]);
  const history = useMemo(() => priceHistory(card), [card]);
  const now = priceAt(card);
  const career = careerOf(p.name), clubs = playerClubs(p), cardClub = p.club && !NOT_CLUBS.has(p.club) ? p.club : null;
  const goldTrait = goldTraitOf(p.id), extra = extraOf(p.id);
  // Tự chọn CSA vàng thêm (ô +7 / +11 theo mùa thẻ, đổi miễn phí; người dùng 2026-11-24 "thêm tự chọn chỉ số ẩn vàng cho các mùa thẻ như trước"):
  // bấm ô trong dòng "HLV đào tạo đặc điểm bổ sung" mở bảng chọn; chỉ khi xem đúng cấp thật của thẻ mình (onGold có từ App).
  const [goldOpen, setGoldOpen] = useState<GoldSlot | null>(null);   // ô CSA vàng đang chọn (mỗi ô chọn riêng, người dùng 2026-12-21)
  useEffect(() => setGoldOpen(null), [owned.uid]);
  const canPickGold = !!onGold && level === owned.level && !other;
  // Dòng "Chỉ số ẩn mới" (người dùng 2026-12-21): 3 ô xám / bạc / vàng. Cầu thủ ở TTCN (không có onPick / onGold) hoặc đang xem cấp khác: khóa cả 3.
  // Thẻ mình: +5 mở ô xám, +8 mở ô bạc, +11 mở ô vàng (mùa có ô vàng +5 / +7 / +10 riêng thì ô vàng mở từ ô sớm nhất như trước).
  const [pickView, setPickView] = useState<PickSlot | null>(null);
  useEffect(() => setPickView(null), [owned.uid]);
  const canPick = !!onPick && level === owned.level && !other;
  // Ô vàng (người dùng 2026-12-21): mỗi ô CSA vàng thêm của mùa thẻ (+5 / +7 / +10 / +11 / +14, goldSlotsFor) một ô, xếp sang phải theo thứ tự ô;
  // ô đã mở hiện CSA đã chọn hoặc dấu "+" (chưa chọn), ô chưa đủ cấp / TTCN hiện ổ khóa vàng. Mùa thường có ô +11 và +14 → 2 ô vàng.
  const goldCells = goldSlotsFor(p.tier).map(slot => ({ slot, open: canPickGold && goldSlotOpen(p.tier, owned.level, slot), id: owned.gold?.[slot] }));
  // Khung chữ khi rê chuột / chạm vào ô còn khóa (người dùng 2026-12-23): luôn ghi mức thẻ mở ô. Thẻ đang xem đã đủ mức mà ô vẫn khóa
  // là do xem ở TTCN, mùa khác hoặc mức thẻ xem thử.
  const lockTip = (need: number) => level >= need ? `Mở ở mức thẻ +${need}, chỉ chọn được trên thẻ của bạn` : `Ô sẽ mở khóa khi đạt mức thẻ +${need}`;
  const phys = physicalOf(p.id);
  const face = faceOf(p, miniface ? { [personKey(p)]: miniface.value ?? '' } : undefined);
  return <div className="pd" ref={rootRef}>
    <header className="pd-bar"><h2>Thông tin cầu thủ</h2><button className="icon-button" aria-label="Đóng chi tiết" onClick={onClose}><X/></button></header>
    <div className="pd-body">
      <section className="pd-left">
        <div className="pd-id">
          <div className="pd-id-text">
            <div className="pd-name-line">{onFavorite && <button type="button" className="pd-favorite" aria-label={favorites?.includes(p.id) ? 'Bỏ yêu thích cầu thủ' : 'Yêu thích cầu thủ'} aria-pressed={!!favorites?.includes(p.id)} onClick={() => onFavorite(p.id)}><Star size={22} fill={favorites?.includes(p.id) ? 'currentColor' : 'none'}/></button>}
              <SeasonSwitch player={p} versions={versions} onPick={id => { setViewId(id); setSide('stats'); setGoldOpen(null); }}/></div>
            <p className="pd-main"><i className={`pos-${positionGroup(main.pos)}`}>{main.pos}</i><b>{main.value}</b></p>
            <p className="pd-meta pd-meta-club">{(cardClub ?? p.club) !== p.nation && <>{clubFullName(cardClub ?? p.club)}<i/></>}{p.nation}{p.flag && <img src={flagImageUrl(p.flag)} alt=""/>}</p>
            <p className="pd-meta">Lương <span className="squad-wage"><b>{p.wage ?? '—'}</b></span>{phys && <>
              <i/>{phys.height}cm{phys.weight > 0 && <><i/>{phys.weight}kg</>}{phys.body && <><i/>{phys.body}</>}
              {/* Hai chân: chân thuận (điểm cao hơn, bằng nhau thì chân trái) tô xanh, đặt trước. 0 = chưa rõ (điền tay) → ẩn. */}
              {phys.left + phys.right > 0 && <span className="pd-feet" aria-label={`Chân trái ${phys.left}, chân phải ${phys.right}`}><Foot side="left" value={phys.left} main={phys.left >= phys.right}/><Foot side="right" value={phys.right} main={phys.right >= phys.left}/></span>}
            </>}</p>
          </div>
          {/* Mini face thay cho khung thẻ: ảnh miniface đang chọn, không có thì chân dung tự gán / ảnh thẻ. */}
          <div className={`pd-mini${face.portrait ? '' : ' is-card'}`}><img src={face.src} alt={p.name}/></div>
          {/* Góc trên: logo đúng như ở góc phải thẻ (emblemLogo, người dùng 2026-11-24 thay biểu tượng chỉ số ẩn vàng): mùa dùng huy hiệu mùa (ICON TM, IP, WG, VIETNAM…) hiện huy hiệu đó,
              còn lại logo CLB; thẻ không có logo thì để trống. 2026-11-25: bỏ cách mượn logo của thẻ khác cùng tên CLB (làm 190 thẻ hiện huy hiệu mùa khác, vd IP/WG hiện huy hiệu CH). */}
          {(() => { const logo = emblemLogo(p); return logo && <img className="pd-emblem" src={logo} alt={clubFullName(p.club)} title={clubFullName(p.club)}/>; })()}
        </div>
        <div className="pd-pickers">
          <LevelPicker value={level} levels={Array.from({ length: maxLevel }, (_, i) => i + 1)} levelBadge={levelBadge} onChange={setLevel} tone="light"/>
          <PdDrop ring className="pd-select-train" label="Cấp độ" value={train} head={`Cấp độ ${train}`} options={[{ value: 1, text: '1' }, { value: 5, text: '5' }]} onChange={v => setTrain(v === 5 ? 5 : 1)}/>
          <PdDrop className="pd-select-tc" label="Team Color" value={onCurrent ? -1 : tc} head={onCurrent ? 'Team Color (Đội hình hiện tại)' : `Team Color (${tc > 0 ? `+${tc}` : '-'})`}
            options={[...Array.from({ length: Math.max(9, tc) + 1 }, (_, n) => ({ value: n, text: n === 0 ? '-' : `+${n}` })), ...(showCurrent ? [{ value: -1, text: 'Đội hình hiện tại' }] : [])]} onChange={v => setTeamColor(v === -1 ? null : v)}/>
        </div>
        <div className="pd-sum">{summary.map(s => <div key={s.name}><span>{s.name}</span><b style={ovrStyle(s.value + bonus)}>{s.value + bonus}</b></div>)}</div>
        <div className="pd-tabs" role="tablist" aria-label="Thông tin thêm">
          <button type="button" role="tab" aria-selected={tab === 'hidden'} onClick={() => setTab('hidden')}>C.Số ẩn</button>
          <button type="button" role="tab" aria-selected={tab === 'price'} onClick={() => setTab('price')}>Giá</button>
          <button type="button" role="tab" aria-selected={tab === 'career'} onClick={() => setTab('career')}>Sự nghiệp CLB</button>
        </div>
        {tab === 'hidden' ? (canPick && pickView ? <div className="pd-goldx-view" role="tabpanel">
          <TraitPicker slot={pickView} card={owned} player={p} native={extra?.traits ?? []} onChoose={onPick!}/>
          <button type="button" className="secondary-button pd-goldx-back" onClick={() => setPickView(null)}>← Quay lại thông tin</button>
        </div> : canPickGold && goldOpen ? <div className="pd-goldx-view" role="tabpanel">
          <GoldExtraPicker key={goldOpen} card={owned} player={p} only={goldOpen} onChoose={onGold!}/>
          <button type="button" className="secondary-button pd-goldx-back" onClick={() => setGoldOpen(null)}>← Quay lại thông tin</button>
        </div> : <dl className="pd-info" role="tabpanel">
          <div><dt>Ngày sinh</dt><dd>{extra?.birth ?? '—'}</dd></div>
          <div><dt>Kỹ thuật</dt><dd className="pd-stars" aria-label={extra?.skill ? `${extra.skill} sao` : 'Chưa rõ'}>{Array.from({ length: 5 }, (_, i) => <svg key={i} className={i >= 5 - (extra?.skill ?? 0) ? 'is-on' : ''} viewBox="0 0 24 24" aria-hidden="true"><path d="m12 2.2 2.9 6.2 6.7.8-4.9 4.6 1.3 6.7L12 17.1l-6 3.4 1.3-6.7L2.4 9.2l6.7-.8z"/></svg>)}</dd></div>
          <div><dt>Danh tiếng</dt><dd>{extra?.reputation || '—'}</dd></div>
          <div className="pd-info-icons"><dt>Chỉ số ẩn gốc</dt><dd>{goldTrait || extra?.traits.length ? <>{goldTrait && <img src={goldTrait.icon} alt={goldTrait.name} title={`${goldTrait.name}: ${goldTrait.desc}`}/>}{extra?.traits.map(id => <img key={id} src={baseTraitIcon(id)} alt={baseTraitName(id)} title={`${baseTraitName(id)}: ${baseTraitDesc(id)}`}/>)}</> : extra ? 'Không có' : 'Chưa có dữ liệu'}</dd></div>
          {/* Người dùng 2026-12-21: để trống ô này, dành cho chức năng khác (trước: "Đội hình X" + ô CSA vàng +7 / +11; chọn CSA vàng vẫn qua ô vàng dòng "Chỉ số ẩn mới"). */}<div className="pd-info-icons"><dt>HLV đào tạo đặc điểm bổ sung</dt><dd/></div>
          {/* Chỉ số ẩn mới (người dùng 2026-12-21): ô xám = chỉ số ẩn thường tự chọn (+5), ô bạc = chỉ số ẩn bạc tự chọn (+8), ô vàng = CSA vàng thêm (+11).
              Ô chưa mở hiện ổ khóa cùng màu (public/assets/traits/lock-*.png); ô đã mở bấm để chọn / đổi, đã chọn thì hiện biểu tượng chỉ số. */}
          <div className="pd-info-icons"><dt>Chỉ số ẩn mới</dt><dd>{/* Người dùng 2026-12-21: bỏ nhãn "Đội hình X" ở dòng này. */}
            {(['n', 's'] as PickSlot[]).map(slot => {
              const tone = slot === 'n' ? 'grey' : 'silver', id = owned.pick?.[slot];
              if (!canPick || !pickOpen(owned.level, slot)) return <span key={slot} className={`pd-slot is-locked is-${tone}`} tabIndex={0} role="img" aria-label={lockTip(PICK_LEVEL[slot])} data-lock-tip={lockTip(PICK_LEVEL[slot])}><img src={traitLockIcon(tone)} alt=""/></span>;
              return <button key={slot} type="button" className="pd-slot-btn" aria-expanded={pickView === slot} title={id ? pickName(slot, id) : slot === 'n' ? 'Chọn chỉ số ẩn thường' : 'Chọn chỉ số ẩn bạc'}
                onClick={() => { setGoldOpen(null); setPickView(v => v === slot ? null : slot); }}>
                {id ? <img src={pickIcon(slot, id)} alt={pickName(slot, id)}/> : <span className={`pd-slot is-${tone}`}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.6 1.8h10.8L22.8 12l-5.4 10.2H6.6L1.2 12z"/><path className="lk" d="M11 8.2h2v2.8h2.8v2H13v2.8h-2V13H8.2v-2H11z"/></svg></span>}</button>;
            })}
            {goldCells.map(({ slot, open, id: g }) => !open
              ? <span key={slot} className="pd-slot is-locked is-gold" tabIndex={0} role="img" aria-label={lockTip(Number(slot))} data-lock-tip={lockTip(Number(slot))}><img src={traitLockIcon('gold')} alt=""/></span>
              // Ô vàng đã mở bấm được: mở bảng chọn CSA vàng thêm (mọi ô vàng của mùa thẻ).
              : <button key={slot} type="button" className="pd-slot-btn" aria-expanded={goldOpen === slot} title={g ? goldTraitName(g) : `Thêm chỉ số ẩn vàng (ô +${slot})`} onClick={() => { setPickView(null); setGoldOpen(o => o === slot ? null : slot); }}>
                {g ? <img src={goldTraitIcon(g)} alt={goldTraitName(g)}/> : <span className="pd-slot is-gold"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.6 1.8h10.8L22.8 12l-5.4 10.2H6.6L1.2 12z"/><path className="lk" d="M11 8.2h2v2.8h2.8v2H13v2.8h-2V13H8.2v-2H11z"/></svg></span>}</button>)}</dd></div>
          <div><dt>Tạo cầu thủ</dt><dd>Chưa mở</dd></div>
        </dl>) : tab === 'price' ? <div className="pd-price" role="tabpanel">
          {history.length > 1 ? <PriceChart points={history}/> : <p className="pd-empty">{now === null ? 'Thẻ này chưa có giá.' : 'Chưa đủ dữ liệu để vẽ biểu đồ.'}</p>}
          <p className="pd-now"><span>Giá hiện tại</span><b>{now === null ? 'Chưa có giá' : <>{money(now)}<small> BP</small></>}</b></p>
        </div> : <div className="pd-career" role="tabpanel">
          {career ? <table className="pd-career-table"><thead><tr><th>Năm</th><th>CLB</th><th>Thuê</th></tr></thead>
            <tbody>{career.map(([years, club], i) => <tr key={i}><td>{years}</td><td><b>{clubFullName(club)}</b></td><td/></tr>)}</tbody></table>
            : clubs.length ? <ol>{clubFullNames(clubs).map(club => <li key={club}><b>{club}</b></li>)}</ol>
            : <p className="pd-empty">Chưa có dữ liệu CLB của cầu thủ này.</p>}
        </div>}
      </section>
      <section className="pd-right" aria-label="Chỉ số">
        <div className="pd-tabs" role="tablist">
          <button type="button" role="tab" aria-selected={side === 'stats'} onClick={() => setSide('stats')}>C.Số chung</button>
          {positions.map(({ pos }) => <button key={pos} type="button" role="tab" aria-selected={side === pos} onClick={() => setSide(pos)}>{pos}</button>)}
          <button type="button" role="tab" aria-selected={side === 'roles'} onClick={() => setSide('roles')}>Tất cả vị trí</button>
        </div>
        {side === 'compare' ? <div className="pd-compare" role="region" aria-label="So sánh với cầu thủ của tôi">
          <label htmlFor="pd-compare-card">Cầu thủ của tôi</label>
          <select id="pd-compare-card" value={compareCard?.uid ?? ''} onChange={e => setCompareUid(e.target.value)}>
            {compareCards.map(c => { const own = getPlayer(c); return <option key={c.uid} value={c.uid}>{own.name} · {seasonShort(own.tier)} +{c.level}</option>; })}
          </select>
          {compareCard && comparedPlayer ? <>
            <div className="pd-compare-head"><span>Chỉ số</span><b>{p.name}<small>{seasonShort(p.tier)} +{level}</small></b><b>{comparedPlayer.name}<small>{seasonShort(comparedPlayer.tier)} +{compareCard.level}</small></b><span>±</span></div>
            <ul className="pd-compare-stats">{stats.map(s => { const value = s.value === null ? null : s.value + bonus, other = comparedStats.find(x => x.name === s.name); const otherValue = other?.value == null ? null : other.value + comparedBonus; const diff = otherValue === null || value === null ? null : value - otherValue; return <li key={s.name}><span>{s.name}</span><b style={value === null ? undefined : ovrStyle(value)}>{value ?? '—'}</b><b style={otherValue === null ? undefined : ovrStyle(otherValue)}>{otherValue ?? '—'}</b><i className={diff === null || diff === 0 ? '' : diff > 0 ? 'is-better' : 'is-worse'}>{diff === null ? '—' : diff > 0 ? `+${diff}` : diff}</i></li>; })}</ul>
          </> : <p className="pd-empty">Kho của bạn chưa có cầu thủ để so sánh.</p>}
        </div> : side === 'roles'
          ? <div className="pd-roles" role="img" aria-label="OVR ở từng vị trí">
            <svg viewBox="0 0 440 520" preserveAspectRatio="none" aria-hidden="true"><g fill="none" stroke="#fff" strokeWidth="2.2" vectorEffect="non-scaling-stroke">
              <rect x="150" y="0" width="140" height="52"/><path d="M185 52a36 36 0 0 0 70 0" /><path d="M0 260H440"/><circle cx="220" cy="260" r="52"/><rect x="85" y="458" width="270" height="62"/><rect x="150" y="494" width="140" height="26"/><path d="M185 458a36 36 0 0 1 70 0"/></g></svg>
            {ROLE_SPOTS.map(([pos, x, y]) => <div key={pos} className={`pd-role-spot pos-${positionGroup(pos)}`} style={{ left: `${x}%`, top: `${y}%` }}><i>{pos}</i><b>{roles.get(pos)}</b></div>)}
          </div>
          : side === 'stats'
            ? <ul className="pd-stats">{stats.map(s => <li key={s.name}><span>{s.name}</span><b style={s.value === null ? undefined : ovrStyle(s.value + bonus)}>{s.value === null ? '—' : s.value + bonus}</b>{s.value !== null && bonus > 0 ? <i>+{bonus}</i> : <i/>}</li>)}</ul>
            : <ul className="pd-stats" key={side} aria-label={`Chỉ số thành phần ${side}`}><li className="pd-position-total"><span className={`pos-${positionGroup(side)}`}>{side}</span><b style={ovrStyle(slotOvr(card, side) + bonus)}>{slotOvr(card, side) + bonus}</b><i/></li>{posStats.map(s => <li key={s.name}><span>{s.name}</span><b style={s.value === null ? undefined : ovrStyle(s.value + bonus)}>{s.value === null ? '—' : s.value + bonus}</b>{s.value !== null && bonus > 0 ? <i>+{bonus}</i> : <i/>}</li>)}</ul>}
        <div className="pd-side-footer"><button type="button" className="pd-compare-button" disabled={!compareCards.length} title={!compareCards.length ? 'Kho của bạn chưa có cầu thủ để so sánh' : undefined} aria-pressed={side === 'compare'} onClick={() => setSide(side === 'compare' ? 'stats' : 'compare')}><ArrowLeftRight size={23}/>{side === 'compare' ? 'Về chỉ số chung' : 'Vs cầu thủ của tôi'}</button></div>
      </section>
    </div>
  </div>;
}
