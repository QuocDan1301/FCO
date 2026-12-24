// Lõi tỷ lệ mở thẻ có cấu hình (người dùng 2026-12-24). KHÔNG import game.ts: chạy được trong Web Worker, test và trang quản trị.
//
// Luật do admin nhập (Rules) được BIÊN DỊCH thành các "nhóm cuối": mùa (nhóm mùa) → cấp → khoảng OVR / khoảng TOP → danh sách thẻ.
//   P(nhóm) = tích các tỷ lệ có điều kiện dọc nhánh; mỗi tầng tự cộng đủ 100 % nên tổng mọi nhóm luôn là 100 %.
//   P(thẻ)  = P(nhóm) × W(thẻ) / ΣW(nhóm).
// Chống trùng chỉ đổi W trong nhóm nên P(nhóm) — tỷ lệ mùa / cấp / OVR / TOP đã công bố — không bao giờ đổi.
//
// Máy chủ (supabase/migrations/202612240009_fco_pack_odds.sql) giữ đúng bản đã biên dịch này và rút thẻ theo nó; game, bảng xem tỷ lệ và
// trình mô phỏng đọc cùng dữ liệu. Mọi số gửi đi là số nguyên (đơn vị UNITS / WEIGHT_TOTAL / MULT_ONE) nên không có sai số số thực.

export const UNITS = 1e15;          // Tổng xác suất mọi nhóm = 100 %.
export const WEIGHT_TOTAL = 1e14;   // Tổng trọng số (xấp xỉ) trong một nhóm.
export const MULT_ONE = 10000;      // Hệ số giảm trùng 1,00.
export const PCT_SCALE = 1e10;      // Tỷ lệ % nhập tối đa 10 số lẻ.
export const MAX_ITEMS = 20000;

export type Cand = { id: number; key: string; season: string; ovrs: readonly number[]; prices: readonly (number | null)[] };
export type Method = 'uniform' | 'bp' | 'custom';
export type SeasonGroup = { name: string; seasons: string[]; pct: number; level?: number | null; band?: boolean };
export type LevelRow = { level: number; pct: number };
export type BandRow = { from: number; to: number | null; pct: number; method?: Method; alpha?: number };
export type DupMode = 'INDEPENDENT_RANDOM' | 'SOFT_ANTI_DUPLICATE' | 'BATCH_UNIQUE' | 'GUARANTEED_UNIQUE';
// same = bảng hệ số theo số lần đã ra (loại A), repeat = trùng ngay lượt trước, other = cùng thẻ khác cấp (B), season = cùng cầu thủ khác mùa (C).
// null = tắt. Loại D (khác cầu thủ, cùng mùa) và E (cùng OVR) luôn ×1,00 theo luật nên không có ô chỉnh.
export type DupRules = { mode: DupMode; window: number; same: number[] | null; repeat: number | null; other: number | null; season: number | null; batch: number };
export type Rules = {
  schema: 1;
  seasons: string[]; include: number[]; exclude: number[];
  ovrType: 'base' | 'final'; minOvr: number | null; maxOvr: number | null; top: number | null;
  method: Method; alpha: number;
  weights: Record<string, number>;   // 'mã thẻ' hoặc 'mã thẻ:cấp' → trọng số riêng (0 = loại thẻ).
  bp: Record<string, number>;        // 'mã thẻ:cấp' → BP tham chiếu sửa tay.
  seasonGroups: SeasonGroup[];       // Rỗng = không chia tầng mùa.
  levels: LevelRow[];
  band: { type: 'ovr' | 'rank'; rows: BandRow[] } | null;
  dup: DupRules; pool: string; packBp: number | null;
};

export type Item = { id: number; level: number; key: string; season: string; ovr: number; bp: number; w: number };
export type GroupLabel = { s?: string; l: number; b?: string };
export type Group = { p: number; total: number; label: GroupLabel; items: Item[] };
// Hệ số ở dạng số nguyên phần vạn, đúng cái máy chủ dùng.
export type Dup = { mode: DupMode; window: number; same: number[] | null; repeat: number | null; other: number | null; season: number | null; batch: number };
export type Compiled = { groups: Group[]; dup: Dup };
export type Issue = { kind: 'error' | 'warn'; text: string };

export const DEFAULT_DUP: DupRules = { mode: 'SOFT_ANTI_DUPLICATE', window: 10, same: [1, .6, .3, .1, .03, .01], repeat: .2, other: .6, season: .9, batch: 10 };
export const DEFAULT_ALPHA = .65;
export const defaultRules = (pool: string): Rules => ({
  schema: 1, seasons: [], include: [], exclude: [], ovrType: 'base', minOvr: null, maxOvr: null, top: null, method: 'bp', alpha: DEFAULT_ALPHA,
  weights: {}, bp: {}, seasonGroups: [], levels: [{ level: 1, pct: 100 }], band: null, dup: { ...DEFAULT_DUP, same: [...DEFAULT_DUP.same!] }, pool, packBp: null,
});

