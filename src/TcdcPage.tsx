import { useCallback, useEffect, useRef, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import type { Card } from './game';
import { fetchJackpot, fetchTcdcRace, tcdcChoose, tcdcClaim, tcdcDraft, tcdcMission, tcdcPlay, tcdcShop, tcdcState, tcdcWheel, tcdcWheelClaim } from './wallet';
import type { ServerJackpot, TcdcDraftResult, TcdcRace as TcdcRaceData, TcdcResult, TcdcShot, TcdcState } from './wallet-state';
import { TCDC_DAILY, TCDC_GIFTS, TCDC_LEVELS, TCDC_MILESTONES, TCDC_RING, TCDC_SHOP } from './tcdc-prizes';
import { ChooseDialog, DailyDialog, HistoryDialog, MilestoneDialog, MissionDialog, ResultDialog, ShopDialog, StageDialog, WheelDialog, extraTiles, msName, tcdcPicks, wheelAngle } from './TcdcDialogs';
import type { Shown } from './TcdcDialogs';
import type { TcssRun } from './TcssPage';
import TcdcAccum from './TcdcAccum';
import TcdcGuide, { TCDC_COST } from './TcdcGuide';
import TcdcModal, { preloadTcdcModal } from './TcdcModal';
import TcdcPick from './TcdcPick';
import TcdcRace, { TCDC_RACE_GAP, TCDC_RACE_TOP } from './TcdcRace';
import TcdcSnow from './TcdcSnow';
import { CountUp, FlyStars, Glint, TcdcLights, TcdcLogo, TcdcTableFx, tcdcCalm, useRise } from './TcdcFx';
import RollingNumber from './RollingNumber';
import { JACKPOT_WARM } from './vqtg';
import './tcdc.css';

// Sự kiện "Thăng cấp đỉnh cao" (người dùng 2026-12-24) — giao diện theo ảnh thiết kế; luật chơi + quà ở máy chủ 202612240012_fco_tcdc.sql (hàm fco_tcdc_*), hộp thoại ở TcdcDialogs.tsx.
// Nền ghép từ 2 ảnh người dùng gửi thành một dải 1920 × 8020 (ảnh dưới nối vào hàng 4.700 của ảnh trên bằng phần trong suốt sẵn có; bỏ 70 hàng đen ở đỉnh), cắt 6 mảnh liền nhau. 2026-12-24: co đoạn chuyển màu 2850–5650 lại 1703 px (người dùng kéo Quà tích lũy + Shop lên sát), dải còn 6317, bỏ mảnh bg-4.
// Toàn trang dùng MỘT hệ toạ độ: px của dải nền, gốc ở góc trên trái. Giao diện đầu trang dùng px của ảnh thiết kế 1905 × 942 (có thanh trên cao 70): box(x, y, w, h) tự trừ 70.
const A = (file: string) => `${import.meta.env.BASE_URL}assets/tcdc/${file}`;
export const TCDC_H = 6317;
const TCDC_SLICES = [
  { file: 'bg-1.webp', y: 0, h: 1349 },    // cảnh tuyết + bàn tròn 8 bệ + dải lụa
  { file: 'bg-2.webp', y: 1349, h: 1471 }, // nền đỏ sẫm, cây thông xoắn vàng (trái) / đỏ (phải)
  { file: 'bg-3.webp', y: 2820, h: 1187 },
  { file: 'bg-5.webp', y: 4007, h: 1136 }, // cây thông xoắn đỏ (trái), ngôi sao vàng (phải)
  { file: 'bg-6.webp', y: 5143, h: 1174 }, // sân vận động + pháo hoa
] as const;
// Mục Đua top (src/TcdcRace.tsx) nằm giữa Shop và Tuyển chọn: khi có bảng, chèn mảng nền đỏ bg-4 ở hàng 4.007 và đẩy phần dưới xuống đúng bề cao đó.
const RACE_AT = 4007, RACE_BG = 1396;
const slices = (race: boolean) => race ? [...TCDC_SLICES.filter(p => p.y < RACE_AT), { file: 'bg-4.webp', y: RACE_AT, h: RACE_BG }, ...TCDC_SLICES.filter(p => p.y >= RACE_AT).map(p => ({ ...p, y: p.y + RACE_BG }))] : TCDC_SLICES;
const slice = (y: number, h: number) => ({ '--y': y, '--h': h }) as CSSProperties;

const U = (file: string) => A(`ui/${file}.webp`), Q = (file: string) => A(`qua/${file}.webp`);
const BAR = 70;
const LOGO_ALT = 'Thăng cấp đỉnh cao · 24.12.2026 - 02.01.2027';
const JP_HOT = 10_000;  // quỹ từ mức này mới nổ (fco_tcdc_rules: jackpot.min)
const JP_POLL_MS = 15_000;  // hỏi quỹ Jackpot; giữa hai lần hỏi số tự chạy lên (RollingNumber)
const s = (n: number) => `calc(var(--s) * ${n})`;
const box = (x: number, y: number, w: number, h: number): CSSProperties => ({ left: s(x), top: s(y - BAR), width: s(w), height: s(h) });
const fmt = (n: number) => n.toLocaleString('vi-VN');
const FONT = 'https://fonts.googleapis.com/css2?family=Work+Sans:wght@400..900&display=swap';

// Bảng cấp (từ trên xuống 8 → 1): toạ độ ảnh thanh, huy hiệu, 2 dòng chữ — đo từ ảnh thiết kế.
const ROWS: { lv: number; row: [number, number, number, number]; em: [number, number, number, number]; text: number }[] = [
  { lv: 8, row: [89, 375, 399, 77], em: [111, 379, 63, 72], text: 406 },
  { lv: 7, row: [89, 453, 399, 59], em: [116, 452, 52, 60], text: 467 },
  { lv: 6, row: [89, 512, 399, 59], em: [118, 512, 47, 58], text: 525 },
  { lv: 5, row: [89, 570, 399, 59], em: [121, 572, 42, 56], text: 584 },
  { lv: 4, row: [89, 629, 399, 59], em: [119, 631, 45, 56], text: 643 },
  { lv: 3, row: [89, 688, 399, 59], em: [120, 692, 44, 51], text: 702 },
  { lv: 2, row: [89, 747, 399, 59], em: [122, 752, 41, 50], text: 761 },
  { lv: 1, row: [89, 806, 399, 59], em: [120, 811, 44, 51], text: 0 },
];
// Góc trên trái của 8 thẻ quà (76 × 122); nhãn điểm nằm ngay dưới thẻ.
const SLOTS: [number, number][] = [[698, 355], [811, 205], [1076, 144], [1326, 203], [1442, 353], [1345, 513], [1066, 565], [802, 509]];
const PLAYS = [
  { n: 1, fc: 20, img: 'btn-spin1', at: [1487, 797, 92, 50] },
  { n: 10, fc: 190, img: 'btn-spin10', at: [1606, 797, 92, 50] },
  { n: 50, fc: 900, img: 'btn-spin50', at: [1487, 851, 92, 50] },
  { n: 100, fc: 1800, img: 'btn-spin100', at: [1606, 851, 92, 50] },
] as const;
// tip: bảng thông tin hiện khi rê chuột / chạm vào thẻ (chữ đúng ảnh người dùng gửi 38.png, 39.png).
const CARDS = [
  { id: 'star', name: 'Thẻ Cơ Hội', x: 573, tip: ['Nhận ở mốc quà tích lũy 200 điểm.', 'Khi dùng thẻ này hệ thống sẽ quay cho bạn 2 lần và bạn có thể Chọn xem mình thích quà ở lần quay nào.',
    'Ví dụ: Nếu bạn quay 50 lượt, hệ thống sẽ cho bạn xem Bộ quà A và Bộ quà B. Mỗi bộ 50 món. Bạn sẽ được lựa chọn 1 trong 2 bộ quà',
    'Mẹo: Dùng cùng lúc thẻ Cơ Hội + Khí Vận để loại bỏ 1 loại quà không thích và chọn đúng bộ quà bạn muốn nhận!'] },
  { id: 'heart', name: 'Thẻ Khí Vận', x: 734, tip: ['Nhận ở mốc quà tích lũy 500 điểm.', 'Khi dùng thẻ này bạn sẽ được bỏ ra 1 vị trí quà mà bạn không thích cho lượt quay kế tiếp. Lưu ý khi bạn lên cấp thì quà ở vị trí bạn bỏ cũng sẽ được áp dụng tương tự',
    'Ví dụ: Nếu bạn chọn bỏ các quà ở vị trí thứ 7 thì khi bạn quay hệ thống chỉ quay ra quà ở các vị trí còn lại (1,\u00a02,\u00a03,\u00a04,\u00a05,\u00a06,\u00a08) áp dụng cho tất cả các cấp.',
    'Mẹo: Dùng cùng lúc thẻ Cơ Hội + Khí Vận để loại bỏ 1 loại quà không thích và được chọn đúng bộ quà bạn muốn nhận!'] },
] as const;
// Chưa tải được trạng thái (máy chủ chưa có sự kiện, chưa đăng nhập): người chơi mới tinh.
const EMPTY: TcdcState = { points: 0, level: 1, plays: 0, paidPlays: 0, free: 0, cards: { chance: 0, luck: 0 }, badges: 0, draftOpened: 0, ms: {}, shop: {}, dayPaid: false,
  wheel: { earned: 0, used: 0, reached: 0, claimed: [] }, mission: { accepted: false, done: false }, pending: null, open: true };
type Panel = 'guide' | 'history' | 'stage' | 'daily' | 'wheel' | 'mission' | 'choose' | { ms: number } | { shop: number } | null;
// Hiệu ứng lượt chơi (4 video người dùng gửi, nền đen → hoà trộn screen): vòng xoáy lúc chờ, sét khi ra quà, pháo sáng 8 ô khi lên cấp, tia nổ khi trúng Giải đặc biệt / mini.
type Fx = 'spin' | 'lightning' | 'level-up' | 'jackpot';
const FX_MS: Record<Fx, number> = { spin: 1000, lightning: 1000, 'level-up': 1500, jackpot: 1900 };
const sleep = (ms: number) => new Promise<void>(ok => window.setTimeout(ok, ms));

export default function TcdcPage({ preview, name, fc, run, renderCard, onExit }: { preview: boolean; name: string; fc: number; run?: TcssRun; renderCard?: (card: Card) => ReactNode; onExit: () => void }) {
  const [sv, setSv] = useState<TcdcState | null>(null), st = sv ?? EMPTY;
  // Đang chiếu hiệu ứng thì giữ điểm / cấp cũ tới khi chiếu xong.
  const [held, setHeld] = useState<number | null>(null), points = held ?? st.points;
  const level = TCDC_LEVELS.filter(p => points >= p).length, next = TCDC_LEVELS[level], from = TCDC_LEVELS[level - 1];
  const [seen, setSeen] = useState(level);
  useEffect(() => setSeen(level), [level]);
  const [fx, setFx] = useState(true);
  const pageRef = useRef<HTMLElement>(null), live = fx && !tcdcCalm();
  useRise(pageRef, live);
  const [fly, setFly] = useState<number[] | null>(null);  // ô vừa trúng (−1 = quỹ Jackpot) → sao điểm bay
  const [use, setUse] = useState({ star: false, heart: false }), [skip, setSkip] = useState<number | null>(null);
  const [jp, setJp] = useState<ServerJackpot | null>(null);
  const [note, setNote] = useState('');
  const [tip, setTip] = useState<'star' | 'heart' | null>(null);
  // Điện thoại: chạm thẻ để mở bảng thông tin, chạm chỗ khác để tắt.
  useEffect(() => {
    if (!tip) return;
    const off = (e: PointerEvent) => { if (!(e.target as Element | null)?.closest?.('.tcdc-card-tip')) setTip(null); };
    document.addEventListener('pointerdown', off); return () => document.removeEventListener('pointerdown', off);
  }, [tip]);
  const [panel, setPanel] = useState<Panel>(null), [shown, setShown] = useState<Shown | null>(null);
  const [busy, setBusy] = useState(false), busyRef = useRef(false);
  const [video, setVideo] = useState<Fx | null>(null), [chase, setChase] = useState(-1), [hit, setHit] = useState<number[]>([]);
  const [rot, setRot] = useState(0), [spinning, setSpinning] = useState(false), [hits, setHits] = useState<number[]>([]);
  const alive = useRef(true);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  useEffect(preloadTcdcModal, []);
  const timer = useRef(0);
  // Phông của ảnh thiết kế (Work Sans, Google Fonts như phông chung của game): chỉ nạp khi mở trang này.
  useEffect(() => {
    if (document.querySelector('link[data-tcdc-font]')) return;
    const link = document.createElement('link');
    link.rel = 'stylesheet'; link.href = FONT; link.dataset.tcdcFont = '1';
    document.head.append(link);
  }, []);
  useEffect(() => {
    let alive = true;
    const load = () => { if (document.visibilityState === 'visible') fetchJackpot().then(r => { if (alive) setJp(r); }).catch(() => {}); };
    load();
    const t = window.setInterval(load, JP_POLL_MS);
    return () => { alive = false; window.clearInterval(t); };
  }, []);
  // Đua top 2 đợt: tải lúc mở trang + mỗi 60 giây (máy chủ chưa chạy migration thì không hiện mục này).
  const [race, setRace] = useState<TcdcRaceData | null>(null);
  useEffect(() => {
    if (!run) return;
    let on = true;
    const get = () => { if (document.visibilityState === 'visible') fetchTcdcRace().then(r => { if (on) setRace(r.rounds.length ? r : null); }).catch(() => {}); };
    get();
    const t = window.setInterval(get, 60_000);
    return () => { on = false; window.clearInterval(t); };
  }, [!!run]);
  const toRace = () => { const page = pageRef.current, el = page?.querySelector<HTMLElement>('.tcdc-race'); if (!page || !el) { say('Bảng đua top chưa mở.'); return; }
    page.scrollTo({ top: page.scrollTop + el.getBoundingClientRect().top - page.getBoundingClientRect().top - (page.querySelector('.tcdc-bar')?.clientHeight ?? 0) - 8, behavior: live ? 'smooth' : 'auto' }); };
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const say = (text: string) => { setNote(text); window.clearTimeout(timer.current); timer.current = window.setTimeout(() => setNote(''), 2600); };

  // run (App.runTcss) đổi mỗi lần App vẽ lại: giữ trong ref để load không chạy lại liên tục.
  const runRef = useRef(run); runRef.current = run;
  const load = useCallback(async () => {
    if (!runRef.current) return;
    try {
      const r = await tcdcState(); if (!alive.current) return;
      setSv(r.state); if (r.jackpot) setJp(r.jackpot);
      if (r.wallet && runRef.current) await runRef.current(async () => r);   // vừa trao quà hằng ngày: cập nhật ví + kho
      if (r.daily && alive.current) setShown({ line: 'Quà hằng ngày', tiles: extraTiles(r), extra: [], at: Date.now() });
    } catch { /* máy chủ chưa có sự kiện: để trạng thái trống */ }
  }, []);
  useEffect(() => { void load(); }, [load]);
  // Tải sẵn video hiệu ứng để lượt chơi đầu không bị trễ.
  useEffect(() => { if (fx) for (const v of Object.keys(FX_MS)) void fetch(A(`video/${v}.mp4`)).then(r => r.blob()).catch(() => {}); }, [fx]);
  // Còn 2 bộ quà Thẻ cơ hội chưa chọn (vd. tải lại trang giữa chừng) → mở hộp chọn.
  useEffect(() => { if (st.pending) setPanel(p => p ?? 'choose'); }, [st.pending]);

  const act = async <T extends Pick<TcdcResult, 'state' | 'jackpot' | 'wallet' | 'save'>>(task: () => Promise<T>): Promise<T | null> => {
    if (!run) { say('Cần đăng nhập để chơi sự kiện.'); return null; }
    if (busyRef.current) return null;
    busyRef.current = true; setBusy(true);
    try {
      const out = await run(task);
      if (!alive.current) return null;
      if (out) { setSv(out.state); if (out.jackpot) setJp(out.jackpot); } else void load();
      return out;
    } finally { busyRef.current = false; if (alive.current) setBusy(false); }
  };
  const animOn = () => fx && !tcdcCalm();
  // Chiếu kết quả: sét + sáng ô trúng → (lên cấp) pháo sáng, đổi bàn → hộp kết quả.
  const reveal = async (out: TcdcResult, shots: TcdcShot[], before: number, t0: number, line: string) => {
    const after = TCDC_LEVELS.filter(p => out.state.points >= p).length, up = after > before;
    if (animOn()) {
      const wait = FX_MS.spin - (Date.now() - t0);
      if (wait > 0) await sleep(wait);
      if (!alive.current) return;
      const jackpot = shots.some(x => x.jackpot);
      setChase(-1); setHit([...new Set(shots.filter(x => x.lv === before && x.slot >= 0).map(x => x.slot))]);
      setFly([...new Set(shots.filter(x => x.lv === before || x.jackpot).map(x => x.slot))]);
      if (!up) setHeld(null);  // điểm chạy lên cùng lúc sao bay tới; lên cấp thì chờ xong tia sét mới đổi bàn
      setVideo(jackpot ? 'jackpot' : 'lightning'); await sleep(FX_MS[jackpot ? 'jackpot' : 'lightning']);
      if (!alive.current) return;
      setHeld(null); setHit([]);
      if (up) { setVideo('level-up'); await sleep(FX_MS['level-up']); }
      if (!alive.current) return;
    }
    setShown({ line, shots, extra: extraTiles(out), level: up ? after : undefined, at: Date.now() });
  };
  const calm = () => { setVideo(null); setChase(-1); setHit([]); setFly(null); setHeld(null); };
  const playing = video !== null;
  const play = async (count: number, free = false) => {
    if (playing || busyRef.current) return;
    if (st.pending) { setPanel('choose'); return; }
    if (use.heart && skip === null) { say('Thẻ khí vận: hãy bấm chọn 1 ô quà trên bàn để loại.'); return; }
    if (!run) { say('Cần đăng nhập để chơi sự kiện.'); return; }
    setPanel(null); setHeld(st.points); setSeen(level);
    const t0 = Date.now(), before = level;
    if (animOn()) { setVideo('spin'); setChase(0); }
    try {
      const out = await act(() => tcdcPlay(count, { free, chance: use.star, skip: use.heart ? skip : null }));
      if (!out) return;
      setUse({ star: false, heart: false }); setSkip(null);
      if (out.pending) { setPanel('choose'); return; }
      await reveal(out, out.plays ?? [], before, t0, `${fmt(count)} lượt · +${fmt(out.points ?? 0)} điểm`);
    } finally { if (alive.current) calm(); }
  };
  const choose = async (set: number) => {
    if (playing) return;
    const before = level; setHeld(st.points);
    try {
      const out = await act(() => tcdcChoose(set));
      if (!out) return;
      setPanel(null);
      await reveal(out, out.plays ?? [], before, 0, `Thẻ cơ hội · bộ ${set + 1} · +${fmt(out.points ?? 0)} điểm`);
    } finally { if (alive.current) calm(); }
  };
  // Ô sáng chạy vòng quanh bàn trong lúc chờ máy chủ.
  useEffect(() => { if (chase < 0) return; const t = window.setTimeout(() => setChase(c => c < 0 ? c : (c + 1) % 8), 85); return () => window.clearTimeout(t); }, [chase]);
  const claim = async (at: number, choices: number[]) => {
    const out = await act(() => tcdcClaim(at, choices)); if (!out) return;
    const options = TCDC_MILESTONES.find(m => m.points === at)!.options;
    if (tcdcPicks(out.state, at) < 1) setPanel(null);
    setShown({ at: Date.now(), line: '', tiles: options.map((g, i) => ({ ...g, name: msName(g.name, out.rewards, choices.length), tag: `Mốc ${fmt(at)} điểm`, n: choices.filter(c => c === i).length })).filter(g => g.n), extra: extraTiles(out) });
  };
  const buy = async (item: number) => {
    const out = await act(() => tcdcShop(item)); if (!out) return;
    setPanel(null); setShown({ at: Date.now(), line: '', tiles: [{ ...TCDC_SHOP[item], tag: 'Shop' }], extra: extraTiles(out) });
  };
  const spin = async (n: number) => {
    if (spinning) return;
    const have = st.wheel.earned - st.wheel.used;
    if (sv && have < n) { say(have > 0 ? `Bạn chỉ còn ${have} lượt quay.` : 'Bạn chưa có lượt quay. Bấm hộp quà ở mốc đã mở để nhận lượt.'); return; }
    const out = await act(() => tcdcWheel(n)); if (!out?.slots?.length) return;
    const slots = out.slots, last = slots[slots.length - 1];
    setHits(slots); setRot(r => r + 360 * 5 + ((wheelAngle(last) - r % 360) + 360) % 360);
    if (animOn()) { setSpinning(true); await sleep(3300); if (!alive.current) return; setSpinning(false); }
    setShown({ at: Date.now(), line: `Vòng quay đặc biệt x ${n}`, tiles: TCDC_GIFTS.map((g, k) => ({ ...g, tag: 'Vòng quay', n: slots.filter(x => x === k).length })).filter(g => g.n), extra: extraTiles(out) });
  };
  const draft = (ids: number[]) => act<TcdcDraftResult>(() => tcdcDraft(ids));
  const wheelNew = st.wheel.earned - st.wheel.used + (st.wheel.reached - st.wheel.claimed.length);
  const priceOf = (n: 1 | 10 | 50 | 100) => n === 1 && sv && !st.paidPlays ? TCDC_COST.first : TCDC_COST[n];
  const winners = (['special', 'mini'] as const).map(kind => jp?.feed.find(w => w.kind === kind) ?? null);
  const daily = TCDC_DAILY[level - 1];

  return <section ref={pageRef} className={`workspace tcdc-page${fx ? '' : ' tcdc-nofx'}${live ? ' tcdc-live' : ''}${panel !== null || shown ? ' is-rest' : ''}`} aria-label="Sự kiện Thăng cấp đỉnh cao">
    <header className="tcdc-bar">
      <h1 className="tcdc-sr">Thăng cấp đỉnh cao</h1>
      {preview && <span className="tcdc-bar-note">Đang dựng · chỉ bản chạy thử</span>}
      {race && <button type="button" className="tcdc-bar-tab" style={{ left: s(548) }} onClick={toRace}>ĐUA TOP</button>}
      <button type="button" className="tcdc-bar-tab" style={{ left: s(770) }} onClick={() => setPanel('guide')}>HƯỚNG DẪN</button>
      <button type="button" className="tcdc-bar-tab" style={{ left: s(1045) }} onClick={() => run ? setPanel('history') : say('Cần đăng nhập để xem lịch sử.')}>LỊCH SỬ</button>
      <span className="tcdc-bar-user"><span>Hi&nbsp; {name}</span><i aria-hidden="true">|</i><button type="button" onClick={onExit} title="Thoát sự kiện, về trang chủ">ĐĂNG XUẤT</button></span>
      <button type="button" className="tcdc-bar-exit" onClick={onExit} aria-label="Thoát sự kiện, về trang chủ" title="Thoát · về trang chủ"><img src={U('logout')} alt="" draggable={false}/></button>
    </header>
    {fx && <TcdcSnow/>}
    {note && <p className="tcdc-toast" role="status">{note}</p>}
    <div className="tcdc-scene" style={{ '--total': TCDC_H + (race ? RACE_BG : 0) } as CSSProperties}>
      <i className="tcdc-side" aria-hidden="true" style={{ backgroundImage: `url(${A('bg-1.webp')})`, ...slice(0, 1349) }}/>
      <div className="tcdc-canvas">
        {slices(!!race).map((p, i) => <img key={p.file} className="tcdc-bg" src={A(p.file)} style={slice(p.y, p.h)} alt="" draggable={false} loading={i ? 'lazy' : 'eager'} decoding="async"/>)}
        {live && <TcdcLights/>}
        <div className="tcdc-ui">
          {/* Bàn tròn: 8 ô quà của cấp đang xem */}
          <img src={U('table')} alt="" style={box(663, 239, 892, 593)}/>
          {live && <TcdcTableFx/>}
          <div className="tcdc-now" key={`now-${seen}`}>
            <img src={U(`emblem-${seen}`)} alt="" style={box(1055, 297, 114, 116)}/>
            <span className="tcdc-now-cap" style={box(1063, 410, 98, 28)} aria-label={`Cấp ${seen}`}><img src={U(`cap-${seen}`)} alt=""/></span>
          </div>
          {TCDC_RING[seen - 1].map((g, i) => <button type="button" key={`${seen}-${i}`} className={`tcdc-slot${chase === i || hit.includes(i) ? ' is-lit' : ''}${use.heart && skip === i ? ' is-out' : ''}`} aria-pressed={use.heart ? skip === i : undefined} title={`${g.name} · +${g.points} điểm`}
            onClick={() => use.heart ? setSkip(v => v === i ? null : i) : say(`${g.name} · +${g.points} điểm`)} style={{ ...box(SLOTS[i][0], SLOTS[i][1], 76, 149), animationDelay: `${i * 40}ms`, '--i': i } as CSSProperties}>
            <img src={Q(g.img)} alt={g.name}/>{live && g.points >= 10 && <Glint src={Q(g.img)}/>}<b>{g.points} ĐIỂM</b>{use.heart && skip === i && <em>LOẠI</em>}
          </button>)}
          {video && <video key={video} className={`tcdc-video is-${video}`} src={A(`video/${video}.mp4`)} autoPlay muted playsInline loop={video === 'spin'} aria-hidden="true"/>}

          {live && fly && <FlyStars from={fly} slots={SLOTS}/>}

          {live ? <TcdcLogo alt={LOGO_ALT} style={box(54, 73, 719, 275)}/> : <img src={U('title')} alt={LOGO_ALT} className="tcdc-title" style={box(54, 73, 719, 275)}/>}

          {/* Bảng 8 cấp */}
          <img src={U('level-board-bg')} alt="" style={box(36, 291, 502, 670)}/>
          {ROWS.map(r => <button key={r.lv} type="button" className={`tcdc-level is-${r.lv}${r.lv === seen ? ' is-on' : ''}`} aria-pressed={r.lv === seen} aria-label={`Cấp ${r.lv}: xem trước quà`} onClick={() => setSeen(r.lv)} style={box(...r.row)}>
            <img className="tcdc-level-bg" src={U(`level-row-${r.lv}`)} alt=""/>
            <i className="tcdc-level-ring" aria-hidden="true"/>
            <img className="tcdc-level-em" src={U(`emblem-${r.lv}`)} alt="" style={{ left: s(r.em[0] - r.row[0]), top: s(r.em[1] - r.row[1]), width: s(r.em[2]), height: s(r.em[3]) }}/>
            {r.lv > 1 && <span className="tcdc-level-text" style={{ top: s(r.text - r.row[1]) }}><b>CẦN {TCDC_LEVELS[r.lv - 1]} ĐIỂM</b><small>ĐỂ LÊN CẤP {r.lv}</small></span>}
          </button>)}
          <p className="tcdc-level-hint" style={box(64, 880, 448, 24)}>Bấm vào mỗi cấp để xem trước quà</p>

          <button type="button" className="tcdc-pop" onClick={() => setPanel('stage')} aria-label="Quà của các tầng" style={box(536, 322, 163, 118)}><img src={U('icon-reward-level')} alt=""/></button>
          <button type="button" className={`tcdc-pop tcdc-wheel${wheelNew > 0 ? ' is-new' : ''}`} onClick={() => setPanel('wheel')} aria-label="Vòng quay đặc biệt" style={box(559, 462, 111, 126)}><img src={U('icon-spin-wheel')} alt=""/>{wheelNew > 0 && <b className="tcdc-dot">{wheelNew}</b>}</button>

          {/* Giải đặc biệt + tin trúng giải (quỹ chung của máy chủ) */}
          <div className={`tcdc-pot${jp && jp.pot >= JP_HOT ? ' is-hot' : ''}`} style={{ ...box(1426, 124, 210, 65), backgroundImage: `url(${U('notice-jp')})` }}><b>{jp ? <><RollingNumber memo="tcdc-pot" value={jp.pot} warm={JACKPOT_WARM} ms={JP_POLL_MS} format={fmt}/> FC</> : '—'}</b></div>
          <div className={`tcdc-pot is-mini${jp && jp.pot >= JP_HOT ? ' is-hot' : ''}`} style={{ ...box(1645, 124, 210, 65), backgroundImage: `url(${U('notice-mini')})` }}><b>{jp ? <><RollingNumber memo="tcdc-mini" value={Math.floor(jp.pot / 10)} warm={JACKPOT_WARM / 10} ms={JP_POLL_MS} format={fmt}/> FC</> : '—'}</b></div>
          {winners.map((w, i) => <p key={`${i}-${w?.time ?? 0}`} className="tcdc-news" style={{ ...box(1513, 191 + i * 64, 280, 59), backgroundImage: `url(${U('notice-bg')})` }}>
            {w ? <span>Chúc mừng HLV <b>{w.name}</b> đã<br/>trúng {i ? 'Mini' : 'Ultimate'} Prize {fmt(w.amount)} FC</span> : <span>Chưa có HLV trúng {i ? 'Mini' : 'Ultimate'} Prize</span>}
          </p>)}

          {/* Quà hằng ngày */}
          <section className="tcdc-daily" style={{ ...box(1548, 464, 345, 257), '--daily': `url(${U('daily-reward-bg')})` } as CSSProperties} aria-label="Quà hằng ngày">
            <h2>QUÀ HÀNG NGÀY</h2>
            <button type="button" className="tcdc-daily-more" onClick={() => setPanel('daily')}>XEM CHI TIẾT<img src={U('tooltip')} alt=""/></button>
            <p>Mỗi ngày từ 00:00 đến 23:59:59,<br/>hệ thống sẽ ghi nhận Cấp cao nhất<br/>mà HLV đạt được trong ngày và<br/>trao Quà Hằng Ngày tương ứng với<br/>cấp đó. Điều kiện nhận quà:<br/>- HLV phải thực hiện ít nhất 01<br/>lượt chơi trả phí trong ngày.<br/>- Quà sẽ được gửi sau khi hệ thống<br/>tổng kết ngày.</p>
            <img className="tcdc-daily-gift" src={Q(daily.img)} alt={daily.name} title={`Cấp ${level}: ${daily.name}`}/>
          </section>

          {/* Thẻ dùng cho lần tiếp theo */}
          <section className="tcdc-cards" style={{ ...box(524, 679, 362, 249), backgroundImage: `url(${U('card-special-bg')})` }} aria-label="Sử dụng cho lần tiếp theo">
            {CARDS.map(c => { const n = st.cards[c.id === 'star' ? 'chance' : 'luck'], on = use[c.id];
              const pick = (v: boolean) => { if (v && n < 1) { say(`Bạn chưa có ${c.name}.`); return; } setUse(u => ({ ...u, [c.id]: v })); if (c.id === 'heart') { setSkip(null); if (v) { setSeen(level); say('Bấm vào 1 ô quà trên bàn để loại khỏi lần chơi tiếp theo.'); } } };
              return <div key={c.id} className="tcdc-card" style={{ left: s(c.x - 524), top: s(66), width: s(103), height: s(160) }}>
                <button type="button" className="tcdc-card-tip" aria-label={`Thông tin ${c.name}`} aria-describedby={tip === c.id ? `tcdc-tip-${c.id}` : undefined}
                  onPointerEnter={e => { if (e.pointerType === 'mouse') setTip(c.id); }} onPointerLeave={e => { if (e.pointerType === 'mouse') setTip(null); }}
                  onFocus={e => { if (e.currentTarget.matches(':focus-visible')) setTip(c.id); }} onBlur={() => setTip(null)} onClick={() => setTip(c.id)}><img src={U(c.id)} alt=""/></button>
                {tip === c.id && <div className="tcdc-tip" role="tooltip" id={`tcdc-tip-${c.id}`}><b>{c.name}</b>{c.tip.map(t => <p key={t}>{t}</p>)}</div>}
                <span className="tcdc-card-n" style={{ backgroundImage: `url(${U('quantity-pill-bg')})` }}>SỐ LƯỢNG: {n}</span>
                <span className="tcdc-card-pick" role="radiogroup" aria-label={`Dùng ${c.name}`}>
                  {([true, false] as const).map(v => <button key={String(v)} type="button" role="radio" aria-checked={on === v} onClick={() => pick(v)}><img src={U(on === v ? 'radio-checked' : 'radio-unchecked')} alt=""/>{v ? 'CÓ' : 'KHÔNG'}</button>)}
                </span>
              </div>; })}
          </section>

          <button type="button" className="tcdc-fx" aria-pressed={!fx} onClick={() => setFx(v => !v)} style={box(1384, 689, 130, 26)}><img src={U(fx ? 'animation-close' : 'animation-open')} alt=""/>{fx ? 'TẮT' : 'BẬT'} HIỆU ỨNG</button>

          {/* Bảng chơi (người dùng 2026-12-24: "khung bị lấp mất, đẩy lên tí" → cả cụm bên phải cao hơn ảnh thiết kế 26 px, khung thẻ 10 px để thấy trọn mép dưới) */}
          <img src={U('spin-actions-bg')} alt="" style={box(1179, 729, 683, 202)}/>
          <div className="tcdc-me" style={{ ...box(1208, 751, 240, 157), backgroundImage: `url(${U('level-cap-bg')})` }}>
            <strong>{name}</strong>
            <em style={{ backgroundImage: `url(${U('level-cap-pill')})` }}>CẤP HIỆN TẠI</em>
            <b>{level}</b>
            <img className="is-from" src={U(`emblem-${level}`)} alt=""/>
            {next !== undefined && <img className="is-to" src={U(`emblem-${level + 1}`)} alt=""/>}
            <i className="tcdc-me-bar" aria-hidden="true"><i style={{ width: `${next === undefined ? 100 : (points - from) / (next - from) * 100}%` }}/></i>
            <span>{next === undefined ? 'ĐÃ ĐẠT CẤP CAO NHẤT' : <>CẦN THÊM {fmt(next - points)} ĐIỂM<small>ĐỂ LÊN CẤP {level + 1}</small></>}</span>
          </div>
          <div className="tcdc-total" style={{ ...box(1531, 753, 124, 36), backgroundImage: `url(${U('point-user-bg')})` }}><span className="tcdc-sr">Tổng điểm đang có:</span><b><CountUp value={points} ready={!!sv} live={live}/></b></div>
          {PLAYS.map((p, i) => <button key={p.n} type="button" className="tcdc-play" disabled={busy || playing} onClick={() => st.open ? void play(p.n) : say('Sự kiện đã kết thúc. Bạn vẫn nhận được quà mốc và quà Shop.')} aria-label={`Chơi ${p.n} lần, ${priceOf(p.n)} FC`} style={{ ...box(...(p.at as unknown as [number, number, number, number])), backgroundImage: `url(${U(p.img)})`, '--i': i } as CSSProperties}>{priceOf(p.n)}FC</button>)}
          <button type="button" className="tcdc-pay-title" title="Cập nhật điểm" onClick={() => void load()} style={box(1732, 744, 106, 18)}>CHƠI BẰNG <img src={U('refresh')} alt=""/></button>
          <div className="tcdc-pay" style={box(1732, 766, 106, 42)}><img src={U('radio-checked')} alt=""/>FC</div>
          <div className="tcdc-have" style={box(1732, 814, 106, 42)}>FC có: {fmt(fc)}</div>
          <button type="button" className={`tcdc-mission${st.free > 0 ? ' is-ready' : ''}`} onClick={() => setPanel('mission')} style={{ ...box(1726, 862, 118, 48), backgroundImage: `url(${U('btn-mission')})` }}><span className="tcdc-sr">Nhận nhiệm vụ.</span><small>LƯỢT MIỄN PHÍ ĐANG CÓ:</small><b>{st.free}</b></button>

          <TcdcAccum st={{ ...st, points }} onMilestone={ms => setPanel({ ms })} onShop={shop => setPanel({ shop })}/>
          {race && <TcdcRace race={race} top={TCDC_RACE_TOP}/>}
          <TcdcPick down={race ? TCDC_RACE_GAP : 0} badges={st.badges} opened={st.draftOpened} say={say} onDetail={() => setPanel('guide')} busy={busy} onDraft={draft} renderCard={renderCard}/>
        </div>
      </div>
    </div>
    {panel === 'guide' && <TcdcModal title="Hướng dẫn chơi" onClose={() => setPanel(null)}><TcdcGuide/></TcdcModal>}
    {panel === 'history' && <HistoryDialog onClose={() => setPanel(null)}/>}
    {panel === 'stage' && <StageDialog level={level} onClose={() => setPanel(null)}/>}
    {panel === 'daily' && <DailyDialog level={level} paid={st.dayPaid} onClose={() => setPanel(null)}/>}
    {panel === 'mission' && <MissionDialog st={st} busy={busy} onAccept={() => void act(() => tcdcMission())} onPlay={n => void play(n, true)} onClose={() => setPanel(null)}/>}
    {panel === 'wheel' && <WheelDialog st={st} busy={busy} rot={rot} spinning={spinning} hits={hits} onClaim={g => void act(() => tcdcWheelClaim(g))} onSpin={n => void spin(n)} onClose={() => setPanel(null)}/>}
    {panel === 'choose' && st.pending && <ChooseDialog pending={st.pending} busy={busy} onPick={i => void choose(i)} onClose={() => setPanel(null)}/>}
    {panel !== null && typeof panel === 'object' && 'ms' in panel && <MilestoneDialog points={panel.ms} left={tcdcPicks(st, panel.ms)} busy={busy} onClaim={c => void claim(panel.ms, c)} onClose={() => setPanel(null)}/>}
    {panel !== null && typeof panel === 'object' && 'shop' in panel && <ShopDialog item={panel.shop} st={st} busy={busy} onBuy={() => void buy(panel.shop)} onClose={() => setPanel(null)}/>}
    {shown && <ResultDialog shown={shown} live={live} onClose={() => setShown(null)}/>}
  </section>;
}
