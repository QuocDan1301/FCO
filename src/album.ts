// Sổ sưu tầm (người dùng 2026-12-27): mở pack 10 lá bài, 5 độ hiếm, đủ bài một trang chủ đề thì nhận quà, đổi bài lấy bài.
// Lá bài sưu tầm không phải thẻ cầu thủ. Máy chủ giữ toàn bộ: supabase/migrations/202612270011_fco_album.sql.
import type { ServerRecord } from './inventory-sync';
import type { Wallet } from './wallet-state';
import type { AlbumGear } from './album-gear';

export const RARITIES = ['Common', 'Uncommon', 'Rare', 'Epic', 'Legendary', 'Secret'] as const;
export type Rarity = 1 | 2 | 3 | 4 | 5 | 6;
export const SECRET: Rarity = 6; // chủ đề bí mật: 0,02% mỗi lá (202612300012_fco_album_odds_secret.sql), chưa sở hữu thì không lộ danh tính (202612270013_fco_album_secret.sql)
export const rarityName = (r: Rarity) => RARITIES[r - 1];

export type AlbumReward = { fc: number } | { bp: number } | { pack: string; count: number } | { card: number; level: number };
// fit: gắn được cho ai (album-gear.ts); rỗng = người / đội này chưa có trong game.
export type AlbumCard = { id: number; name: string; rarity: Rarity; image: string | null; note?: string | null; hidden?: boolean; fit?: string[] | null };
export type AlbumPageData = { id: string; name: string; reward: AlbumReward[] | null; rewardText: string | null; claimed: boolean; secret?: boolean; cards: AlbumCard[] };
// max = số lần nhận mỗi ngày (không ghi = 1): cứ đủ `need` là nhận thêm một lần (202612300009_fco_album_mission_ranked.sql).
export type AlbumMission = { id: string; kind: string; need: number; packs: number; max?: number };
export type AlbumRules = {
  size: number; odds: number[]; lastOdds: number[]; free: number;
  tfc: { price: number; limit: number }; // pack chỉ mua bằng TFC (202612300002_fco_album_tfc.sql)
  missions: AlbumMission[]; trade: { daily: number; posts: number; offers: number; cards: number; days: number };
  gear?: { ovr: number[]; max: number }; // máy chủ chưa chạy 202612300006_fco_album_gear.sql thì không có → ẩn tab Gắn thẻ
};
export type AlbumState = {
  open: boolean; rules: AlbumRules; packs: number; opened: number; sub: boolean;
  day: { free: number; missions: string[]; tfc: number; trades: number };
  progress: Record<string, number>; pages: AlbumPageData[]; owned: Record<string, number>; news: number;
};
// Đổi bài (202612270012_fco_album_trade_confirm.sql). Đề nghị: give = lá người gửi đưa, take = lá người gửi nhận; ok = lúc này còn đổi được.
export type AlbumOffer = { id: number; post: number; name: string; give: number[]; take: number[]; ok: boolean; status: 'pending' | 'done' | 'declined' | 'cancelled' | 'closed'; fresh: boolean; at: number };
// Tin tìm bài: want = lá cần, pool = lá dư chủ tin có thể đưa lúc này, any = chủ tin không ghi trước lá đưa, sent = mình đã gửi đề nghị.
export type AlbumPost = { id: number; name: string; want: number[]; any: boolean; pool: number[]; at: number; until: number; offers: AlbumOffer[]; sent: boolean };
export type AlbumDeal = { id: number; name: string; gave: number[]; got: number[]; at: number };
export type AlbumTrades = { mine: AlbumPost[]; others: AlbumPost[]; sent: AlbumOffer[]; history: AlbumDeal[]; state: AlbumState };
export type GearSpot = { uid: string } | { set: number }; // thẻ cầu thủ trong kho hoặc đội hình 0 / 1 / 2
export type AlbumPull = { id: number; isNew: boolean };
type WithSave = { wallet?: Wallet; save?: ServerRecord | null };

export type AlbumApi = {
  state: () => Promise<{ state: AlbumState }>;
  claimPack: (source: string) => Promise<{ got: number; state: AlbumState }>;
  buy: (count: number) => Promise<{ got: number; state: AlbumState } & WithSave>;
  open: (count: number) => Promise<{ cards: AlbumPull[]; state: AlbumState }>;
  claimPage: (page: string) => Promise<{ rewards: AlbumReward[]; state: AlbumState } & WithSave>;
  trades: () => Promise<AlbumTrades>;
  post: (want: number[], give: number[]) => Promise<AlbumTrades>;
  postCancel: (id: number) => Promise<AlbumTrades>;
  offer: (post: number, give: number[], take: number[]) => Promise<AlbumTrades>;
  offerCancel: (id: number) => Promise<AlbumTrades>;
  answer: (id: number, ok: boolean) => Promise<AlbumTrades>;
  gear: () => Promise<{ gear: AlbumGear }>;
  attach: (card: number, to: GearSpot) => Promise<{ gear: AlbumGear }>;
  detach: (card: number) => Promise<{ gear: AlbumGear }>;
};

// Nhiệm vụ trong ngày: tiến độ lấy từ nhiệm vụ cày chay (fco_grind_progress).
const MISSION_TEXT: Record<string, (n: number) => string> = {
  ranked_win: n => `Thắng ${n} trận GLXH`, ranked_match: n => `Treo ${n} trận GLXH`, penalty_hit: n => `${n} lượt thành công trong Penalty`, upgrade_ok: n => `Đập thẻ thành công ${n} lần`,
};
export const missionText = (m: AlbumMission) => MISSION_TEXT[m.kind]?.(m.need) ?? m.id;

