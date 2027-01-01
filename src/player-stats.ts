import type { Player } from './game';
import data from './player-real-stats.json';

// Chỉ số của cầu thủ (màn Thông tin cầu thủ, Đội hình, TTCN, GLXH).
// Từ 2026-12-23 dùng CHỈ SỐ THẬT TỪNG THẺ của FC Online (người dùng: "các thông tin chưa đúng với fcoplayers.com" → "Lấy hết, áp dụng cả GLXH"):
// src/player-real-stats.json (scripts/fcoplayers/build.py) ghi 6 chỉ số chính + 34 chỉ số chi tiết của mỗi thẻ dưới dạng ĐỘ LỆCH so với OVR gốc.
//   · Chỉ số hiển thị = OVR đang xem (đã gồm cấp thẻ, mức nâng OVR theo mùa) + độ lệch — như FC Online: lên cấp thì mọi chỉ số cùng tăng.
//   · Thẻ không có trang riêng (mùa độc quyền TFC VIP, thẻ riêng…): mượn dáng chỉ số của thẻ cùng cầu thủ có OVR gốc gần nhất (file ghi sẵn mã thẻ nguồn).
//   · Không có thẻ nào cùng cầu thủ, và đội máy GLXH: dáng trung bình của các thẻ thật cùng nhóm vị trí (profiles) + độ lệch nhỏ cố định theo mã cầu thủ.
// Trước đó (2026-11-12) mọi chỉ số đều tự tạo theo vị trí sở trường, trung bình đúng bằng OVR.
export const OUTFIELD_STATS = ['Tốc độ', 'Tăng tốc', 'Dứt điểm', 'Lực sút', 'Sút xa', 'Chọn vị trí', 'Vô-lê', 'Penalty', 'Chuyền ngắn', 'Tầm nhìn', 'Tạt bóng',
  'Chuyền dài', 'Đá phạt', 'Rê bóng', 'Giữ bóng', 'Khéo léo', 'Thăng bằng', 'Phản ứng', 'Kèm người', 'Cắt bóng', 'Xoạc bóng', 'Sức mạnh', 'Thể lực', 'Quyết đoán',
  'Đánh đầu', 'Nhảy'] as const;
export const GK_STATS = ['Đổ người', 'Bắt bóng', 'Phát bóng', 'Phản xạ', 'Chọn vị trí TM', 'Phản ứng', 'Tốc độ', 'Tăng tốc', 'Chuyền ngắn', 'Chuyền dài', 'Sức mạnh',
  'Nhảy', 'Thể lực', 'Quyết đoán'] as const;

export type Profile = 'st' | 'wing' | 'mid' | 'dm' | 'fb' | 'cb' | 'gk';
const table = data as unknown as { names: string[]; profiles: Record<Profile, number[]>; cards: Record<string, number[] | number> };
// 34 chỉ số chi tiết theo thứ tự dữ liệu (29 chỉ số cầu thủ + 5 chỉ số thủ môn).
export const DETAIL_STATS: readonly string[] = table.names;
const FACE = 6;
const statIndex = new Map(DETAIL_STATS.map((name, i) => [name, FACE + i]));

