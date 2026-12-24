import portraitData from '../portraits.json';
import priceData from '../player-prices.json';
import { MAX_LEVEL, PACK_LEVELS, TIERS, fixedLevel, ovr, packOdds, players, seasons } from '../game';
import type { Pack, Player, Tier } from '../game';
import { isCustomCard } from '../custom-cards';
import { MULT_ONE, PCT_SCALE, UNITS, defaultRules } from './engine';
import type { Cand, Compiled, LevelRow, Rules, SeasonGroup } from './engine';

// Dữ liệu thẻ cho lõi tỷ lệ: OVR từng cấp và giá CHUẨN từng cấp (bảng giá, không phải giá dao động trên TTCN nên thao túng chợ không đổi được tỷ lệ).
const prices = priceData.players as Record<string, (number | null)[]>;

// Danh tính cầu thủ giữa các mùa: mã cầu thủ FC Online (6 số cuối của mã chân dung). Một người có nhiều mã (thẻ thường / huyền thoại)
// thì gộp theo bảng persons của portraits.json và lấy mã nhỏ nhất. Thẻ chưa có mã nào mới dùng tên + quốc tịch.
const { cards: spids, persons } = portraitData as { cards: Record<string, string>; persons: Record<string, string[]> };
const pidOf = (spid: string | undefined) => spid && /^\d{9}$/.test(spid) ? Number(spid.slice(3)) : null;
let keys: Map<number, string> | null = null;
export function playerKey(id: number): string {
  if (!keys) {
    const parent = new Map<number, number>();
    const root = (a: number): number => { const p = parent.get(a); if (p === undefined) { parent.set(a, a); return a; } if (p === a) return a; const r = root(p); parent.set(a, r); return r; };
    const join = (a: number, b: number) => { const x = root(a), y = root(b); if (x !== y) parent.set(Math.max(x, y), Math.min(x, y)); };
    const byPerson = new Map<string, number>();
    const link = (person: string, pid: number | null) => { if (pid === null) return; const first = byPerson.get(person); if (first === undefined) { byPerson.set(person, root(pid)); } else join(first, pid); };
    for (const [person, list] of Object.entries(persons)) for (const spid of list) link(person, pidOf(spid));
    for (const p of players) link(`${p.name}|${p.nation ?? ''}`, pidOf(spids[String(p.id)]));
    keys = new Map(players.map(p => {
      const pid = pidOf(spids[String(p.id)]) ?? byPerson.get(`${p.name}|${p.nation ?? ''}`);
      return [p.id, pid === undefined ? `n:${p.name}|${p.nation ?? ''}` : `p:${root(pid)}`];
    }));
  }
  return keys.get(id) ?? `c:${id}`;
}

let cands: Cand[] | null = null;
/** Mọi thẻ có thể ra từ gói (thẻ riêng của sự kiện Tạo thẻ không bao giờ ra từ gói). */
export function allCards(): Cand[] {
  return cands ??= players.filter(p => !isCustomCard(p.id)).map(p => ({
    id: p.id, key: playerKey(p.id), season: p.tier,
    ovrs: Array.from({ length: MAX_LEVEL }, (_, i) => ovr({ playerId: p.id, level: i + 1 })),
    prices: Array.from({ length: MAX_LEVEL }, (_, i) => prices[String(p.id)]?.[i] ?? null),
  }));
}
export const seasonName = (id: string) => seasons[id as Tier] ?? id;
export const seasonIds: readonly string[] = TIERS;
let index: Map<number, Player> | null = null;
export const playerOf = (id: number) => (index ??= new Map(players.map(p => [p.id, p]))).get(id);

// Tỷ lệ % của các dòng, tối đa 10 số lẻ, tổng đúng 100.
export function percents(shares: number[]) {
  const sum = shares.reduce((a, b) => a + b, 0), out = shares.map(s => Math.round(s / sum * 100 * PCT_SCALE));
  out[out.indexOf(Math.max(...out))] += 100 * PCT_SCALE - out.reduce((a, b) => a + b, 0);
  return out.map(u => u / PCT_SCALE);
}
const packSeasons = (pack: Pack): string[] => pack.seasons ? [...pack.seasons] : TIERS.filter((_, i) => pack.weights[i] > 0);
export const configurable = (pack: Pack) => !pack.choose && !pack.voucher;

