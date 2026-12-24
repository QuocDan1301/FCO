import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Check, Eye, EyeOff, Gift, RefreshCw, X } from 'lucide-react';
import { asset } from './asset';
import { money } from './game';
import { findPack } from './event';
import PackImage from './PackImage';
import { bilacAvailable, bilacRewardText, bilacRound, isJackpot, shortBp, summarizeBilac } from './bilac';
import { marketNow } from './market';
import { nameEffectClass } from './name-effects';
import { ImperialCrown } from './imperial';
import { clubLogoUrl } from './club-logo';
import type { BilacConfig, BilacMilestone, BilacPlay, BilacRace, BilacRaceRound, BilacReward, BilacResult, BilacShopItem, BilacState, BilacSymbol, ServerJackpot } from './wallet-state';
import './bilac.css';
import { RODS } from './bilac-rods';

// Sự kiện Bi Lắc: mỗi lượt đá 3 quả bóng vào 5 ô; so với bảng quà bên phải (x3 / x2 / khác nhau), nhận 1 món của hàng trúng
// và cộng điểm để mở quà mốc. Máy chủ quyết định kết quả; trang này chỉ diễn hoạt cảnh và hiển thị.
type Props = {
  fc: number; bilac: BilacState | null; loadConfig: () => Promise<BilacConfig>; loadJackpot: () => Promise<ServerJackpot>;
  loadRace: () => Promise<BilacRace>; // Đua top (202612110005_fco_bilac_race.sql)
  onPlay: (count: number, mode: 'fc' | 'free') => Promise<BilacResult | null>; onClaim: (index: number, choice: number | null, many?: number[]) => Promise<BilacReward[] | null>;
  onShop: (item: number) => Promise<{ rewards: BilacReward[]; shop: BilacShopItem[] } | null>; // Shop quà tích lũy đặc biệt
  onRefresh: () => Promise<void>; // tải lại ví (FC + điểm Bi Lắc) từ máy chủ
};
const EFFECTS_KEY = 'fco-bilac-effects';
const POCKET_X: Record<BilacSymbol, number> = { club: 38.8, fc: 44.4, special: 50, bp: 55.6, card: 61.2 }; // % ngang của 5 ô đích (dọc mép xa của sân trong ảnh bàn)
const ORDER: BilacSymbol[] = ['club', 'fc', 'special', 'bp', 'card'];
// Chọn nhanh quà mốc: từ 2 lượt trở lên, tối đa 100 lượt mỗi lần gọi (giới hạn của fco_bilac_claim_many).
export const BL_MS_QUICK_MIN = 2, BL_MS_QUICK_MAX = 100;

export function SymbolIcon({ symbol, size = 'md' }: { symbol: BilacSymbol | '?'; size?: 'sm' | 'md' }) {
  // 5 ô dùng ảnh nút tròn public/assets/bilac/sym-<ô>-v2.png (bộ icon nâu viền bạc người dùng gửi 2026-12-11; CLB, FC, Special, BP, Thẻ); ô bất kỳ vẫn là dấu '?'.
  const label: Record<string, string> = { club: 'CLB', fc: 'FC', special: 'Special', bp: 'BP', card: 'Thẻ', '?': 'Ô bất kỳ' };
  return <span className={`bl-sym bl-sym-${symbol === '?' ? 'any' : `${symbol} has-img`} ${size}`} title={label[symbol]} aria-label={label[symbol]}>
    {symbol === '?' ? <b aria-hidden="true">?</b> : <img src={asset(`/assets/bilac/sym-${symbol}-v2.png`)} alt=""/>}</span>;
}

// compact: ô gói chỉ hiện ảnh gói, tên gói hiện khi trỏ chuột / chạm / Tab (bảng quà, quà mốc); bảng kết quả hiện đủ tên.
// Quà trúng có khớp ô quà trong hàng không: quỹ so theo loại (máy chủ gắn thêm số FC), quà khác so đủ các trường.
const rewardKey = (r: BilacReward) => JSON.stringify(Object.entries(r).sort(([a], [b]) => a.localeCompare(b)));
const sameReward = (slot: BilacReward, won: BilacReward) =>
  isJackpot(slot) || isJackpot(won) ? isJackpot(slot) && isJackpot(won) && slot.jackpot === won.jackpot : rewardKey(slot) === rewardKey(won);

