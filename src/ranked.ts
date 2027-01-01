import { getPlayer, seasons } from './game';
import type { Save } from './game';
import type { WithGear } from './album-gear';
import { getLineups, lineupSlots, lineupTeamColor, samePerson, slotOvr, squadCards, SQUAD_WAGE_CAP, XI } from './squad';

// Xếp hạng giả lập (supabase/migrations/202611120002_fco_ranked.sql). Máy chủ ghép đối thủ và quyết định kết quả; game diễn lại (ranked-sim.ts).
export type RankedTierId = 'bronze' | 'silver' | 'gold' | 'platinum' | 'diamond' | 'elite' | 'legend';
// Bậc theo điểm, khớp fco_ranked_tier. Điểm bắt đầu 1000 (Bạc).
export const RANKED_TIERS: readonly { id: RankedTierId; name: string; min: number; color: string }[] = [
  { id: 'bronze', name: 'Đồng', min: 0, color: '#c98a5a' },
  { id: 'silver', name: 'Bạc', min: 900, color: '#c9d2dc' },
  { id: 'gold', name: 'Vàng', min: 1100, color: '#f2c94c' },
  { id: 'platinum', name: 'Bạch kim', min: 1300, color: '#5fe0d0' },
  { id: 'diamond', name: 'Kim cương', min: 1500, color: '#7fb4ff' },
  { id: 'elite', name: 'Tinh anh', min: 1700, color: '#c58bff' },
  { id: 'legend', name: 'Huyền thoại', min: 1900, color: '#ff7a59' },
];
export const RANKED_START = 1000;
export const tierOf = (points: number) => [...RANKED_TIERS].reverse().find(t => points >= t.min) ?? RANKED_TIERS[0];
export const tierById = (id: string) => RANKED_TIERS.find(t => t.id === id) ?? RANKED_TIERS[0];
// Điểm còn thiếu tới bậc sau (null khi đã ở bậc cao nhất).
export function nextTier(points: number) {
  const next = RANKED_TIERS.find(t => t.min > points);
  return next ? { tier: next, need: next.min - points } : null;
}

// pid / lv: cầu thủ + cấp thẻ của ô đối thủ người thật (migration 202611120012); đội máy / thẻ đã bán thì không có.
// att / cre / def / pace / gk: chỉ số ô do máy chủ tính (migration 202611130001); trận cũ không có.
// gx: CSA vàng thêm của thẻ đối thủ (+7 / +11, migration 202611160006).
export type RankedSlot = { uid?: string; role: string; ovr: number; x?: number; y?: number; pid?: number; lv?: number; pos?: string; att?: number; cre?: number; def?: number; pace?: number; gk?: number; gx?: string[] };
export type RankedGoal = { minute: number; side: 'me' | 'opp'; scorer: number; assist: number | null };
export type RankedMe = { points: number; tier: RankedTierId; wins: number; draws: number; losses: number; rank: number | null };
// traits: số CSA vàng của 11 người đá chính (CSA gốc + ô tự chọn) do máy chủ đếm; traitShift: OVR hiệu dụng mình được cộng (âm = bị trừ)
// khi tính kết quả — migration 202612230007_fco_ranked_gold_traits.sql; trận cũ không có.
export type RankedMatch = {
  // Gặp người thật: valueBonus = phần tỉ lệ thắng cộng cho đội hình chính nhiều BP hơn, value = tổng giá 11 thẻ (tối đa 90%, 202612310005_fco_ranked_squad_value_bonus_90.sql).
  // Gặp đội máy: priceShift = OVR hiệu dụng từ giá, value = giá trung bình nhân (202612240022_fco_ranked_price_shift.sql).
  seed: number; score: [number, number]; goals: RankedGoal[]; traitShift?: number; priceShift?: number; valueBonus?: number;
  // effect: viền Premium của chủ đội (name-effects.ts), migration 202611120007.
  me: { ovr: number; formation: string; slots: RankedSlot[]; club?: string | null; effect?: string | null; attack?: number; defense?: number; traits?: number; value?: number | null };
  opp: { name: string; ovr: number; bot: boolean; formation: string | null; slots: RankedSlot[]; club?: string | null; effect?: string | null; attack?: number; defense?: number; traits?: number; value?: number | null; faces?: Record<string, string> | null };
  // Chưa có điểm lúc bắt đầu: điểm tính khi hết trận (RankedFinish, migration 202611120005). elapsed = số giây trận đã diễn (xem tiếp).
  minSeconds?: number; elapsed?: number;
};
// Quà lên bậc lần đầu mỗi vòng (Vàng 500 · Bạch kim 1.000 · Kim cương 1.500 · Tinh anh 2.000 · Huyền thoại 3.000 FC — supabase/migrations/202612240002_fco_ranked_tier_prizes.sql).
export type RankedTierReward = { tier: RankedTierId; fc: number };
export type RankedTierRewardRow = RankedTierReward & { min: number; done: boolean };
// tierReward: bậc vừa nhận quà ở trận này; stale: trận thuộc vòng đã chốt (chỉ ghi lịch sử, không cộng điểm vòng mới).
export type RankedFinish = { delta: number; points: number; tier: RankedTierId; score: [number, number]; state: RankedMe; tierReward?: RankedTierReward[]; stale?: boolean };
export type RankedTop = { name: string; points: number; tier: RankedTierId; wins: number; draws: number; losses: number; mine: boolean; effect?: string | null; club?: string | null };
export type RankedHistory = { time: number; opponent: string; for: number; against: number; delta: number; points: number };
// live: trận đang diễn (tải lại tab / tắt máy giữa trận) để xem tiếp đúng thời điểm.
export type RankedBoard = 'ranked' | 'weekly';
// Người dùng 2026-12-31: "bỏ GLXH 2.0". false = ẩn nút chuyển chế độ ở GLXH và BXH; máy chủ chặn trận mới (202612310001_fco_ranked_weekly_close.sql).
// Trận 2.0 đang đá dở vẫn mở lại được để đá nốt. Mở lại chế độ: đổi thành true và cho public.fco_ranked_weekly_open() trả về true.
export const RANKED_WEEKLY_ENABLED: boolean = false;
export type RankedWeek = { week: string; endsAt: number; bans: string[] };
// set = đội hình A / B / C (0 / 1 / 2) đang đá: máy chủ lấy lá bài chung gắn cho đội hình đó (202612300006_fco_album_gear.sql).
export type RankedEntry = { board: RankedBoard; week?: string; set?: number; formation: string; slots: { uid: string; role: string; x: number; y: number; ovr: number }[] };
export type RankedState = { weekly?: RankedWeek | null; activeBoard?: RankedBoard | null; me: RankedMe; top: RankedTop[]; history: RankedHistory[]; live?: RankedMatch | null; tierRewards?: RankedTierRewardRow[] };