export const PER_SPREAD = 16; // mỗi lần mở sổ thấy 2 mặt giấy × 8 ô (chủ đề 15 lá: lá Legendary đứng riêng ở vòng cấm); chủ đề nhiều bài hơn thì lật thêm trang
export type Spread = { page: AlbumPageData; part: number; parts: number; cards: AlbumCard[]; from: number };
export const spreadsOf = (pages: AlbumPageData[]): Spread[] => pages.flatMap(page => {
  const parts = Math.max(1, Math.ceil(page.cards.length / PER_SPREAD));
  return Array.from({ length: parts }, (_, part) => ({ page, part, parts, from: part * PER_SPREAD, cards: page.cards.slice(part * PER_SPREAD, (part + 1) * PER_SPREAD) }));
});

// Bỏ dấu + chữ thường để tìm kiếm.
export const fold = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replaceAll('đ', 'd');
export const countOf = (s: AlbumState, id: number) => s.owned[id] ?? 0;
export const pageHave = (s: AlbumState, page: AlbumPageData) => page.cards.filter(c => countOf(s, c.id) > 0).length;
export const pageFull = (s: AlbumState, page: AlbumPageData) => page.cards.length > 0 && pageHave(s, page) === page.cards.length;
export const pageReady = (s: AlbumState, page: AlbumPageData) => pageFull(s, page) && !page.claimed && !!page.reward?.length;
export const allCards = (s: AlbumState) => s.pages.flatMap(p => p.cards);
export const cardMap = (s: AlbumState) => new Map(allCards(s).map(c => [c.id, c]));
// Lá đem đổi được: đang có từ 2 bản (luôn giữ lại 1 bản trong sổ).
export const sparesOf = (s: AlbumState) => allCards(s).filter(c => countOf(s, c.id) >= 2).sort((a, b) => b.rarity - a.rarity || a.id - b.id);
// Lá có thể đăng tin tìm: lá chưa có đứng trước, rồi theo trang.
export const tradeWants = (s: AlbumState) => allCards(s).sort((a, b) => Number(countOf(s, a.id) > 0) - Number(countOf(s, b.id) > 0));
type Cards = ReadonlyMap<number, AlbumCard>;
const raritiesOf = (map: Cards, ids: number[]) => ids.map(id => map.get(id)?.rarity);
export const tradeable = (map: Cards, a: number[], b: number[]) => { const set = new Set(raritiesOf(map, a)); return raritiesOf(map, b).some(r => set.has(r)); };
// Hai bên phải đưa số lá như nhau ở từng độ hiếm: trả câu báo cho từng độ hiếm còn lệch (rỗng = đã cân).
export const mixGaps = (map: Cards, give: number[], take: number[]) => RARITIES.flatMap((name, i) => {
  const a = raritiesOf(map, give).filter(r => r === i + 1).length, b = raritiesOf(map, take).filter(r => r === i + 1).length;
  return a === b ? [] : [a > b ? `Nhận thêm ${a - b} lá ${name}.` : `Đưa thêm ${b - a} lá ${name}.`];
});
// Mình có lá dư họ cần và họ có lá dư cùng độ hiếm để đưa lại.
export const canOffer = (s: AlbumState, p: AlbumPost) => tradeable(cardMap(s), p.want.filter(id => countOf(s, id) >= 2), p.pool);
export const freeLeft = (s: AlbumState) => Math.max(0, s.rules.free - s.day.free);
export const missionUsed = (s: AlbumState, m: AlbumMission) => s.day.missions.filter(id => id === m.id).length;
// Số lần đang nhận được của một nhiệm vụ (nhiệm vụ thường: 0 hoặc 1).
export const missionTimes = (s: AlbumState, m: AlbumMission) => Math.max(0, Math.min(m.max ?? 1, Math.floor((s.progress[m.kind] ?? 0) / m.need)) - missionUsed(s, m));
export const missionReady = (s: AlbumState, m: AlbumMission) => missionTimes(s, m) > 0;
export const packsToClaim = (s: AlbumState) => freeLeft(s) + s.rules.missions.reduce((n, m) => n + missionTimes(s, m) * m.packs, 0);
// Các nguồn đang nhận được, theo thứ tự trên màn hình (nút Nhận tất cả).
export const claimSources = (s: AlbumState) => [...(freeLeft(s) ? ['free'] : []), ...s.rules.missions.filter(m => missionReady(s, m)).map(m => m.id)];
// Kết quả mở nhiều pack: gộp lá trùng, hiếm nhất đứng trước, lá mới đứng trước trong cùng độ hiếm.
export function mergePulls(s: AlbumState, pulls: AlbumPull[]): { card: AlbumCard; n: number; isNew: boolean }[] {
  const map = cardMap(s), out = new Map<number, { card: AlbumCard; n: number; isNew: boolean }>();
  for (const p of pulls) {
    const card = map.get(p.id); if (!card) continue;
    const row = out.get(p.id);
    if (row) { row.n++; row.isNew ||= p.isNew; } else out.set(p.id, { card, n: 1, isNew: p.isNew });
  }
  return [...out.values()].sort((a, b) => b.card.rarity - a.card.rarity || Number(b.isNew) - Number(a.isNew) || a.card.id - b.card.id);
}