export const effectiveSeasons = (rules: Rules) => rules.seasonGroups.length ? [...new Set(rules.seasonGroups.flatMap(g => g.seasons))] : rules.seasons;
export const pctUnits = (pct: number) => Math.round(pct * PCT_SCALE);
export const pctSum = (rows: readonly { pct: number }[]) => rows.reduce((sum, row) => sum + pctUnits(row.pct), 0) / PCT_SCALE;
const num = (n: number) => n.toLocaleString('vi-VN', { maximumFractionDigits: 10 });
export const bandText = (type: 'ovr' | 'rank', row: BandRow) => `${type === 'ovr' ? 'OVR' : 'TOP'} ${row.to === null ? `${row.from}+` : row.to === row.from ? row.from : `${row.from}–${row.to}`}`;

// Chia total đơn vị theo tỷ lệ của shares, tổng đúng bằng total (phần dư cho số có phần lẻ lớn nhất).
function apportion(shares: number[], total: number) {
  const sum = shares.reduce((a, b) => a + b, 0), raw = shares.map(s => s / sum * total), out = raw.map(Math.floor);
  let left = total - out.reduce((a, b) => a + b, 0);
  const order = raw.map((r, i) => [r - Math.floor(r), i] as const).sort((a, b) => b[0] - a[0] || a[1] - b[1]);
  for (let k = 0; left > 0; k = (k + 1) % order.length) { out[order[k][1]]++; left--; }
  // Sai số số thực có thể làm tổng phần nguyên vượt total vài đơn vị: bớt ở phần lớn nhất.
  while (left < 0) { out[out.indexOf(Math.max(...out))]--; left++; }
  return out;
}

const bpOf = (rules: Rules, c: Cand, level: number) => rules.bp[`${c.id}:${level}`] ?? c.prices[level - 1] ?? null;
const validBp = (bp: number | null): bp is number => bp !== null && Number.isSafeInteger(bp) && bp > 0;

function checkStage(rows: readonly { pct: number }[], what: string, error: (text: string) => void) {
  if (rows.some(r => !Number.isFinite(r.pct))) return error(`${what}: có tỷ lệ chưa nhập hoặc không phải số.`);
  if (rows.some(r => r.pct < 0)) return error(`${what}: tỷ lệ không được âm.`);
  if (rows.reduce((sum, r) => sum + pctUnits(r.pct), 0) !== 100 * PCT_SCALE) error(`${what}: tổng tỷ lệ đang là ${num(pctSum(rows))}%, phải đúng 100%.`);
}
function checkDup(dup: DupRules, error: (text: string) => void) {
  const bad = (n: number | null) => n !== null && !(Number.isFinite(n) && n >= 1 / MULT_ONE && n <= 1);
  if (!Number.isInteger(dup.window) || dup.window < 1 || dup.window > 200) error('Số lượt lưu lịch sử phải từ 1 đến 200.');
  if (dup.same && (!dup.same.length || dup.same.length > 20 || dup.same[0] !== 1)) error('Hệ số giảm trùng: dòng "0 lần" phải là 1,00 và có tối đa 20 dòng.');
  if ([...(dup.same ?? []), dup.repeat, dup.other, dup.season].some(bad)) error('Hệ số giảm trùng phải từ 0,0001 đến 1 (thẻ trùng luôn phải còn mở ra được).');
  if (!Number.isInteger(dup.batch) || dup.batch < 2 || dup.batch > 500) error('Cỡ loạt không trùng phải từ 2 đến 500 lượt.');
}
export function compileDup(d: DupRules): Dup {
  // Giữ hệ số ở mọi chế độ (chỉ SOFT_ANTI_DUPLICATE dùng tới) để trình mô phỏng so sánh được hai chế độ trên cùng cấu hình.
  const u = (n: number | null) => n === null ? null : Math.round(n * MULT_ONE);
  return { mode: d.mode, window: d.window, same: d.same ? d.same.map(n => u(n)!) : null, repeat: u(d.repeat), other: u(d.other), season: u(d.season), batch: d.batch };
}

// Thứ hạng TOP: BP tham chiếu cao trước; bằng nhau thì OVR cao trước, rồi mã thẻ nhỏ trước (luôn ra một thứ tự duy nhất).
export function rankCards(rules: Rules, cands: readonly Cand[], level: number) {
  return cands.map(c => ({ c, bp: bpOf(rules, c, level) ?? 0, ovr: c.ovrs[level - 1] ?? 0 }))
    .sort((a, b) => b.bp - a.bp || b.ovr - a.ovr || a.c.id - b.c.id).map(x => x.c);
}