// CSA vàng trong kết quả GLXH (đúng fco_ranked_trait_shift / fco_ranked_odds trên máy chủ): mỗi CSA nhiều hơn đối thủ = +0,15 OVR hiệu dụng,
// chặn ±2 OVR (từ 202701010002_fco_ranked_ovr_twelfth.sql: 1/12 kết quả theo bảng chênh OVR, 11/12 theo tỉ lệ lúc hai đội bằng OVR); gặp đội máy (không có CSA) mỗi 1 OVR hiệu dụng = +2,5% thắng (tối đa +5%).
export const RANKED_TRAIT_STEP = .15, RANKED_TRAIT_CAP = 2, RANKED_TRAIT_BOT_WIN = 2.5;
export const rankedTraitShift = (mine: number, opp: number) => Math.min(RANKED_TRAIT_CAP, Math.max(-RANKED_TRAIT_CAP, RANKED_TRAIT_STEP * (mine - opp)));
export const RANKED_TRAIT_HINT = 'Chỉ số ẩn vàng của 11 cầu thủ đá chính (gốc + ô tự chọn). Mỗi chỉ số nhiều hơn đối thủ = +0,15 OVR khi tính kết quả, tối đa ±2 OVR. Gặp đội máy: +0,375% thắng mỗi chỉ số, tối đa +5%.';

// Mức lương GLXH: tổng lương 11 người đá chính vượt mức này thì máy chủ không cho đá (FCO_RANKED_WAGE, migration 202611120006).
export const RANKED_WAGE_CAP = SQUAD_WAGE_CAP;

// 11 ô của bộ đội hình đang dùng để gửi lên máy chủ: OVR theo vị trí đã cộng team color (như màn Đội hình). null = chưa đủ 11 người.
export function rankedTeam(state: Pick<Save, 'cards' | 'squad' | 'lineups'> & WithGear) {
  const lineups = getLineups(state), set = lineups.sets[lineups.active], slots = lineupSlots(set);
  const byUid = new Map(squadCards(state).map(c => [c.uid, c]));
  const colors = new Map(lineupTeamColor(state, set).players.map(r => [r.playerId, r]));
  const out: (RankedSlot & { uid: string; name: string })[] = [];
  for (let i = 0; i < XI; i++) {
    const uid = set.slots[i], card = uid ? byUid.get(uid) : undefined;
    if (!uid || !card) return { ready: false as const, set: lineups.active, filled: set.slots.filter(u => u && byUid.has(u)).length, formation: set.formation, slots: out };
    out.push({ uid, role: slots[i].label, x: slots[i].x, y: slots[i].y, ovr: Math.round(colors.get(uid)?.finalOvr ?? 0), name: getPlayer(card).name });
  }
  const ovr = Math.round(out.reduce((s, x) => { const r = colors.get(x.uid); return s + (r?.exactOvr ?? r?.finalOvr ?? 0); }, 0) / XI);
  const wage = out.reduce((s, x) => s + (getPlayer(byUid.get(x.uid)!).wage ?? 0), 0);
  return { ready: true as const, set: lineups.active, filled: XI, formation: set.formation, slots: out, ovr, wage, overWage: wage > RANKED_WAGE_CAP };
}