export function statProfile(pos: string): Profile {
  if (pos === 'GK') return 'gk';
  if (['ST', 'CF', 'LS', 'RS'].includes(pos)) return 'st';
  if (['LW', 'RW', 'LF', 'RF', 'LM', 'RM'].includes(pos)) return 'wing';
  if (['CDM', 'LDM', 'RDM'].includes(pos)) return 'dm';
  if (['LB', 'RB', 'LWB', 'RWB'].includes(pos)) return 'fb';
  if (['CB', 'LCB', 'RCB', 'SW'].includes(pos)) return 'cb';
  return 'mid';
}
// Độ lệch riêng từng cầu thủ (−3…3), cố định theo mã cầu thủ — chỉ còn dùng cho thẻ không có chỉ số thật.
export function jitter(id: number, i: number) {
  let h = Math.imul(id ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(i + 1, 0xc2b2ae35);
  h ^= h >>> 13; h = Math.imul(h, 0x27d4eb2d); h ^= h >>> 15;
  return ((h >>> 0) % 7) - 3;
}

function realRow(id: number): number[] | null {
  let row = table.cards[String(id)];
  if (typeof row === 'number') row = table.cards[String(row)];
  return Array.isArray(row) ? row : null;
}
/** Thẻ có chỉ số thật (của chính thẻ, hoặc mượn của thẻ cùng cầu thủ). */
export const hasRealStats = (id: number) => realRow(id) !== null;

// Thẻ riêng xin chỉ số giống một cầu thủ khác: mã thẻ → mã thẻ lấy chỉ số (cùng nhóm vị trí). 5664 Đức Cris → C. Ronaldo mùa MY 4711 (người chơi 2026-12-26: "chỉ số kiểu như anh bảy").
// 5691 A Long, 5692 Giang Cà Thọt → R. Gullit đá CM 3945 (người chơi 2026-12-29: "chỉ số như gullit là đẹp").
// 5696 Cristiano Đức → C. Ronaldo mùa MY 4711 (người chơi 2026-12-30: "chỉ số như cristiano ronaldo").
const STATS_LIKE: Record<number, number> = { 5664: 4711, 5691: 3945, 5692: 3945, 5696: 4711, 5705: 3710 };   // 5705 Khánh Duy: "mạnh về tốc độ và thể lực, cắt bóng tốt" → dáng chỉ số B. Matuidi 3710

// Thẻ riêng xin hẳn một nhóm chỉ số bằng 0: luôn hiện 0 ở mọi cấp thẻ; ở GLXH nhóm đó rơi xuống sàn (GROUP_FLOOR). 5667 Lelouch -Vi Britannia (người chơi 2026-12-26: "thủ = 0").
const ZERO = -1000;
const STATS_ZERO: Record<number, { face: number; details: string[] }> = { 5667: { face: 4, details: ['Kèm người', 'Lấy bóng', 'Cắt bóng', 'Xoạc bóng'] } };

const cache = new Map<string, number[]>();
/** Độ lệch so với OVR: 6 chỉ số chính (thủ môn: Đổ người, Bắt bóng, Phát bóng, Phản xạ, Tốc độ, Chọn vị trí) rồi 34 chỉ số chi tiết (DETAIL_STATS). */
export function statDeltas(player: Pick<Player, 'id' | 'pos'>): number[] {
  const id = STATS_LIKE[player.id] ?? player.id, real = realRow(id);
  if (real) return real;
  const profile = statProfile(player.pos), base = table.profiles[profile];
  if (!player.id) return base;   // đội máy / thẻ không rõ
  const key = `${id}|${profile}`;
  let row = cache.get(key);
  if (!row) {
    // 6 chỉ số chính giữ nguyên dáng nhóm vị trí; 34 chỉ số chi tiết lệch nhẹ theo mã cầu thủ.
    row = base.map((v, i) => i < FACE ? v : v + jitter(id, i - FACE));
    const zero = STATS_ZERO[player.id];
    if (zero) { row[zero.face] = ZERO; for (const name of zero.details) row[statIndex.get(name)!] = ZERO; }
    cache.set(key, row);
  }
  return row;
}

// Chỉ số chưa làm tròn của bộ 26 chỉ số cầu thủ / 14 chỉ số thủ môn (theo OVR đang hiển thị).
export function rawStats(player: Pick<Player, 'id' | 'pos'>, overall: number): { names: readonly string[]; values: number[] } {
  const names = statProfile(player.pos) === 'gk' ? GK_STATS : OUTFIELD_STATS, deltas = statDeltas(player);
  return { names, values: names.map(name => overall + deltas[statIndex.get(name)!]) };
}
const shown = (value: number) => value < ZERO / 2 ? 0 : Math.max(1, Math.round(value));
export function playerStats(player: Pick<Player, 'id' | 'pos'>, overall: number): { name: string; value: number }[] {
  const { names, values } = rawStats(player, overall);
  return names.map((name, i) => ({ name, value: shown(values[i]) }));
}
/** Đủ 34 chỉ số chi tiết theo thứ tự DETAIL_STATS. */
export function allStats(player: Pick<Player, 'id' | 'pos'>, overall: number): { name: string; value: number }[] {
  const deltas = statDeltas(player);
  return DETAIL_STATS.map((name, i) => ({ name, value: shown(overall + deltas[FACE + i]) }));
}

// 6 chỉ số chính kiểu FC Online (màn Đội hình, Thông tin cầu thủ): chỉ số chính thật của thẻ.
const SUMMARY = ['Tốc độ', 'Sút', 'Chuyền', 'Rê bóng', 'Thủ', 'Thể chất'] as const;
const GK_SUMMARY = ['Đổ người', 'Bắt bóng', 'Phát bóng', 'Phản xạ', 'Tốc độ', 'Chọn vị trí'] as const;
export function summaryStats(player: Pick<Player, 'id' | 'pos'>, overall: number): { name: string; value: number }[] {
  const deltas = statDeltas(player);
  return (statProfile(player.pos) === 'gk' ? GK_SUMMARY : SUMMARY).map((name, i) => ({ name, value: shown(overall + deltas[i]) }));
}

// ===== GLXH: 5 nhóm chỉ số của một thẻ (độ lệch so với OVR) =====
// att (dứt điểm, lực sút, chọn vị trí, sút xa, vô-lê), cre (chuyền ngắn / dài, tầm nhìn, tạt, rê, giữ bóng),
// def (kèm người, lấy bóng, cắt bóng, xoạc, sức mạnh, quyết đoán, đánh đầu), pace (tốc độ, tăng tốc), gk (đổ người, bắt bóng, phản xạ, chọn vị trí TM).
// Làm tròn 1 chữ số; nhóm trái sở trường không thấp hơn OVR − 15 (gk: OVR − 25) như luật cũ. Game gửi 5 số này lên máy chủ khi Đồng bộ dữ liệu
// (phần tử thứ 15 của mỗi cầu thủ trong danh mục, migration 202612230010) nên máy chủ và game luôn tính cùng một số.
export const STAT_GROUPS = {
  att: ['Dứt điểm', 'Lực sút', 'Chọn vị trí', 'Sút xa', 'Vô-lê'],
  cre: ['Chuyền ngắn', 'Tầm nhìn', 'Chuyền dài', 'Tạt bóng', 'Rê bóng', 'Giữ bóng'],
  def: ['Kèm người', 'Lấy bóng', 'Cắt bóng', 'Xoạc bóng', 'Sức mạnh', 'Quyết đoán', 'Đánh đầu'],
  pace: ['Tốc độ', 'Tăng tốc'],
  gk: ['Đổ người', 'Bắt bóng', 'Phản xạ', 'Chọn vị trí TM'],
} as const;
export const GROUP_FLOOR = -15, GK_GROUP_FLOOR = -25;
export type GroupOffsets = [att: number, cre: number, def: number, pace: number, gk: number];
const groupsOf = (deltas: number[]): GroupOffsets => (Object.keys(STAT_GROUPS) as (keyof typeof STAT_GROUPS)[]).map(group => {
  const names = STAT_GROUPS[group], mean = names.reduce((sum, name) => sum + deltas[statIndex.get(name)!], 0) / names.length;
  return Math.max(group === 'gk' ? GK_GROUP_FLOOR : GROUP_FLOOR, Math.round(mean * 10) / 10);
}) as GroupOffsets;
const groupCache = new Map<string, GroupOffsets>();
/** 5 nhóm chỉ số GLXH của thẻ (id = 0: đội máy, theo nhóm vị trí của pos). */
export function statGroups(player: Pick<Player, 'id' | 'pos'>): GroupOffsets {
  const key = realRow(player.id) ? String(player.id) : `${player.id || 0}|${statProfile(player.pos)}`;
  let row = groupCache.get(key);
  if (!row) { row = groupsOf(statDeltas(player)); groupCache.set(key, row); }
  return row;
}
/** Bảng nhóm chỉ số theo nhóm vị trí (đội máy) — máy chủ có bản giống hệt: fco_stat_profile_groups. */
export const profileGroups = (): Record<Profile, GroupOffsets> =>
  Object.fromEntries((Object.keys(table.profiles) as Profile[]).map(profile => [profile, groupsOf(table.profiles[profile])])) as Record<Profile, GroupOffsets>;