function RewardChip({ reward, compact = false }: { reward: BilacReward; compact?: boolean }) {
  if (isJackpot(reward)) return <span className={`bl-chip jackpot ${reward.jackpot}`}><img className="bl-jp-icon" src={asset('/assets/bilac/sym-special-v2.png')} alt=""/>{reward.jackpot === 'special' ? 'Giải Đặc Biệt' : 'Giải Phụ'}{'fc' in reward ? `: ${money(reward.fc)} FC` : ''}</span>;
  // FC: thẻ gói FC (ảnh fc-card.webp, góc tam giác tối đã xoá số) ghi số FC ở góc dưới phải, giống thẻ BP.
  if ('fc' in reward) return <span className={`bl-bp-card bl-fc-card ${compact ? 'compact' : ''}`} tabIndex={compact ? 0 : undefined} data-name={`${money(reward.fc)} FC`} aria-label={`${money(reward.fc)} FC`}><img src={asset('/assets/bilac/fc-card.webp')} alt=""/><b>{money(reward.fc)}</b></span>;
  // BP: thẻ BP (ảnh bp-card.webp của sự kiện, góc tam giác trống) ghi số BP ở góc dưới phải.
  if ('bp' in reward) return <span className={`bl-bp-card ${compact ? 'compact' : ''}`} tabIndex={compact ? 0 : undefined} data-name={`${shortBp(reward.bp)} BP`} aria-label={`${shortBp(reward.bp)} BP`}><img src={asset('/assets/event/bp-card.webp')} alt=""/><b>{shortBp(reward.bp)}</b></span>;
  const pack = findPack(reward.pack);
  const name = bilacRewardText(reward);
  if (compact) return <span className="bl-chip pack compact" tabIndex={0} data-name={name} aria-label={name}>{pack ? <PackImage pack={pack}/> : <Gift size={14}/>}</span>;
  return <span className="bl-chip pack" title={name}>{pack ? <PackImage pack={pack}/> : <Gift size={14}/>}<em>{pack?.name ?? reward.pack}</em></span>;
}

// Một ô của bảng kết quả: ảnh quà (gói cùng cỡ thẻ BP) + bên cạnh là điểm của hàng trúng (quà mốc không có hàng).
// Tên quà chỉ hiện khi trỏ chuột / chạm / Tab vào ô; khung tên nằm trong ô nên danh sách cuộn không che mất.
type ResultItem = { reward: BilacReward; points: number | null };
function RewardArt({ reward }: { reward: BilacReward }) {
  const count = 'pack' in reward && reward.count > 1 ? reward.count : 0;
  const pack = 'pack' in reward ? findPack(reward.pack) : undefined;
  return <span className="bl-res-art">{'pack' in reward
    ? pack ? <PackImage pack={pack} className="bl-res-pack"/> : <span className="bl-res-pack missing"><Gift size={28}/></span>
    : <RewardChip reward={reward}/>}{count > 0 && <em className="bl-res-count">x{count}</em>}</span>;
}
// Hộp chọn quà mốc: chỉ hiện ảnh quà, tên hiện khi trỏ chuột / chạm / Tab.
function RewardTile({ reward }: { reward: BilacReward }) {
  const name = bilacRewardText(reward);
  return <span className="bl-tile" tabIndex={0} aria-label={name}><RewardArt reward={reward}/><span className="bl-res-tip" aria-hidden="true">{name}</span></span>;
}
// Thông báo sau 1 lượt đá (ảnh mẫu người dùng 2026-12-11): [3 bóng] = [quà, tên quà bên dưới] + [ngôi sao +điểm của hàng].
const SYMBOL_NAME: Record<BilacSymbol, string> = { club: 'CLB', fc: 'FC', special: 'Special', bp: 'BP', card: 'Thẻ' };
function SingleResult({ play }: { play: BilacPlay }) {
  const name = bilacRewardText(play.reward);
  return <div className="bl-cg-eq">
    <span className="bl-cg-box balls" role="img" aria-label={`Bóng vào ô ${play.balls.map(s => SYMBOL_NAME[s]).join(', ')}`}>
      {play.balls.map((s, k) => <img key={k} src={asset(`/assets/bilac/sym-${s}-v2.png`)} alt=""/>)}</span>
    <b className="bl-cg-op" aria-hidden="true">=</b>
    <span className="bl-cg-box prize"><RewardArt reward={play.reward}/></span>
    <b className="bl-cg-op" aria-hidden="true">+</b>
    <span className="bl-cg-box star" role="img" aria-label={`+${play.points} điểm`}>
      <svg viewBox="0 0 24 24" aria-hidden="true"><defs><linearGradient id="bl-cg-star" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#ffe066"/><stop offset="1" stopColor="#f29218"/></linearGradient></defs>
        <path d="M12 1.8l3.1 6.6 7.2.9-5.3 5 1.4 7.1L12 17.9l-6.4 3.5L7 14.3l-5.3-5 7.2-.9z" fill="url(#bl-cg-star)"/></svg>
      <em>+{play.points}</em></span>
    <span className="bl-cg-name">{name}</span>
  </div>;
}

function ResultCard({ item }: { item: ResultItem }) {
  const { reward, points } = item;
  const name = bilacRewardText(reward);
  return <li className={`bl-res-item ${isJackpot(reward) ? 'jackpot' : ''}`} tabIndex={0} aria-label={`${name}${points !== null ? ` · hàng +${points} điểm` : ''}`}>
    <RewardArt reward={reward}/>
    {points !== null && <span className="bl-res-row"><small>Hàng</small><b>+{points}</b><small>điểm</small></span>}
    <span className="bl-res-tip" aria-hidden="true">{name}</span>
  </li>;
}