export type WeeklyDraft = { week: string; index: number; slots: (string | null)[] };

// Lấy sơ đồ từ một bộ có sẵn. Chỉ bản sao dùng cho GLXH 2.0 (cấm mùa) được thay người.
// Kiểm tra lại khi đổi tuần, bán thẻ, thay đổi danh sách đăng ký hoặc mở lại bản nháp.
export function weeklyLineup(save: Pick<Save, 'cards' | 'squad' | 'lineups'> & WithGear, rules: RankedWeek, draft?: WeeklyDraft | null) {
  const lineups = getLineups(save);
  const current = draft?.week === rules.week && Number.isInteger(draft.index) && lineups.sets[draft.index] ? draft : null;
  const index = current?.index ?? lineups.active;
  const set = lineups.sets[index], spots = lineupSlots(set);
  const eligible = squadCards(save).filter(c => {
    const season = seasons[getPlayer(c).tier];
    return season && !rules.bans.includes(season);
  });
  const cards = new Map(eligible.map(c => [c.uid, c]));
  // Chỉ một thủ môn; cầu thủ trên sân không trùng người (samePerson, squad.ts).
  const chosen: ReturnType<typeof getPlayer>[] = [];
  const taken = (card: typeof eligible[number]) => { const p = getPlayer(card); return chosen.some(q => p.pos === 'GK' || q.pos === 'GK' ? p.pos === q.pos : samePerson(p, q)); };
  const source = Array.isArray(current?.slots) && current.slots.length === XI ? current.slots : set.slots;
  const slots = source.map(uid => {
    const card = uid && cards.get(uid);
    if (!card || taken(card)) return null;
    chosen.push(getPlayer(card));
    return card.uid;
  });
  lineups.active = index;
  lineups.sets[index] = { ...set, slots };
  const options = (i: number) => eligible.filter(c => c.uid === slots[i] || !taken(c))
    .map(card => ({ card, value: slotOvr(card, spots[i].role) }))
    .sort((a, b) => b.value - a.value);
  return { team: rankedTeam({ ...save, lineups }), index, spots, slots, options };
}

// Chế độ tự đá (Auto, người dùng 2026-11-15): hết trận và đã lưu kết quả thì sau RANKED_AUTO_DELAY giây tự tìm trận mới,
// tới khi người chơi tắt, bỏ trận hoặc đội hình không hợp lệ. Mỗi trận vẫn chạy đủ thời gian thật như đá tay (máy chủ kiểm tra).
// Lưu bật / tắt trên máy này (tiện ích riêng mỗi máy).
export const RANKED_AUTO_DELAY = 5;
// Màn chờ vào trận (RankedIntro.tsx, 2026-11-16): tìm đối thủ tối thiểu RANKED_INTRO_SEARCH giây (+ ngẫu nhiên tới 1,5 giây), "Đã tìm thấy"
// RANKED_INTRO_FOUND giây, sơ đồ hai đội RANKED_INTRO_PREVIEW giây. Máy chủ tính giờ trận từ lúc bấm Tìm trận nên mở lại trận đang dở
// thì trừ RANKED_INTRO_SECONDS (≈ tổng màn chờ) khỏi thời gian máy chủ báo — xem tiếp đúng chỗ đang diễn.
export const RANKED_INTRO_SEARCH = 2.5;
export const RANKED_INTRO_FOUND = 1.6;
export const RANKED_INTRO_PREVIEW = 5;
export const RANKED_INTRO_SECONDS = RANKED_INTRO_SEARCH + .75 + RANKED_INTRO_FOUND + RANKED_INTRO_PREVIEW;
// Giây trận đã diễn khi mở lại (0 = trận vừa tìm được, xem từ đầu sau màn chờ).
export const rankedPlayed = (elapsed: number | undefined) => elapsed && elapsed > 0 ? Math.max(0, elapsed - RANKED_INTRO_SECONDS) : 0;
const AUTO_KEY = 'fco-ranked-auto';
export function savedRankedAuto() { try { return localStorage.getItem(AUTO_KEY) === '1'; } catch { return false; } }
export function saveRankedAuto(on: boolean) { try { localStorage.setItem(AUTO_KEY, on ? '1' : '0'); } catch { /* không lưu được thì chỉ giữ trong phiên */ } }
/** Số giây còn lại trước khi tự đá trận tiếp (0 = đá ngay). */
export const autoLeft = (startedAt: number, now: number, delay = RANKED_AUTO_DELAY) => Math.max(0, delay - Math.floor((now - startedAt) / 1000));