/** Bộ luật khởi đầu cho gói chưa cấu hình: đúng mùa / OVR / TOP / cấp của gói, Alpha 0,65 và giảm trùng mềm. */
export function starterRules(pack: Pack): Rules {
  const base = defaultRules(pack.id), { levels } = packOdds(pack), pct = percents(levels.map(l => l.chance));
  return { ...base, seasons: packSeasons(pack), minOvr: pack.minOvr ?? null, top: pack.topPrice ?? null, include: pack.names ? packOdds(pack).pool.map(r => r.player.id) : [],
    levels: levels.map((l, i): LevelRow => ({ level: l.level, pct: pct[i] })), seasonGroups: fixedGroups(pack), ...(pack.uniform ? { method: 'uniform' as const } : {}) };
}
// Gói có mùa ra cấp cố định (vd. EL luôn +1): tách thành nhóm mùa có cấp riêng, giữ đúng tỷ lệ mùa hiện tại.
function fixedGroups(pack: Pack): SeasonGroup[] {
  if (!pack.seasonLevels) return [];
  const share = new Map<number | null, { seasons: Set<string>; chance: number }>();
  for (const { player, chance } of packOdds(pack).pool) {
    const level = fixedLevel(pack, player), g = share.get(level) ?? { seasons: new Set<string>(), chance: 0 };
    g.seasons.add(player.tier); g.chance += chance; share.set(level, g);
  }
  const list = [...share], pct = percents(list.map(([, g]) => g.chance));
  return list.map(([level, g], i) => ({ name: [...g.seasons].map(seasonName).join(' · '), seasons: [...g.seasons], pct: pct[i], ...(level !== null ? { level } : {}) }));
}
/** Chép nguyên tỷ lệ gói đang chạy (trọng số riêng từng cầu thủ), rút độc lập như hiện nay. */
export function currentRules(pack: Pack): Rules {
  const { pool } = packOdds(pack), rules = starterRules(pack);
  return { ...rules, minOvr: null, top: null, method: 'custom', include: pool.map(r => r.player.id), weights: Object.fromEntries(pool.map(r => [r.player.id, r.chance * 1e6])), dup: { ...rules.dup, mode: 'INDEPENDENT_RANDOM' } };
}
/** Tỷ lệ của gói chưa có cấu hình trên máy chủ, đưa về cùng dạng để hiện chung một bảng. */
export function legacyCompiled(pack: Pack): Compiled {
  const { pool, levels } = packOdds(pack), groups = new Map<number, { items: Compiled['groups'][number]['items']; raw: number[] }>();
  for (const { player, chance } of pool) {
    const fixed = fixedLevel(pack, player);
    for (const l of fixed !== null ? [{ level: fixed, chance: 1 }] : levels) {
      const g = groups.get(l.level) ?? { items: [], raw: [] };
      g.items.push({ id: player.id, level: l.level, key: playerKey(player.id), season: player.tier, ovr: ovr({ playerId: player.id, level: l.level }), bp: prices[String(player.id)]?.[l.level - 1] ?? 0, w: 0 });
      g.raw.push(chance * l.chance); groups.set(l.level, g);
    }
  }
  return { dup: { mode: 'INDEPENDENT_RANDOM', window: 10, same: [MULT_ONE], repeat: null, other: null, season: null, batch: 10 },
    groups: [...groups].sort((a, b) => a[0] - b[0]).map(([level, g]) => {
      const sum = g.raw.reduce((a, b) => a + b, 0); g.items.forEach((item, i) => { item.w = g.raw[i] / sum; });
      return { p: sum * UNITS, total: g.items.reduce((a, b) => a + b.w, 0), label: { l: level }, items: g.items };
    }) };
}