// Đua top Bi Lắc (người dùng 2026-12-11: "Thêm bxh đua top vào dưới sk"; "Chia bảng xếp hạng ra 2 đợt như sự kiện cũ" → 202612110007):
// 2 đợt như Cờ tỷ phú, mỗi đợt Top 10 theo điểm Bi Lắc kiếm trong đợt, nút Đợt 1 / Đợt 2 (mặc định đợt đang diễn ra), đồng hồ theo giờ máy chủ.
// Máy chủ tự chốt từng đợt và gửi quà vào Quà từ Admin. Hạng chưa có quà hiện "Đang cập nhật".
const RACE_SIZE = 10;
const vnDate = (ms: number) => new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Ho_Chi_Minh', day: '2-digit', month: '2-digit' }).format(ms); // "14/12"
const vnHour = (ms: number) => new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Ho_Chi_Minh', hour: 'numeric', hourCycle: 'h23' }).format(ms); // "23"
const currentRound = (rounds: BilacRaceRound[], now: number) =>
  (rounds.find(r => !r.ended && now >= r.startsAt && now < r.endsAt) ?? rounds.find(r => !r.ended && now < r.startsAt) ?? rounds[rounds.length - 1])?.round ?? 1;
function BilacRaceBoard({ race, bundle }: { race: BilacRace; bundle: (rewards: BilacReward[]) => ReactNode }) {
  const [now, setNow] = useState(() => marketNow());
  useEffect(() => { const id = setInterval(() => setNow(marketNow()), 1000); return () => clearInterval(id); }, []);
  const live = currentRound(race.rounds, now);
  const [picked, setPicked] = useState<number | null>(null);
  const cur = race.rounds.find(r => r.round === (picked ?? live)) ?? race.rounds[0];
  if (!cur) return null;
  const before = now < cur.startsAt, running = !before && now < cur.endsAt && !cur.ended;
  const left = Math.max(0, (before ? cur.startsAt : cur.endsAt) - now);
  const days = Math.floor(left / 86400000), pad = (n: number) => String(n).padStart(2, '0');
  const clock = `${pad(Math.floor(left / 3600000) % 24)}:${pad(Math.floor(left / 60000) % 60)}:${pad(Math.floor(left / 1000) % 60)}`;
  const span = (r: BilacRaceRound) => `${vnDate(r.startsAt)} – ${vnDate(r.endsAt)}`;
  const rows = Array.from({ length: RACE_SIZE }, (_, i) => i + 1).map(rank => {
    const gift = cur.rewards.find(r => r.rank === rank);
    return { rank, row: cur.top.find(r => r.rank === rank) ?? null, rewards: gift?.rewards ?? [], note: gift?.note ?? '' };
  });
  return <section className="bl-race" aria-label="Đua top Bi Lắc">
    <h2 className="bl-race-title">Đua top</h2>
    {race.rounds.length > 1 && <div className="bl-race-tabs" role="tablist" aria-label="Đợt đua top">
      {race.rounds.map(r => <button key={r.round} type="button" role="tab" aria-selected={r.round === cur.round} className={r.round === cur.round ? 'on' : ''} onClick={() => setPicked(r.round)}>
        <b>Đợt {r.round}</b><small>{span(r)}</small>{r.round === live && !r.ended && now >= r.startsAt && now < r.endsAt && <em>Đang diễn ra</em>}
      </button>)}
    </div>}
    <div className={`bl-race-clock ${running || before ? '' : 'ended'}`} role="timer" aria-live="off">
      {running || before ? <><small>{before ? 'Bắt đầu sau' : 'Kết thúc sau'}</small><b>{days}</b><em>ngày</em><b>{clock}</b></>
        : <small>{cur.ended ? `Đợt ${cur.round} đã kết thúc · quà đã gửi vào Quà từ Admin` : `Đợt ${cur.round} đã kết thúc · đang chốt bảng`}</small>}
    </div>
    <p className="bl-race-sub">Đợt {cur.round}: từ 0h {vnDate(cur.startsAt)} đến {vnHour(cur.endsAt)}h {vnDate(cur.endsAt)}. {RACE_SIZE} HLV kiếm nhiều điểm Bi Lắc nhất trong đợt nhận quà theo hạng; mỗi đợt xếp hạng và trao quà riêng, máy chủ tự chốt và gửi quà. Bằng điểm thì ai đạt số điểm đó trước xếp trên.</p>
    <div className="bl-race-table" role="table">
      <div className="bl-race-row head" role="row"><span role="columnheader">Hạng</span><span role="columnheader">HLV</span><span role="columnheader">Điểm</span><span role="columnheader">Phần quà</span></div>
      {rows.map(({ rank, row, rewards, note }) => <div key={rank} role="row" className={`bl-race-row r${rank} ${row?.mine ? 'mine' : ''}`}>
        <span role="cell" className="bl-race-rank"><b>{rank}</b></span>
        <span role="cell" className="bl-race-name">{row ? <>{clubLogoUrl(row.club) && <img src={clubLogoUrl(row.club)!} alt=""/>}<span className={nameEffectClass(row.effect).trim() || undefined}>{row.name}</span><ImperialCrown name={row.name}/>{row.mine && <em>Bạn</em>}</> : <i>Chưa có</i>}</span>
        <span role="cell" className="bl-race-pts">{row ? money(row.points) : '—'}</span>
        <span role="cell" className="bl-race-gifts">{rewards.length ? bundle(rewards) : <i>{note || 'Đang cập nhật'}</i>}</span>
      </div>)}
    </div>
    <p className="bl-race-me">Bạn: <b>{money(cur.me.points)} điểm</b> trong đợt {cur.round} · {cur.me.rank ? <>hạng <b>{money(cur.me.rank)}</b></> : before ? 'đợt chưa bắt đầu' : running ? 'chưa có hạng (đá 1 lượt để có điểm)' : 'không có hạng'}</p>
  </section>;
}