/** Biên dịch luật. compiled = null khi có lỗi chặn xuất bản. raw: 'mã thẻ:cấp' → trọng số trước khi đổi sang số nguyên (thẻ rẻ nhất nhóm = 1). */
export function compile(rules: Rules, all: readonly Cand[], maxLevel: number): { compiled: Compiled | null; issues: Issue[]; eligible: number; raw: Map<string, number> } {
  const raw = new Map<string, number>();
  const issues: Issue[] = [], error = (text: string) => { issues.push({ kind: 'error', text }); }, warn = (text: string) => { issues.push({ kind: 'warn', text }); };
  const done = (eligible = 0) => ({ compiled: null, issues, eligible, raw });
  const seasons = effectiveSeasons(rules), known = new Set(all.map(c => c.season));
  if (!seasons.length) error('Chưa chọn mùa thẻ nào.');
  const unknown = seasons.filter(s => !known.has(s));
  if (unknown.length) error(`Mùa thẻ không có trong dữ liệu: ${unknown.join(', ')}.`);
  if (rules.seasonGroups.length) {
    checkStage(rules.seasonGroups, 'Tỷ lệ mùa', error);
    const seen = new Map<string, string>();
    for (const g of rules.seasonGroups) {
      if (!g.seasons.length) error(`Nhóm mùa "${g.name}" chưa có mùa nào.`);
      for (const s of g.seasons) { if (seen.has(s)) error(`Mùa ${s} nằm ở cả nhóm "${seen.get(s)}" và "${g.name}"; mỗi mùa chỉ được thuộc một nhóm.`); else seen.set(s, g.name); }
    }
  }
  if (!rules.levels.length) error('Chưa có mức nâng cấp nào.'); else checkStage(rules.levels, 'Tỷ lệ mức nâng cấp', error);
  const badLevel = (l: number) => !Number.isInteger(l) || l < 1 || l > maxLevel;
  const levels = [...rules.levels.map(r => r.level), ...rules.seasonGroups.flatMap(g => g.level != null ? [g.level] : [])];
  if (levels.some(badLevel)) error(`Mức nâng cấp chỉ được từ +1 đến +${maxLevel}.`);
  if (new Set(rules.levels.map(r => r.level)).size !== rules.levels.length) error('Bảng mức nâng cấp có cấp bị lặp.');
  const checkAlpha = (a: number | undefined, where: string) => { if (a !== undefined && !(Number.isFinite(a) && a >= 0 && a <= 5)) error(`Hệ số Alpha ${where} phải từ 0 đến 5.`); };
  checkAlpha(rules.alpha, 'chung');
  if (rules.band) {
    const name = rules.band.type === 'ovr' ? 'Tỷ lệ OVR' : 'Tỷ lệ TOP';
    if (!rules.band.rows.length) error(`${name}: chưa có khoảng nào.`); else checkStage(rules.band.rows, name, error);
    const sorted = [...rules.band.rows].sort((a, b) => a.from - b.from);
    for (const r of sorted) { if (!Number.isInteger(r.from) || (r.to !== null && (!Number.isInteger(r.to) || r.to < r.from)) || (rules.band.type === 'rank' && r.from < 1)) error(`${name}: khoảng "${bandText(rules.band.type, r)}" không hợp lệ.`); checkAlpha(r.alpha, `ở khoảng ${bandText(rules.band.type, r)}`); }
    for (let i = 1; i < sorted.length; i++) if (sorted[i - 1].to === null || sorted[i - 1].to! >= sorted[i].from) error(`${name}: hai khoảng "${bandText(rules.band.type, sorted[i - 1])}" và "${bandText(rules.band.type, sorted[i])}" chồng lên nhau.`);
  }
  if (rules.top !== null && (!Number.isInteger(rules.top) || rules.top < 1)) error('Xếp hạng TOP phải là số nguyên từ 1.');
  if (rules.minOvr !== null && rules.maxOvr !== null && rules.minOvr > rules.maxOvr) error('OVR tối thiểu lớn hơn OVR tối đa.');
  if (Object.values(rules.weights).some(w => !Number.isFinite(w) || w < 0)) error('Trọng số riêng của cầu thủ không được âm.');
  if (Object.values(rules.bp).some(b => !validBp(b))) error('Giá BP tham chiếu sửa tay phải là số nguyên dương.');
  if (!/^[a-z0-9][a-z0-9_-]{0,59}$/.test(rules.pool)) error('Mã nhóm lịch sử chỉ gồm chữ thường, số, gạch nối (tối đa 60 ký tự).');
  checkDup(rules.dup, error);
  if (issues.some(i => i.kind === 'error')) return done();

  // 1. Lọc thẻ. OVR gốc (+1) lọc một lần; OVR sau nâng cấp lọc theo đúng cấp ở từng nhánh.
  const wanted = new Set(seasons), include = new Set(rules.include), exclude = new Set(rules.exclude);
  const ovrAt = (c: Cand, level: number) => rules.ovrType === 'base' ? c.ovrs[0] : c.ovrs[level - 1];
  const inOvr = (v: number) => (rules.minOvr === null || v >= rules.minOvr) && (rules.maxOvr === null || v <= rules.maxOvr);
  let pool = all.filter(c => wanted.has(c.season) && (!include.size || include.has(c.id)) && !exclude.has(c.id));
  const low = Math.min(...rules.levels.filter(r => r.pct > 0).map(r => r.level));
  // 2. TOP N / thứ hạng tính trên cả gói, theo BP ở cấp thấp nhất của gói.
  const rank = new Map<number, number>();
  if (rules.top !== null || rules.band?.type === 'rank') {
    const base = pool.filter(c => inOvr(ovrAt(c, low)));
    if (base.some(c => !validBp(bpOf(rules, c, low)))) { error(`Có cầu thủ chưa có giá BP ở +${low} nên không xếp hạng TOP được: ${base.filter(c => !validBp(bpOf(rules, c, low))).slice(0, 5).map(c => `#${c.id}`).join(', ')}. Hãy loại họ hoặc nhập BP tham chiếu.`); return done(); }
    let ranked = rankCards(rules, base, low);
    if (rules.top !== null) { if (ranked.length < rules.top) warn(`Chỉ có ${ranked.length} cầu thủ hợp lệ, ít hơn TOP ${rules.top}.`); ranked = ranked.slice(0, rules.top); }
    ranked.forEach((c, i) => rank.set(c.id, i + 1));
    pool = ranked;
  }
  const anyLevel = [...rules.levels.filter(r => r.pct > 0).map(r => r.level), ...rules.seasonGroups.flatMap(g => g.level != null ? [g.level] : [])];
  if (!pool.some(c => anyLevel.some(l => c.ovrs[l - 1] !== undefined && inOvr(ovrAt(c, l))))) { error('Không có cầu thủ nào khớp điều kiện của gói.'); return done(); }

  // 3. Dựng từng nhánh mùa → cấp → khoảng.
  const seasonStage: (SeasonGroup | null)[] = rules.seasonGroups.length ? rules.seasonGroups : [null];
  const leaves: { share: number; label: GroupLabel; items: Item[]; raw: number[] }[] = [];
  const noBp = new Set<number>(), outside = new Set<number>(), used = new Set<number>();
  let items = 0;
  for (const sg of seasonStage) {
    if (sg && sg.pct === 0) continue;
    const inSeason = sg ? pool.filter(c => sg.seasons.includes(c.season)) : pool;
    const levelStage = sg?.level != null ? [{ level: sg.level, pct: 100 }] : rules.levels;
    for (const lv of levelStage) {
      if (lv.pct === 0) continue;
      const atLevel = inSeason.filter(c => c.ovrs[lv.level - 1] !== undefined && inOvr(ovrAt(c, lv.level)));
      const banded = rules.band && sg?.band !== false ? rules.band : null;
      const place = (c: Cand) => banded!.type === 'ovr' ? ovrAt(c, lv.level) : rank.get(c.id)!;
      if (banded) for (const c of atLevel) if (!banded.rows.some(r => place(c) >= r.from && (r.to === null || place(c) <= r.to))) outside.add(c.id);
      for (const row of banded ? banded.rows : [null]) {
        if (row && row.pct === 0) continue;
        const members = row ? atLevel.filter(c => place(c) >= row.from && (row.to === null || place(c) <= row.to)) : atLevel;
        const label: GroupLabel = { ...(sg ? { s: sg.name } : {}), l: lv.level, ...(row ? { b: bandText(banded!.type, row) } : {}) };
        const where = [sg ? `mùa "${sg.name}"` : '', `+${lv.level}`, label.b ?? ''].filter(Boolean).join(' · ');
        const method = row?.method ?? rules.method, alpha = row?.alpha ?? rules.alpha;
        const rows = members.map(c => ({ c, bp: bpOf(rules, c, lv.level) }));
        for (const r of rows) if (!validBp(r.bp)) noBp.add(r.c.id);
        const priced = rows.filter((r): r is { c: Cand; bp: number } => validBp(r.bp));
        // Giá rẻ nhất của NHÓM là mốc: thẻ rẻ nhất có trọng số 1, thẻ càng đắt trọng số càng nhỏ.
        const cheapest = priced.reduce((m, r) => Math.min(m, r.bp), Infinity);
        const weighted = priced.map(({ c, bp }) => ({ c, bp, w: rules.weights[`${c.id}:${lv.level}`] ?? rules.weights[String(c.id)] ?? (method === 'bp' ? Math.pow(cheapest / bp, alpha) : 1) })).filter(r => r.w > 0);
        if (!weighted.length) { if (!members.length || priced.length) error(`Nhánh ${where} có tỷ lệ lớn hơn 0 nhưng không có cầu thủ nào.`); continue; }
        items += weighted.length;
        for (const r of weighted) used.add(r.c.id);
        leaves.push({ share: (sg ? sg.pct / 100 : 1) * (lv.pct / 100) * (row ? row.pct / 100 : 1), label, raw: weighted.map(r => r.w),
          items: weighted.map(({ c, bp }) => ({ id: c.id, level: lv.level, key: c.key, season: c.season, ovr: c.ovrs[lv.level - 1], bp, w: 0 })) });
      }
    }
  }
  if (noBp.size) error(`${noBp.size} cầu thủ chưa có giá BP tham chiếu hợp lệ (${[...noBp].slice(0, 5).map(id => `#${id}`).join(', ')}${noBp.size > 5 ? '…' : ''}). Hãy loại họ khỏi gói hoặc nhập BP tham chiếu.`);
  if (items > MAX_ITEMS) error(`Gói có ${items.toLocaleString('vi-VN')} thẻ (tính theo từng cấp), vượt giới hạn ${MAX_ITEMS.toLocaleString('vi-VN')}.`);
  if (issues.some(i => i.kind === 'error')) return done(used.size);
  if (outside.size) warn(`${outside.size} cầu thủ hợp lệ nhưng nằm ngoài mọi khoảng ${rules.band!.type === 'ovr' ? 'OVR' : 'TOP'}, sẽ không mở ra được.`);

  // 4. Đổi sang số nguyên.
  const shares = apportion(leaves.map(l => l.share), UNITS);
  if (shares.some(p => p < 1)) { error('Có nhánh tỷ lệ nhỏ hơn mức hệ thống lưu được (0,0000000000001%).'); return done(used.size); }
  const groups = leaves.map((leaf, i): Group => {
    const sum = leaf.raw.reduce((a, b) => a + b, 0);
    leaf.items.forEach((item, k) => { raw.set(cardKey(item), leaf.raw[k]); item.w = Math.max(1, Math.round(leaf.raw[k] / sum * WEIGHT_TOTAL)); });
    return { p: shares[i], total: leaf.items.reduce((a, b) => a + b.w, 0), label: leaf.label, items: leaf.items };
  });
  return { compiled: { groups, dup: compileDup(rules.dup) }, issues, eligible: used.size, raw };
}

// ===== Chống trùng =====
export type Past = { id: number; level: number; key: string };
export const cardKey = (c: { id: number; level: number }) => `${c.id}:${c.level}`;
/** Hệ số (phần vạn) của một thẻ theo lịch sử, mới nhất đứng đầu. Mỗi lượt cũ chỉ thuộc một loại A / B / C; lấy hệ số mạnh nhất, không nhân chồng. */
export function dupMultiplier(item: Past, past: readonly Past[], dup: Dup): number {
  let same = 0, other = false, season = false;
  for (const h of past) {
    if (h.id === item.id) { if (h.level === item.level) same++; else other = true; }
    else if (h.key === item.key) season = true;
  }
  let m = MULT_ONE;
  if (dup.same) m = Math.min(m, dup.same[Math.min(same, dup.same.length - 1)]);
  if (dup.repeat !== null && past.length && past[0].id === item.id && past[0].level === item.level) m = Math.min(m, dup.repeat);
  if (dup.other !== null && other) m = Math.min(m, dup.other);
  if (dup.season !== null && season) m = Math.min(m, dup.season);
  return m;
}
/** Xác suất từng thẻ (0–1) theo thứ tự nhóm / thẻ: gốc và hiện tại sau chống trùng. taken = thẻ đã ra trong loạt / vòng (hai chế độ không trùng). */
export function probabilities(c: Compiled, past: readonly Past[] = [], taken: ReadonlySet<string> = new Set()) {
  const recent = past.slice(0, c.dup.window), keys = new Set(recent.map(h => h.key));
  const unique = c.dup.mode === 'BATCH_UNIQUE' || c.dup.mode === 'GUARANTEED_UNIQUE';
  const left = c.groups.map(g => unique && taken.size ? g.items.filter(i => !taken.has(cardKey(i))).length : g.items.length);
  // Cam kết không trùng: nhóm đã ra hết thẻ thì bỏ, chia lại cho các nhóm còn; hết sạch thì sang vòng mới.
  const cycle = c.dup.mode === 'GUARANTEED_UNIQUE' && left.every(n => n === 0);
  const open = c.dup.mode === 'GUARANTEED_UNIQUE' && !cycle ? c.groups.reduce((s, g, i) => s + (left[i] ? g.p : 0), 0) : UNITS;
  return c.groups.map((g, gi) => {
    const share = c.dup.mode === 'GUARANTEED_UNIQUE' && !cycle ? (left[gi] ? g.p / open : 0) : g.p / UNITS;
    const skip = unique && left[gi] > 0 && !cycle;
    const eff = g.items.map(i => c.dup.mode === 'SOFT_ANTI_DUPLICATE' && keys.has(i.key) ? i.w * dupMultiplier(i, recent, c.dup) / MULT_ONE : skip && taken.has(cardKey(i)) ? 0 : i.w);
    const total = eff.reduce((a, b) => a + b, 0);
    return g.items.map((i, k) => ({ item: i, group: gi, base: g.p / UNITS * i.w / g.total, now: total ? share * eff[k] / total : 0 }));
  }).flat();
}

// ===== Dạng gửi máy chủ =====
export const toWire = (c: Compiled) => ({ dup: c.dup, groups: c.groups.map(g => [g.p, g.label] as const), items: c.groups.flatMap((g, i) => g.items.map(x => [i + 1, x.id, x.level, x.key, x.season, x.ovr, x.bp, x.w] as const)) });
export type Wire = { dup: Dup; groups: (readonly [number, GroupLabel])[]; items: (readonly [number, number, number, string, string, number, number, number])[] };
export function fromWire(wire: Wire): Compiled {
  const groups: Group[] = wire.groups.map(([p, label]) => ({ p, label, total: 0, items: [] }));
  for (const [g, id, level, key, season, ovr, bp, w] of wire.items) { groups[g - 1].items.push({ id, level, key, season, ovr, bp, w }); groups[g - 1].total += w; }
  return { dup: wire.dup, groups };
}

// ===== Thống kê =====
export type Row = { item: Item; group: number; base: number };
export const byValue = (a: { item: Item }, b: { item: Item }) => b.item.bp - a.item.bp || b.item.ovr - a.item.ovr || a.item.id - b.item.id || b.item.level - a.item.level;
export function describe(c: Compiled) {
  const rows: Row[] = probabilities({ ...c, dup: { ...c.dup, mode: 'INDEPENDENT_RANDOM' } }).map(({ item, group, base }) => ({ item, group, base })), sorted = [...rows].sort(byValue);
  const sumBy = <K,>(key: (r: Row) => K) => { const m = new Map<K, number>(); for (const r of rows) m.set(key(r), (m.get(key(r)) ?? 0) + r.base); return m; };
  const topChance = (n: number) => sorted.slice(0, n).reduce((s, r) => s + r.base, 0);
  let acc = 0, median = sorted[0].item.bp;
  for (let i = sorted.length - 1; i >= 0; i--) { acc += sorted[i].base; if (acc >= .5 - 1e-12) { median = sorted[i].item.bp; break; } }
  return {
    rows, sorted, cards: new Set(rows.map(r => r.item.id)).size,
    total: c.groups.reduce((s, g) => s + g.p, 0) / UNITS,
    seasons: sumBy(r => r.item.season), levels: sumBy(r => r.item.level), ovrs: sumBy(r => r.item.ovr),
    groups: c.groups.map(g => ({ label: g.label, chance: g.p / UNITS, count: g.items.length })),
    top: topChance,
    expected: rows.reduce((s, r) => s + r.base * r.item.bp, 0), median, min: sorted[sorted.length - 1].item.bp, max: sorted[0].item.bp,
    above: (bp: number) => rows.reduce((s, r) => s + (r.item.bp > bp ? r.base : 0), 0),
    // Rút độc lập: khả năng thẻ vừa mở đã ra trong `window` lượt trước.
    duplicate: rows.reduce((s, r) => s + r.base * (1 - Math.pow(1 - r.base, c.dup.window)), 0),
  };
}
export type Described = ReturnType<typeof describe>;

// ===== Rút thẻ (trình mô phỏng). Cùng luật với fco_odds_roll trên máy chủ. =====
class Tree {
  readonly eff: Float64Array; private readonly t: Float64Array; private readonly top: number; total = 0;
  constructor(base: number[]) {
    const n = base.length; this.eff = new Float64Array(n); this.t = new Float64Array(n + 1); this.top = 1 << Math.floor(Math.log2(n));
    base.forEach((w, i) => this.set(i, w));
  }
  set(i: number, w: number) {
    const d = w - this.eff[i]; if (!d) return;
    this.eff[i] = w; this.total += d;
    for (let k = i + 1; k < this.t.length; k += k & -k) this.t[k] += d;
  }
  find(r: number) {
    let pos = 0;
    for (let step = this.top; step; step >>= 1) { const next = pos + step; if (next < this.t.length && this.t[next] <= r) { pos = next; r -= this.t[next]; } }
    return Math.min(pos, this.eff.length - 1);
  }
}
export class Sampler {
  private readonly cum: number[] = []; private readonly trees: Tree[]; private readonly byKey: Map<string, [number, number][]> = new Map();
  private readonly left: number[]; private past: Past[] = []; private taken: [number, number][] = []; private seq = 0;
  private readonly c: Compiled; private readonly rand: () => number;
  // Không dùng tham số khai báo sẵn thuộc tính: test SQL nạp thẳng file này bằng Node (chỉ bỏ kiểu, không biên dịch).
  constructor(c: Compiled, rand: () => number) {
    this.c = c; this.rand = rand;
    let acc = 0; for (const g of c.groups) this.cum.push(acc += g.p);
    this.trees = c.groups.map(g => new Tree(g.items.map(i => i.w)));
    this.left = c.groups.map(g => g.items.length);
    if (c.dup.mode === 'SOFT_ANTI_DUPLICATE') c.groups.forEach((g, gi) => g.items.forEach((i, k) => { const list = this.byKey.get(i.key); if (list) list.push([gi, k]); else this.byKey.set(i.key, [[gi, k]]); }));
  }
  private reset() { for (const [g, k] of this.taken) { this.trees[g].set(k, this.c.groups[g].items[k].w); this.left[g]++; } this.taken = []; }
  /** Bắt đầu lại như một người chơi mới (xoá lịch sử). */
  restart() {
    this.reset(); this.seq = 0;
    const keys = new Set(this.past.map(h => h.key)); this.past = [];
    for (const key of keys) for (const [g, k] of this.byKey.get(key) ?? []) this.trees[g].set(k, this.c.groups[g].items[k].w);
  }
  /** Trả về [nhóm, vị trí thẻ trong nhóm] và ghi vào lịch sử. */
  draw(): [number, number] {
    const { c } = this, { dup } = c, sure = dup.mode === 'GUARANTEED_UNIQUE', batch = dup.mode === 'BATCH_UNIQUE';
    if (batch && this.seq % dup.batch === 0) this.reset();
    if (sure && this.left.every(n => n === 0)) this.reset();
    let g: number;
    if (sure) {
      let r = this.rand() * c.groups.reduce((s, x, i) => s + (this.left[i] ? x.p : 0), 0); g = -1;
      for (let i = 0; i < c.groups.length; i++) if (this.left[i]) { g = i; if (r < c.groups[i].p) break; r -= c.groups[i].p; }
    } else { const r = this.rand() * UNITS; let lo = 0, hi = this.cum.length - 1; while (lo < hi) { const mid = (lo + hi) >> 1; if (this.cum[mid] > r) hi = mid; else lo = mid + 1; } g = lo; }
    const tree = this.trees[g], items = c.groups[g].items;
    let k: number;
    if (batch && !this.left[g]) { // Loạt đã ra hết thẻ của nhóm: cho phép trùng, giữ nguyên tỷ lệ nhóm.
      let r = this.rand() * c.groups[g].total; k = items.length - 1;
      for (let i = 0; i < items.length; i++) { if (r < items[i].w) { k = i; break; } r -= items[i].w; }
    } else do { k = tree.find(this.rand() * tree.total); } while (!(tree.eff[k] > 0));
    const item = items[k]; this.seq++;
    if (dup.mode === 'SOFT_ANTI_DUPLICATE') {
      const touched = new Set([item.key]); if (this.past.length) touched.add(this.past[0].key);
      this.past.unshift({ id: item.id, level: item.level, key: item.key });
      if (this.past.length > dup.window) touched.add(this.past.pop()!.key);
      for (const key of touched) for (const [gi, i] of this.byKey.get(key) ?? []) { const it = c.groups[gi].items[i]; this.trees[gi].set(i, it.w * dupMultiplier(it, this.past, dup) / MULT_ONE); }
    } else if ((sure || batch) && tree.eff[k] > 0) { tree.set(k, 0); this.left[g]--; this.taken.push([g, k]); }
    return [g, k];
  }
}

export type SimResult = {
  openings: number; totalBp: number; average: number; median: number; best: Item; worst: Item; unique: number;
  duplicates: number; recent: number; consecutive: number; streak: number; top1: number; top5: number; top10: number;
  seasons: [string, number][]; levels: [number, number][]; ovrs: [number, number][]; values: [number, number][];
};
/** Mô phỏng n lượt liên tiếp của một người chơi mới. Chỉ tính trong bộ nhớ, không gọi máy chủ. */
export function simulate(c: Compiled, n: number, rand: () => number, progress: (done: number) => void = () => {}): SimResult {
  const s = new Sampler(c, rand), offset: number[] = []; let size = 0;
  for (const g of c.groups) { offset.push(size); size += g.items.length; }
  const flat = c.groups.flatMap(g => g.items), counts = new Float64Array(size), lastSeen = new Float64Array(size).fill(-Infinity);
  let duplicates = 0, recent = 0, consecutive = 0, streak = 0, run = 0, prev = -1;
  for (let i = 0; i < n; i++) {
    const [g, k] = s.draw(), at = offset[g] + k;
    if (counts[at]) duplicates++;
    if (i - lastSeen[at] <= c.dup.window) recent++;
    if (at === prev) { consecutive++; run++; if (run > streak) streak = run; } else run = 0;
    counts[at]++; lastSeen[at] = i; prev = at;
    if ((i + 1) % 50000 === 0) progress(i + 1);
  }
  const rows = flat.map((item, i) => ({ item, n: counts[i] })), got = rows.filter(r => r.n), sorted = [...rows].sort(byValue), hit = [...got].sort(byValue);
  const sum = (list: { n: number }[]) => list.reduce((a, b) => a + b.n, 0);
  const by = <K,>(key: (i: Item) => K) => { const m = new Map<K, number>(); for (const r of got) m.set(key(r.item), (m.get(key(r.item)) ?? 0) + r.n); return [...m]; };
  let acc = 0, median = hit[0].item.bp;
  for (let i = hit.length - 1; i >= 0; i--) { acc += hit[i].n; if (acc >= n / 2) { median = hit[i].item.bp; break; } }
  const totalBp = got.reduce((a, r) => a + r.n * r.item.bp, 0);
  return {
    openings: n, totalBp, average: totalBp / n, median, best: hit[0].item, worst: hit[hit.length - 1].item, unique: got.length,
    duplicates, recent, consecutive, streak: streak ? streak + 1 : 1, top1: sum(sorted.slice(0, 1)), top5: sum(sorted.slice(0, 5)), top10: sum(sorted.slice(0, 10)),
    seasons: by(i => i.season).sort((a, b) => b[1] - a[1]), levels: by(i => i.level).sort((a, b) => a[0] - b[0]), ovrs: by(i => i.ovr).sort((a, b) => a[0] - b[0]),
    values: by(i => Math.floor(Math.log10(i.bp))).sort((a, b) => a[0] - b[0]),
  };
}
/** Giá trị trung bình của `size` lượt mở đầu tiên, lấy trên `players` người chơi mới (EV có tính lịch sử). se = sai số chuẩn. */
export function simulateSessions(c: Compiled, size: number, players: number, rand: () => number) {
  const s = new Sampler(c, rand); let sum = 0, square = 0;
  for (let p = 0; p < players; p++) {
    s.restart(); let total = 0;
    for (let i = 0; i < size; i++) { const [g, k] = s.draw(); total += c.groups[g].items[k].bp; }
    sum += total; square += total * total;
  }
  const mean = sum / players;
  return { mean, se: Math.sqrt(Math.max(0, square / players - mean * mean) / players) };
}
/** Số ngẫu nhiên 0 ≤ x < 1 (53 bit) từ crypto, lấy theo khối cho nhanh. */
export function secureRandom(): () => number {
  const buf = new Uint32Array(8192); let at = buf.length;
  return () => { if (at >= buf.length) { crypto.getRandomValues(buf); at = 0; } const hi = buf[at++] >>> 5, lo = buf[at++] >>> 6; return (hi * 67108864 + lo) / 9007199254740992; };
}

// ===== Hiển thị =====
const big = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 2 }), small = new Intl.NumberFormat('vi-VN', { maximumSignificantDigits: 3 }), fine = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 12 });
/** 0–1 → phần trăm. Tỷ lệ khác 0 không bao giờ hiện 0%, tỷ lệ chưa đủ 100% không bao giờ hiện 100%. */
export function percent(chance: number) {
  const v = chance * 100;
  return `${(v >= 1 ? v >= 99.995 && v < 100 ? fine : big : small).format(v)}%`;
}