export default function BilacPage({ fc, bilac, loadConfig, loadJackpot, loadRace, onPlay, onClaim, onShop, onRefresh }: Props) {
  const [config, setConfig] = useState<BilacConfig | null>(null);
  const [error, setError] = useState('');
  const [jackpot, setJackpot] = useState<ServerJackpot>({ pot: 0, feed: [] });
  const [busy, setBusy] = useState(false);
  const [landed, setLanded] = useState<BilacSymbol[]>([]);
  const [hitRow, setHitRow] = useState('');
  const [hitReward, setHitReward] = useState<BilacReward | null>(null); // quà vừa trúng: ô đó trong Danh sách quà sáng lên
  const [result, setResult] = useState<{ title: string; items: ResultItem[]; note: string; single?: BilacPlay } | null>(null);
  const [picking, setPicking] = useState<number | null>(null); // mốc đang mở hộp chọn quà
  const [quick, setQuick] = useState<number[]>([]); // Chọn nhanh: số lượt đặt cho từng phần quà của mốc đang mở
  useEffect(() => setQuick([]), [picking]);
  const [shopConfirm, setShopConfirm] = useState<BilacShopItem | null>(null); // ô shop đang hỏi xác nhận đổi
  const [refreshing, setRefreshing] = useState(false);
  const refresh = () => { if (refreshing) return; setRefreshing(true); onRefresh().finally(() => setRefreshing(false)); };
  const [effects, setEffects] = useState(() => { try { return localStorage.getItem(EFFECTS_KEY) !== 'off'; } catch { return true; } });
  const table = useRef<HTMLDivElement>(null);
  const side = useRef<HTMLElement>(null);
  // Cuộn ô quà vừa trúng vào tầm nhìn nếu danh sách đang bị cuộn khuất (điện thoại).
  useEffect(() => { if (hitReward) side.current?.querySelector('.bl-prize.is-won')?.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }, [hitReward]);

  useEffect(() => { loadConfig().then(setConfig).catch(e => setError((e as Error).message)); }, [loadConfig]);
  // Bảng Đua top: tải khi mở trang, sau mỗi lần điểm đổi và mỗi 30 giây khi tab đang mở.
  const [race, setRace] = useState<BilacRace | null>(null);
  useEffect(() => {
    let alive = true;
    const load = () => { if (document.visibilityState === 'visible') loadRace().then(r => { if (alive) setRace(r); }).catch(() => { /* lần sau thử lại */ }); };
    load(); const id = setInterval(load, 30000);
    return () => { alive = false; clearInterval(id); };
  }, [loadRace, bilac?.points]);
  useEffect(() => {
    let alive = true;
    const update = () => { if (document.visibilityState === 'visible') loadJackpot().then(j => { if (alive) setJackpot(j); }).catch(() => { /* lần sau thử lại */ }); };
    update(); const id = setInterval(update, 6000); // 6 giây: mỗi lần hỏi máy chủ cập nhật quỹ (ghi đĩa)
    return () => { alive = false; clearInterval(id); };
  }, [loadJackpot]);
  const toggleEffects = () => setEffects(on => { try { localStorage.setItem(EFFECTS_KEY, on ? 'off' : 'on'); } catch { /* bỏ qua */ } return !on; });

  // Diễn 3 quả bóng bay từ chân sân vào 3 ô, nảy qua các thanh rod; trả về khi bóng cuối vào ô.
  const animate = (balls: BilacSymbol[]) => new Promise<void>(resolve => {
    const host = table.current;
    if (!effects || !host || !host.animate) { resolve(); return; }
    const runs = balls.map((symbol, i) => {
      const ball = document.createElement('i'); ball.className = 'bl-ball'; host.appendChild(ball);
      const x = POCKET_X[symbol], wobble = () => (Math.random() - .5) * 26;
      const frames = [
        { left: '50%', top: '66%', transform: 'translate(-50%,-50%) scale(1)' },
        { left: `${50 + wobble() / 3}%`, top: '58%', offset: .3 },
        { left: `${50 + wobble() / 3}%`, top: '47%', offset: .58 },
        { left: `${(50 + x) / 2 + wobble() / 6}%`, top: '33%', offset: .82 },
        { left: `${x}%`, top: '20.3%', transform: 'translate(-50%,-50%) scale(.6)' },
      ];
      const run = ball.animate(frames, { duration: 1100, delay: i * 320, easing: 'cubic-bezier(.3,.6,.4,1)', fill: 'forwards' });
      run.onfinish = () => setLanded(prev => [...prev, symbol]);
      return run.finished.catch(() => undefined).then(() => setTimeout(() => ball.remove(), 900));
    });
    Promise.all(runs).then(() => setTimeout(resolve, 350));
  });

  const play = async (count: number, mode: 'fc' | 'free') => {
    if (busy || !config) return;
    setBusy(true); setLanded([]); setHitRow(''); setHitReward(null);
    try {
      const outcome = await onPlay(count, mode);
      if (!outcome) return;
      const first = outcome.plays[0];
      await animate(first.balls);
      setLanded(first.balls); setHitRow(first.row); setHitReward(first.reward);
      setJackpot(outcome.jackpot);
      const rewards = outcome.plays.map(p => p.reward);
      const jackpotWin = rewards.find(r => isJackpot(r) && 'fc' in r);
      const byRow = new Map<string, BilacReward[]>();
      for (const p of outcome.plays) byRow.set(p.row, [...(byRow.get(p.row) ?? []), p.reward]);
      const items = [...byRow].flatMap(([row, list]) => {
        const pts = config.rows.find(r => r.id === row)?.points ?? outcome.plays.find(p => p.row === row)?.points ?? 0;
        return summarizeBilac(list).map(reward => ({ reward, points: pts }));
      }).sort((a, b) => Number(isJackpot(b.reward)) - Number(isJackpot(a.reward)) || (b.points ?? 0) - (a.points ?? 0));
      setResult({ title: count > 1 ? `Kết quả ${count} lượt` : 'Kết quả lượt đá', items,
        note: `+${money(outcome.points)} điểm${jackpotWin ? ` · Trúng ${bilacRewardText(jackpotWin)}!` : ''}`, single: outcome.plays.length === 1 ? first : undefined });
    } finally { setBusy(false); }
  };
  // many: chọn nhanh nhiều lượt của mốc (mỗi phần tử = phần quà của 1 lượt), máy chủ gộp quà và trả một lần.
  const claim = async (index: number, choice: number | null, many?: number[]) => {
    if (busy) return;
    setBusy(true);
    try { const rewards = await onClaim(index, choice, many); if (rewards) { setPicking(null); setResult({ title: `Quà tích lũy · Mốc ${money(config?.milestones[index]?.points ?? 0)} điểm${many && many.length > 1 ? ` · nhận nhanh ${many.length} lượt` : ''}`, items: rewards.map(reward => ({ reward, points: null })), note: '' }); } }
    finally { setBusy(false); }
  };

  const rows = config?.rows ?? [];
  const milestones = config?.milestones ?? [];
  const points = bilac?.points ?? 0;
  const roundSize = config?.round ?? milestones.at(-1)?.points ?? 1;
  const available = (i: number) => bilacAvailable(points, milestones[i], bilac?.claimed[i], roundSize);
  const msState = (i: number) => available(i) > 0 ? 'ready' : points >= milestones[i].points ? 'done' : 'locked';
  const round = bilacRound(points, roundSize);
  // Mốc vòng (điểm cao nhất, 1.250): lượt chọn quà của mốc này cũng là lượt đổi Shop quà tích lũy đặc biệt.
  const roundIdx = milestones.length ? milestones.reduce((best, m, i) => m.points >= milestones[best].points ? i : best, 0) : -1;
  const turns = roundIdx >= 0 ? available(roundIdx) : 0;
  const shop = config?.shop ?? [];
  const buyShop = async (item: BilacShopItem) => {
    if (busy) return;
    setBusy(true);
    try { const out = await onShop(item.id); if (out) { setShopConfirm(null); setConfig(c => c ? { ...c, shop: out.shop } : c); setResult({ title: `Shop quà tích lũy đặc biệt · Mốc ${money(item.unlock)} điểm`, items: out.rewards.map(reward => ({ reward, points: null })), note: '' }); } }
    finally { setBusy(false); }
  };
  const bundle = (rewards: BilacReward[]) => <span className="bl-bundle">{rewards.map((r, k) => <RewardChip key={k} compact reward={r}/>)}</span>;
  const singles = milestones.map((m, i) => [m, i] as [BilacMilestone, number]).filter(([m]) => m.options.length === 1);
  const multis = milestones.map((m, i) => [m, i] as [BilacMilestone, number]).filter(([m]) => m.options.length > 1);
  const triples = useMemo(() => rows.filter(r => r.kind === 'triple'), [rows]);
  const pairs = useMemo(() => rows.filter(r => r.kind === 'pair'), [rows]);
  const mixed = rows.find(r => r.kind === 'mixed');
  const wonIndex = (row: typeof rows[number]) => hitReward && hitRow === row.id ? row.rewards.findIndex(r => sameReward(r, hitReward)) : -1;
  const rowView = (row: typeof rows[number]) => <li key={row.id} className={`bl-row ${row.kind} ${row === pairs[0] || row === mixed ? 'grp' : ''} ${hitRow === row.id ? 'is-hit' : ''}`}>
    <span className="bl-combo">{row.kind === 'mixed' ? <><SymbolIcon symbol="?" size="sm"/><b>#</b><SymbolIcon symbol="?" size="sm"/><b>#</b><SymbolIcon symbol="?" size="sm"/></>
      : <><SymbolIcon symbol={row.symbol!} size="sm"/><b>x{row.kind === 'triple' ? 3 : 2}</b>{row.kind === 'pair' && <><SymbolIcon symbol="?" size="sm"/><b>x1</b></>}</>}</span>
    <span className="bl-rewards">{row.rewards.map((r, i) => <span key={i} className={`bl-prize ${i === wonIndex(row) ? 'is-won' : ''}`}>
      <RewardChip compact reward={isJackpot(r) ? { ...r, ...(r.jackpot === 'special' ? { fc: jackpot.pot } : { fc: Math.floor(jackpot.pot / 10) }) } : r}/></span>)}</span>
    <span className="bl-points"><small>Điểm</small>+{row.points}</span>
  </li>;

  return <section className="workspace bilac-page" aria-label="Sự kiện Bi Lắc">
    <div className="bl-top">
    <div className="bl-stage">
      <div className="bl-table"><div className="bl-board" ref={table}>
        {/* Bảng quỹ = ảnh pot-plate.webp (chữ "GIẢI ĐẶC BIỆT" + đồng FC vẽ sẵn); số FC ghi sau vạch, Giải Phụ ghi dưới bảng. */}
        <header className="bl-pot" aria-live="polite">
          <span className="bl-pot-label">Giải Đặc Biệt</span>
          <b>{money(jackpot.pot)} FC</b>
          <small>Giải Phụ {money(Math.floor(jackpot.pot / 10))} FC</small>
        </header>
        <div className="bl-pockets">{ORDER.map(symbol => <span key={symbol} className={`bl-pocket ${landed.includes(symbol) ? 'is-lit' : ''}`} style={{ left: `${POCKET_X[symbol]}%` }}>
          <SymbolIcon symbol={symbol}/>{landed.filter(s => s === symbol).length > 0 && <em>{landed.filter(s => s === symbol).length}</em>}</span>)}</div>
        {RODS.map((rod, r) => <div key={r} className={`bl-men r${r}`} aria-hidden="true" style={{ top: `${rod.y}%`, left: `${rod.l}%`, width: `${rod.r - rod.l}%` }}>
          {rod.men.map(([x, team], k) => <img key={k} className="bl-fig" src={asset(`/assets/bilac/man-${team}.png`)} alt="" style={{ left: `${x * 100}%`, height: `${rod.h}cqw` }}/>)}</div>)}
        <i className="bl-kicker" aria-hidden="true"/>
      </div></div>
      {/* Hàng dưới bàn: 2 khung người trúng giải gần nhất + khung FC / Tổng điểm. */}
      <div className="bl-info">
        <div className="bl-feed">{(['special', 'mini'] as const).map(kind => {
          // Ô trái: người trúng Giải Đặc Biệt gần nhất; ô phải: người trúng Giải Phụ gần nhất (trong 10 lượt trúng máy chủ giữ).
          const prize = kind === 'special' ? 'Giải Đặc Biệt' : 'Giải Phụ';
          const w = jackpot.feed.find(f => (f.kind === 'special') === (kind === 'special'));
          return w ? <p key={kind} className={w.mine ? 'mine' : ''}><Gift aria-hidden="true"/>
            <span>Chúc mừng {w.mine ? <b>bạn</b> : <>HLV <b>{w.name}</b></>} đã trúng {prize} {money(w.amount)} FC</span></p>
            : <p key={kind} className="hint"><Gift aria-hidden="true"/><span>{kind === 'special' ? 'Đá trúng 3 ô Special để nhận cả quỹ Giải Đặc Biệt.' : 'Đá trúng 2 ô Special để nhận Giải Phụ.'}</span></p>;
        })}</div>
        <div className="bl-stats">
          <span className="bl-stats-fc">FC: {money(fc)}
            <button type="button" className={`bl-refresh ${refreshing ? 'is-spin' : ''}`} onClick={refresh} disabled={refreshing || busy} title="Tải lại số FC" aria-label="Tải lại số FC"><RefreshCw aria-hidden="true"/></button></span>
          <span className="bl-stats-pts">Tổng điểm: {money(points)}</span>
        </div>
      </div>
      <div className="bl-controls">
        <div className="bl-buttons">
          {/* Theo ảnh mẫu người dùng 2026-12-11: nút Tắt hiệu ứng (biểu tượng tròn + chữ đỏ viền trắng) trên ô "Số lượt chơi miễn phí". */}
          <button type="button" className={`bl-effects ${effects ? '' : 'off'}`} onClick={toggleEffects} aria-pressed={!effects}>{effects ? <EyeOff aria-hidden="true"/> : <Eye aria-hidden="true"/>}<span>{effects ? 'Tắt hiệu ứng' : 'Bật hiệu ứng'}</span></button>
          <p className="bl-freebox">Số lượt chơi miễn phí: {bilac ? (bilac.freeToday ? 1 : 0) : '…'}</p>
          <button type="button" className="bl-play free" title="1 lượt mỗi ngày" disabled={busy || !bilac?.freeToday} onClick={() => void play(1, 'free')}>{!bilac ? 'Đang tải…' : bilac.freeToday ? 'Chơi miễn phí' : 'Hết lượt miễn phí'}</button>
          {(config?.prices ?? []).map(p => <button key={p.count} type="button" className={`bl-play p${p.count}`} disabled={busy || fc < p.price} onClick={() => void play(p.count, 'fc')}><b>{money(p.price)} FC</b><small>{p.count} lần</small></button>)}
        </div>
      </div>
    </div>
    <div className="bl-sidecol">
    <span className="bl-logo" role="img" aria-label="Bi Lắc FCO"><img src={asset('/assets/bilac/logo-v3.webp')} alt=""/></span>
    <aside className="bl-side" ref={side}>
      <h2>Danh sách quà</h2>
      {error && <p className="bl-error" role="alert">{error}</p>}
      <ul className="bl-rows bl-rowlist">{[...triples, ...pairs, ...(mixed ? [mixed] : [])].map(rowView)}</ul>
    </aside>
    </div>
    </div>
    <section className="bl-ms" aria-label="Quà tích lũy">
      <h2 className="bl-ms-title">Quà tích lũy</h2>
      {/* Đầu mục theo ảnh mẫu người dùng 2026-12-11: tiêu đề là ảnh ms-title.webp, thanh điểm trái cam / phải vàng nhạt. */}
      <p className="bl-ms-sub">Chỉ cần tích lũy đủ điểm bạn sẽ nhận được những phần quà tương ứng</p>
      <div className="bl-ms-score"><b>Tổng điểm hiện có: {money(points)}</b><span><span>Số vòng tích lũy: <em>{money(round.done)}</em></span><span>Số điểm cần để hoàn thành vòng tiếp theo: <em>{money(round.next)}</em></span></span></div>
      <div className="bl-ms-top">{singles.map(([m, i]) => <button key={i} type="button" className={`bl-ms-single ${msState(i)}`} disabled={busy || available(i) < 1} onClick={() => void (available(i) >= BL_MS_QUICK_MIN ? claim(i, null, Array<number>(Math.min(available(i), BL_MS_QUICK_MAX)).fill(0)) : claim(i, null))}>
        {bundle(m.options[0])}
        <span className="bl-ms-label"><b>{money(m.points)} điểm</b>{m.once && <small>Nhận 1 lần duy nhất</small>}{available(i) > 0 && <small>Bấm để nhận{available(i) >= BL_MS_QUICK_MIN ? ` ×${Math.min(available(i), BL_MS_QUICK_MAX)}` : ''}</small>}</span>
      </button>)}</div>
      <div className="bl-ms-grid">{multis.map(([m, i]) => <div key={i} className={`bl-ms-pick ${msState(i)}`}>
        <div className="bl-ms-options">{m.options.map((rewards, o) => <span key={o}>{bundle(rewards)}</span>)}</div>
        <button type="button" className="bl-ms-label" onClick={() => setPicking(i)}><b>{money(m.points)} điểm (chọn 1 trong {m.options.length})</b><small>Số lần có thể chọn quà: {available(i)}</small></button>
      </div>)}</div>
      {/* Shop quà tích lũy đặc biệt (người dùng 2026-12-11, theo ảnh mẫu): ô mở khoá theo tổng điểm, đổi 1 ô = trừ 1 lượt chọn quà của mốc vòng (1.250),
          mỗi ô 1 lần (202612110003_fco_bilac_shop.sql). Quà do người dùng gửi sau — chưa có thì báo đang cập nhật. */}
      {roundIdx >= 0 && <div className="bl-shop">
        <h3 className="bl-shop-title"><span>Shop quà tích lũy đặc biệt</span></h3>
        <p className="bl-shop-turns">Số lần có thể chọn quà: <b>{turns}</b></p>
        <div className={`bl-shop-round ${msState(roundIdx)}`}>
          <div className="bl-ms-options">{milestones[roundIdx].options.map((rewards, o) => <span key={o}>{bundle(rewards)}</span>)}</div>
          <button type="button" className="bl-shop-plate" onClick={() => setPicking(roundIdx)}>{money(roundSize)} điểm (chọn 1 trong {milestones[roundIdx].options.length})</button>
        </div>
        <p className="bl-shop-hint">Bạn có thể chọn quà này sau khi đạt số điểm tương ứng:</p>
        {shop.length ? <div className="bl-shop-grid">{shop.map(item => {
          const open = points >= item.unlock;
          return <div key={item.id} className={`bl-shop-item${open ? ' is-open' : ' is-locked'}${item.claimed ? ' is-claimed' : ''}${open && !item.claimed && turns > 0 ? ' is-ready' : ''}`}>
            {bundle(item.rewards)}
            <span className="bl-shop-unlock">Mở khóa sau {money(item.unlock)} điểm</span>
            <button type="button" className="bl-shop-btn" disabled={busy || !open || item.claimed || turns < 1} onClick={() => setShopConfirm(item)}
              title={item.claimed ? 'Đã đổi (mỗi quà 1 lần)' : !open ? `Cần ${money(item.unlock)} điểm` : turns < 1 ? `Hết lượt chọn quà ở mốc ${money(roundSize)} điểm` : 'Đổi quà'}>Đã đổi {item.claimed ? 1 : 0}/1</button>
          </div>;
        })}</div> : <p className="bl-shop-empty">Quà shop đang được cập nhật.</p>}
        <ul className="bl-shop-notes">
          <li><span aria-hidden="true">🔹</span> Lưu ý: Lượt đổi quà sẽ được trừ từ lượt đổi quà của mốc {money(roundSize)} điểm. Số lần chọn quà ở mốc {money(roundSize)} đang có: {turns}</li>
          <li><span aria-hidden="true">📌</span> Ví dụ: Nếu ở mốc {money(roundSize)} điểm bạn có 5 lượt đổi, khi đủ điểm và muốn đổi quà ở mốc {money(shop[0]?.unlock ?? roundSize * 5)}, bạn sẽ mất 1 lượt, còn lại 4 lượt.</li>
        </ul>
      </div>}
      {race && <BilacRaceBoard race={race} bundle={bundle}/>}
    </section>
    {shopConfirm && <div className="bl-result" role="dialog" aria-modal="true" aria-label="Đổi quà shop" onClick={() => setShopConfirm(null)}>
      <div className="bl-pick" onClick={e => e.stopPropagation()}>
        <button type="button" className="icon-button" aria-label="Đóng" onClick={() => setShopConfirm(null)}><X/></button>
        <h3>Shop quà tích lũy đặc biệt</h3>
        <p>Đổi quà mốc {money(shopConfirm.unlock)} điểm? Trừ 1 lượt chọn quà ở mốc {money(roundSize)} điểm (đang có {turns}). Mỗi quà chỉ đổi được 1 lần.</p>
        <div className="bl-pick-list"><div className="bl-pick-item">
          <div className="bl-pick-rewards">{shopConfirm.rewards.map((r, k) => <RewardTile key={k} reward={r}/>)}</div>
          <button type="button" className="primary-button" disabled={busy || turns < 1} onClick={() => void buyShop(shopConfirm)}>Đổi quà</button>
        </div></div>
      </div>
    </div>}    {picking !== null && milestones[picking] && <div className="bl-result" role="dialog" aria-modal="true" aria-label="Chọn quà tích lũy" onClick={() => setPicking(null)}>
      <div className="bl-pick" onClick={e => e.stopPropagation()}>
        <button type="button" className="icon-button" aria-label="Đóng" onClick={() => setPicking(null)}><X/></button>
        <h3>Mốc {money(milestones[picking].points)} điểm</h3>
        {(() => {
          // Chọn nhanh (người dùng 2026-12-12, như Cờ tỷ phú / Đường chuyền siêu sao): còn từ 2 lượt thì mỗi phần quà có −/+/Tất cả để đặt số lượt,
          // bấm "Nhận nhanh N lượt" nhận một lần (tối đa 100 lượt mỗi lần, 202612120002_fco_bilac_ms_quick.sql). Còn 1 lượt: bấm Chọn như cũ.
          const opts = milestones[picking].options, left = available(picking), quickMode = left >= BL_MS_QUICK_MIN, cap = Math.min(left, BL_MS_QUICK_MAX);
          const counts = opts.map((_, o) => quick[o] ?? 0), total = counts.reduce((n, c) => n + c, 0);
          const bump = (o: number, delta: number) => { const others = total - counts[o]; setQuick(counts.map((c, k) => k === o ? Math.max(0, Math.min(c + delta, cap - others)) : c)); };
          return <>
            {quickMode
              ? <p><b>Chọn nhanh</b> · còn <b>{left}</b> lượt · đã chọn <b>{total}</b>{left > BL_MS_QUICK_MAX ? ` (tối đa ${BL_MS_QUICK_MAX} lượt mỗi lần)` : ''}. Đặt số lượt cho từng phần quà rồi bấm Nhận nhanh.</p>
              : <p>Chọn 1 trong {opts.length} phần quà · Số lần có thể chọn: {left}</p>}
            {picking === roundIdx && shop.length > 0 && <p className="bl-pick-note">Lượt nhận ở mốc này cũng là lượt đổi Shop quà tích lũy đặc biệt.</p>}
            <div className="bl-pick-list">{opts.map((rewards, o) => <div key={o} className={`bl-pick-item${quickMode && counts[o] > 0 ? ' is-on' : ''}`}>
              <div className="bl-pick-rewards">{rewards.map((r, k) => <RewardTile key={k} reward={r}/>)}</div>
              {quickMode
                ? <div className="bl-pick-qty" role="group" aria-label={`Số lượt chọn quà ${o + 1}`}>
                    <button type="button" disabled={busy || !counts[o]} onClick={() => bump(o, -1)} aria-label="Bớt 1">−</button>
                    <b>{counts[o]}</b>
                    <button type="button" disabled={busy || total >= cap} onClick={() => bump(o, 1)} aria-label="Thêm 1">+</button>
                    <button type="button" className="is-all" disabled={busy} onClick={() => setQuick(opts.map((_, k) => k === o ? cap : 0))}>Tất cả</button>
                  </div>
                : <button type="button" className="primary-button" disabled={busy || left < 1} onClick={() => void claim(picking, o)}>Chọn</button>}
            </div>)}</div>
            {quickMode && <div className="bl-pick-foot"><button type="button" className="primary-button" disabled={busy || !total}
              onClick={() => void claim(picking, null, counts.flatMap((n, o) => Array.from({ length: n }, () => o)))}>Nhận nhanh {total || ''} lượt</button></div>}
          </>;
        })()}
      </div>
    </div>}
    {result && <div className="bl-result" role="dialog" aria-modal="true" aria-label={result.title} onClick={() => setResult(null)}>
      <div className={`bl-res bl-congrats${result.single ? ' single' : ''}`} onClick={e => e.stopPropagation()}>
        <button type="button" className="icon-button" aria-label="Đóng" onClick={() => setResult(null)}><X/></button>
        <h3>Chúc mừng bạn đã nhận được</h3>
        {result.single ? <SingleResult play={result.single}/> : <>
          <p className="bl-cg-sub">{result.title}{result.note && ` · ${result.note}`}</p>
          <ul className="bl-res-list">{result.items.map((item, i) => <ResultCard key={i} item={item}/>)}</ul>
          <button type="button" className="primary-button" onClick={() => setResult(null)}>OK</button>
        </>}
      </div>
    </div>}
  </section>;
}
