import test from 'node:test';
import assert from 'node:assert/strict';
import { MULT_ONE, UNITS, Sampler, compile, compileDup, defaultRules, describe, dupMultiplier, fromWire, percent, probabilities, simulate, simulateSessions, toWire } from '../src/pack-odds/engine';
import type { Cand, Compiled, DupMode, Past, Rules } from '../src/pack-odds/engine';
import { LEVEL_5_10, OVR110, SEASON_MIX, TOP100, TOPS, scaleBands } from '../src/pack-odds/presets';
import { allCards, configurable, currentRules, legacyCompiled, playerKey, starterRules } from '../src/pack-odds/cards';
import { fromCsv, toCsv } from '../src/pack-odds/csv';
import { MAX_LEVEL, TIERS, packOdds, packs, players } from '../src/game';
import { isCustomCard } from '../src/custom-cards';

// Bộ sinh giả ngẫu nhiên cố định cho test (mulberry32) để kết quả không dao động giữa các lần chạy.
const rng = (seed: number) => { let a = seed >>> 0; const next = () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; return () => (Math.floor(next() * 67108864) * 134217728 + Math.floor(next() * 134217728)) / 9007199254740992; };
// 200 thẻ: 4 mùa a–d, OVR +1 từ 110 đến 134, giá +1 tăng dần; mỗi cầu thủ có 2 thẻ ở hai mùa (cùng key).
const cards: Cand[] = Array.from({ length: 200 }, (_, i) => ({ id: i + 1, key: `p${i % 100}`, season: 'abcd'[Math.floor(i / 50)], ovrs: Array.from({ length: 16 }, (_, l) => 110 + i % 25 + l), prices: Array.from({ length: 16 }, (_, l) => (i + 1) * 1000 * 2 ** l) }));
const rules = (over: Partial<Rules> = {}): Rules => ({ ...defaultRules('test'), seasons: ['a', 'b', 'c', 'd'], ...over });
const build = (over: Partial<Rules> = {}, list = cards) => { const r = compile(rules(over), list, 16); assert.ok(r.compiled, r.issues.map(i => i.text).join('\n')); return r.compiled; };
const fails = (over: Partial<Rules>, pattern: RegExp, list = cards) => { const r = compile(rules(over), list, 16); assert.equal(r.compiled, null); assert.match(r.issues.filter(i => i.kind === 'error').map(i => i.text).join('\n'), pattern); };
const near = (a: number, b: number, eps = 1e-12) => assert.ok(Math.abs(a - b) <= eps, `${a} ≠ ${b}`);
const sum = (list: number[]) => list.reduce((a, b) => a + b, 0);
// Khoảng tin cậy nhị thức 5σ: sai ngẫu nhiên khoảng 1 / 1,7 triệu mỗi phép so.
const within = (hits: number, n: number, p: number, what: string) => assert.ok(Math.abs(hits - n * p) <= 5 * Math.sqrt(n * p * (1 - p)) + 1, `${what}: ${hits}/${n}, lý thuyết ${n * p}`);

test('1. Đồng đều: mọi thẻ cùng tỷ lệ, tổng đúng 100% theo số nguyên', () => {
  for (const over of [{ method: 'uniform' as const }, { method: 'bp' as const, alpha: 0 }]) {
    const c = build(over), d = describe(c);
    assert.equal(sum(c.groups.map(g => g.p)), UNITS);
    for (const r of d.rows) near(r.base, 1 / 200);
  }
});
test('2. Theo giá BP: W = (BP rẻ nhất ÷ BP)^Alpha', () => {
  for (const alpha of [.3, .5, .65, .8, 1, 1.5]) {
    const d = describe(build({ alpha })), at = (id: number) => d.rows.find(r => r.item.id === id)!.base;
    for (const id of [2, 50, 200]) near(at(id) / at(1), Math.pow(1 / id, alpha), 1e-9);
  }
});
test('3. TOP 100: tỷ lệ từng khoảng hạng đúng mẫu, đồng hạng giá phân định cố định', () => {
  assert.equal(sum(TOP100.map(r => r.pct * 100)), 10000);
  const c = build({ top: 100, band: { type: 'rank', rows: TOP100 } }), d = describe(c);
  assert.deepEqual(d.groups.map(g => [g.label.b, g.count]), [['TOP 1', 1], ['TOP 2–5', 4], ['TOP 6–10', 5], ['TOP 11–20', 10], ['TOP 21–40', 20], ['TOP 41–60', 20], ['TOP 61–100', 40]]);
  d.groups.forEach((g, i) => near(g.chance, TOP100[i].pct / 100));
  near(d.top(1), .0005); near(d.top(5), .005); near(d.top(10), .02); near(d.top(100), 1);
  // Cùng giá: OVR cao trước, rồi mã nhỏ trước — đảo thứ tự đầu vào không đổi hạng.
  const tie = cards.slice(0, 20).map(x => ({ ...x, prices: x.prices.map(() => 5000) }));
  const pick = (list: Cand[]) => compile(rules({ seasons: ['a'], top: 5, method: 'uniform' }), list, 16).compiled!.groups[0].items.map(i => i.id);
  assert.deepEqual(pick(tie), [20, 19, 18, 17, 16]); assert.deepEqual(pick([...tie].reverse()), pick(tie));
  // Dùng nguyên bảng TOP 100 cho gói ít thẻ hơn: báo lỗi nhánh rỗng chứ không tự dồn tỷ lệ.
  fails({ top: 50, band: { type: 'rank', rows: TOP100 } }, /TOP 61–100 có tỷ lệ lớn hơn 0 nhưng không có cầu thủ/);
  for (const n of TOPS) { const rows = scaleBands(n); assert.equal(rows[0].from, 1); assert.equal(rows.at(-1)!.to, n); rows.forEach((r, i) => { assert.ok(r.to! >= r.from); if (i) assert.equal(r.from, rows[i - 1].to! + 1); }); }
});
test('4. Khoảng OVR: OVR gốc và OVR sau nâng cấp là hai cách lọc khác nhau, không giới hạn trần', () => {
  const c = build({ band: { type: 'ovr', rows: OVR110 } }), d = describe(c);
  d.groups.forEach((g, i) => near(g.chance, OVR110[i].pct / 100));
  const level5 = [{ level: 5, pct: 100 }];
  const base = build({ ovrType: 'base', minOvr: 130, levels: level5 }), final = build({ ovrType: 'final', minOvr: 130, levels: level5 });
  assert.equal(Math.min(...base.groups[0].items.map(i => i.ovr)), 134); assert.equal(Math.min(...final.groups[0].items.map(i => i.ovr)), 130);
  const high = cards.map(x => ({ ...x, ovrs: x.ovrs.map(o => o + 100) }));
  assert.ok(build({ band: { type: 'ovr', rows: [{ from: 1, to: 220, pct: 50 }, { from: 221, to: null, pct: 50 }] } }, high));
});
test('5–6. Tỷ lệ mùa và cấp: xác suất nhánh là tích có điều kiện, từng tầng vẫn đúng tỷ lệ công bố', () => {
  const seasonGroups = [{ name: 'Thường', seasons: ['a', 'b'], pct: 90 }, { name: 'Hiếm', seasons: ['c'], pct: 9.9 }, { name: 'MY', seasons: ['d'], pct: .1, level: 1 }];
  const d = describe(build({ seasonGroups, levels: LEVEL_5_10 }));
  near((d.seasons.get('a') ?? 0) + (d.seasons.get('b') ?? 0), .9); near(d.seasons.get('c')!, .099); near(d.seasons.get('d')!, .001);
  near(d.levels.get(1)!, .001); for (const l of LEVEL_5_10) near(d.levels.get(l.level)!, .999 * l.pct / 100);
  // Mùa đặt band: false không đi qua bảng OVR.
  const mixed = describe(build({ seasonGroups: [{ name: 'x', seasons: ['a'], pct: 99 }, { name: 'y', seasons: ['d'], pct: 1, band: false }], band: { type: 'ovr', rows: [{ from: 110, to: 120, pct: 80 }, { from: 121, to: null, pct: 20 }] } }));
  assert.deepEqual(mixed.groups.map(g => Math.round(g.chance * 1e6) / 1e6), [.792, .198, .01]);
});
test('7. Trọng số riêng: ví dụ 50 / 40 / 10 của yêu cầu ra đúng tỷ lệ và giá trị kỳ vọng 230 tỷ', () => {
  const list: Cand[] = [100e9, 200e9, 1000e9].map((bp, i) => ({ id: i + 1, key: `k${i}`, season: 'a', ovrs: [120], prices: [bp] }));
  const d = describe(build({ seasons: ['a'], method: 'custom', weights: { 1: 50, 2: 40, 3: 10 } }, list));
  assert.deepEqual(d.rows.map(r => Math.round(r.base * 1e9) / 1e9), [.5, .4, .1]);
  near(d.expected, 230e9, 1); assert.equal(d.median, 100e9); assert.equal(d.min, 100e9); assert.equal(d.max, 1000e9); near(d.above(150e9), .5);
  assert.equal(build({ weights: { 1: 0, '2:1': 5 } }).groups[0].items.some(i => i.id === 1), false, 'trọng số 0 = loại thẻ');
});

const dup = compileDup(defaultRules('x').dup), me = { id: 1, level: 5, key: 'p' };
const past = (...list: [number, number, string][]): Past[] => list.map(([id, level, key]) => ({ id, level, key }));
const far: [number, number, string] = [99, 1, 'z'];
test('8. Trùng y hệt: 1 / 0,6 / 0,3 / 0,1 / 0,03 / 0,01 theo số lần, luôn tính từ trọng số gốc', () => {
  const same: [number, number, string] = [1, 5, 'p'];
  [10000, 6000, 3000, 1000, 300, 100, 100, 100].forEach((m, n) => assert.equal(dupMultiplier(me, past(far, ...Array.from({ length: n }, () => same)), dup), m));
});
test('9–10. Khác cấp ×0,6, khác mùa ×0,9; nhiều loại cùng lúc lấy hệ số mạnh nhất, không nhân chồng', () => {
  assert.equal(dupMultiplier(me, past(far, [1, 6, 'p']), dup), 6000);
  assert.equal(dupMultiplier(me, past(far, [2, 5, 'p']), dup), 9000);
  assert.equal(dupMultiplier(me, past(far, [1, 5, 'p'], [1, 6, 'p'], [2, 5, 'p']), dup), 6000);
  assert.equal(dupMultiplier(me, past([3, 5, 'q'], [4, 5, 'r']), dup), 10000, 'khác cầu thủ cùng mùa / cùng OVR không bị giảm');
  assert.equal(dupMultiplier(me, past(far, [1, 6, 'p'], [2, 5, 'p']), { ...dup, other: null, season: null }), 10000, 'tắt được từng loại');
  assert.equal(dupMultiplier(me, past(far, [1, 5, 'p']), { ...dup, same: null }), 10000);
});
test('11. Trùng ngay lượt trước ×0,2 — lấy nhỏ hơn, không nhân với bảng', () => {
  assert.equal(dupMultiplier(me, past([1, 5, 'p']), dup), 2000);
  assert.equal(dupMultiplier(me, past([1, 5, 'p'], [1, 5, 'p'], [1, 5, 'p']), dup), 1000);
  assert.equal(dupMultiplier(me, past([1, 5, 'p']), { ...dup, repeat: null }), 6000);
});
test('12. Lịch sử cũ hơn cửa sổ thì hết tác dụng', () => {
  const c = build({ dup: { ...defaultRules('x').dup, window: 3 } }), item = c.groups[0].items[0], h: Past = { id: item.id, level: 1, key: item.key }, z: Past = { id: 999, level: 1, key: 'zz' };
  const now = (list: Past[]) => probabilities(c, list).find(r => r.item.id === item.id)!;
  assert.ok(now([z, z, h]).now < now([z, z, h]).base * .7); near(now([z, z, z, h]).now, now([z, z, z, h]).base);
});
test('Chống trùng không đổi tỷ lệ nhóm: mùa hiếm 1% vẫn 1% dù vừa ra thẻ mùa đó', () => {
  const c = build({ seasonGroups: [{ name: 'Thường', seasons: ['a'], pct: 99 }, { name: 'MY', seasons: ['d'], pct: 1 }] }), [common, rare] = c.groups;
  for (const list of [[rare.items[0]], Array.from({ length: 10 }, () => rare.items[0]), common.items.slice(0, 10)]) {
    const rows = probabilities(c, list.map(i => ({ id: i.id, level: i.level, key: i.key })));
    near(sum(rows.filter(r => r.group === 1).map(r => r.now)), .01); near(sum(rows.map(r => r.now)), 1);
  }
});
test('13. Nhóm chỉ có một thẻ: giảm trùng không làm nhóm biến mất', () => {
  const c = build({ seasons: ['a'], include: [7] }), it = c.groups[0].items[0];
  near(probabilities(c, Array.from({ length: 10 }, () => it))[0].now, 1);
  const r = simulate(c, 500, rng(1)); assert.equal(r.unique, 1); assert.equal(r.streak, 500);
});
test('14–15. Cấu hình sai bị chặn kèm câu tiếng Việt', () => {
  fails({ seasons: [] }, /Chưa chọn mùa/); fails({ seasons: ['khong-co'] }, /không có trong dữ liệu/); fails({ minOvr: 500 }, /Không có cầu thủ nào khớp/);
  fails({ levels: [{ level: 1, pct: 99.99 }] }, /đang là 99,99%, phải đúng 100%/); fails({ levels: [{ level: 1, pct: 101 }, { level: 2, pct: -1 }] }, /không được âm/);
  fails({ levels: [{ level: 17, pct: 100 }] }, /\+1 đến \+16/); fails({ levels: [{ level: 1, pct: NaN }] }, /chưa nhập/);
  fails({ seasonGroups: [{ name: 'x', seasons: ['a'], pct: 50 }, { name: 'y', seasons: ['a', 'b'], pct: 50 }] }, /mỗi mùa chỉ được thuộc một nhóm/);
  fails({ band: { type: 'ovr', rows: [{ from: 110, to: 134, pct: 99 }, { from: 200, to: null, pct: 1 }] } }, /OVR 200\+ có tỷ lệ lớn hơn 0 nhưng không có cầu thủ/);
  fails({ band: { type: 'ovr', rows: [{ from: 110, to: 120, pct: 50 }, { from: 120, to: null, pct: 50 }] } }, /chồng lên nhau/);
  fails({ weights: { 1: -1 } }, /không được âm/); fails({ alpha: 9 }, /Alpha/); fails({ pool: 'Có Dấu' }, /Mã nhóm lịch sử/);
  fails({ dup: { ...defaultRules('x').dup, same: [1, 0] } }, /0,0001 đến 1/); fails({ dup: { ...defaultRules('x').dup, window: 0 } }, /1 đến 200/);
  // Thiếu giá: báo rõ mã thẻ, không coi là thẻ rẻ nhất.
  const noPrice = cards.map(x => x.id === 3 ? { ...x, prices: x.prices.map(() => null) } : x);
  fails({}, /1 cầu thủ chưa có giá BP tham chiếu hợp lệ \(#3\)/, noPrice); assert.ok(build({ exclude: [3] }, noPrice)); assert.ok(build({ bp: { '3:1': 5000 } }, noPrice));
  // Tổng 100% bằng số lẻ không vướng sai số số thực (0,1 + 0,2…).
  assert.ok(build({ levels: [.1, .2, .3, 99.4].map((pct, i) => ({ level: i + 1, pct })) }));
});
test('16. Tỷ lệ cực hiếm: giữ đúng tới 10⁻¹⁵ và không bao giờ hiện 0%', () => {
  const c = build({ seasonGroups: [{ name: 'x', seasons: ['a'], pct: 99.9999999999 }, { name: 'y', seasons: ['d'], pct: 1e-10 }], levels: [{ level: 1, pct: 99.9 }, { level: 16, pct: .1 }] });
  assert.equal(sum(c.groups.map(g => g.p)), UNITS); assert.deepEqual(c.groups.slice(2).map(g => g.p), [999, 1]);
  for (const r of describe(c).rows) { assert.ok(r.base > 0); assert.doesNotMatch(percent(r.base), /^0%$|^0,0*%$/); }
  assert.equal(percent(.0005), '0,05%'); assert.equal(percent(1e-15), '0,0000000000001%'); assert.equal(percent(.12345), '12,35%'); assert.equal(percent(1), '100%'); assert.notEqual(percent(.9999999), '100%');
});

test('Monte Carlo 300.000 lượt: rút độc lập và giảm trùng mềm đều giữ đúng tỷ lệ mùa / cấp (5σ)', () => {
  const over = { seasonGroups: [{ name: 'Thường', seasons: ['a', 'b'], pct: 90 }, { name: 'Hiếm', seasons: ['c'], pct: 9 }, { name: 'MY', seasons: ['d'], pct: 1 }], levels: LEVEL_5_10 };
  const n = 300000, c = build(over), d = describe(c), stats: Record<string, number> = {};
  for (const mode of ['INDEPENDENT_RANDOM', 'SOFT_ANTI_DUPLICATE'] as DupMode[]) {
    const s = new Sampler({ ...c, dup: { ...c.dup, mode } }, rng(7)), hits = c.groups.map(() => 0), byItem = new Map<string, number>(); let repeat = 0, prev = '';
    for (let i = 0; i < n; i++) { const [g, k] = s.draw(), key = `${g}:${k}`; hits[g]++; byItem.set(key, (byItem.get(key) ?? 0) + 1); if (key === prev) repeat++; prev = key; }
    hits.forEach((h, g) => within(h, n, c.groups[g].p / UNITS, `${mode} nhóm ${g}`)); stats[mode] = repeat;
    if (mode === 'INDEPENDENT_RANDOM') for (const r of d.sorted.slice(-20)) within(byItem.get(`${r.group}:${c.groups[r.group].items.indexOf(r.item)}`) ?? 0, n, r.base, `thẻ ${r.item.id}`);
  }
  assert.ok(stats.SOFT_ANTI_DUPLICATE < stats.INDEPENDENT_RANDOM * .35, `trùng liền: mềm ${stats.SOFT_ANTI_DUPLICATE}, độc lập ${stats.INDEPENDENT_RANDOM}`);
});
test('Bộ rút dùng đúng xác suất hiệu lực: tần suất có điều kiện theo lịch sử khớp probabilities()', () => {
  const c = build({ seasons: ['a'], include: [1, 2, 3, 4], alpha: .5 }), n = 200000, s = new Sampler(c, rng(3)), items = c.groups[0].items;
  // So tổng kỳ vọng có điều kiện từng lượt với số lần ra thật.
  const expected = items.map(() => 0), hits = items.map(() => 0), hist: Past[] = [];
  const cache = new Map<string, number[]>();
  for (let i = 0; i < n; i++) {
    const key = hist.map(h => h.id).join(); let p = cache.get(key); if (!p) { p = probabilities(c, hist).map(r => r.now); cache.set(key, p); }
    p.forEach((v, k) => { expected[k] += v; });
    const [, k] = s.draw(); hits[k]++; hist.unshift(items[k]); if (hist.length > 10) hist.pop();
  }
  hits.forEach((h, k) => assert.ok(Math.abs(h - expected[k]) <= 5 * Math.sqrt(expected[k]), `thẻ ${k}: ${h} so với ${expected[k]}`));
});
test('Loạt không trùng và cam kết không trùng', () => {
  const small = { seasons: ['a'], include: [1, 2, 3, 4, 5, 6], method: 'uniform' as const }, base = defaultRules('x').dup;
  const run = (c: Compiled, n: number) => { const s = new Sampler(c, rng(5)); return Array.from({ length: n }, () => s.draw()[1]); };
  const sure = run(build({ ...small, dup: { ...base, mode: 'GUARANTEED_UNIQUE' } }), 60); for (let i = 0; i < 60; i += 6) assert.equal(new Set(sure.slice(i, i + 6)).size, 6);
  const batch = run(build({ ...small, dup: { ...base, mode: 'BATCH_UNIQUE', batch: 4 } }), 400); for (let i = 0; i < 400; i += 4) assert.equal(new Set(batch.slice(i, i + 4)).size, 4);
  const over = run(build({ ...small, dup: { ...base, mode: 'BATCH_UNIQUE', batch: 10 } }), 100); for (let i = 0; i < 100; i += 10) assert.equal(new Set(over.slice(i, i + 10)).size, 6, 'hết thẻ trong loạt thì cho trùng lại');
});
test('Dạng gửi máy chủ đọc lại y nguyên; CSV xuất rồi nhập lại không mất trọng số và BP sửa tay', () => {
  const c = build({ levels: LEVEL_5_10, seasonGroups: [{ name: 'x', seasons: ['a', 'b', 'c', 'd'], pct: 100 }] });
  assert.deepEqual(fromWire(JSON.parse(JSON.stringify(toWire(c)))), c);
  const weights = { '1:1': 2.5, 2: 3 }, bp = { '5:1': 7777 }, d = describe(build({ weights, bp }));
  const csv = toCsv(d.sorted, id => id === 1 ? '=HYPERLINK("x")' : `Thẻ ${id}`, s => s, weights);
  assert.match(csv, /"'=HYPERLINK\(""x""\)"/, 'chặn công thức Excel');
  const back = fromCsv(csv, cards, 16); assert.deepEqual(back.errors, []); assert.deepEqual(back.weights, { '1:1': 2.5, '2:1': 3 }); assert.deepEqual(back.bp, bp);
  const bad = fromCsv('ma_the;cap;trong_so_rieng\n9999;1;1\n1;99;1\n1;1;-5\n1;1;2', cards, 16); assert.equal(bad.errors.length, 4);
});

test('Dữ liệu thật: mùa mẫu có thật, danh tính cầu thủ gộp đúng, mọi gói mở được đều dựng được cấu hình', () => {
  for (const s of SEASON_MIX.flatMap(g => g.seasons)) assert.ok((TIERS as readonly string[]).includes(s), s);
  assert.equal(sum(SEASON_MIX.map(g => g.pct)), 100);
  assert.ok(allCards().every(c => !isCustomCard(c.id))); assert.ok(allCards().every(c => c.prices.every(p => p !== null && p > 0)), 'mọi thẻ đều có giá ở mọi cấp');
  // Cùng tên + quốc tịch → cùng danh tính; hai người khác nhau trong một mùa không được gộp.
  const by = new Map<string, string>(); for (const p of players) { const k = `${p.name}|${p.nation}`, key = playerKey(p.id); assert.equal(by.get(k) ?? key, key, k); by.set(k, key); }
  const people = new Map<string, Set<string>>(); for (const [k, key] of by) people.set(key, (people.get(key) ?? new Set()).add(k));
  const merged = [...people.values()].filter(v => v.size > 1); assert.ok(merged.length < by.size * .05, `gộp ${merged.length} nhóm: ${merged.slice(0, 8).map(v => [...v].join(' = ')).join('; ')}`);
  const ready = packs.filter(p => configurable(p) && packOdds(p).pool.length); assert.ok(ready.length > 500);
  for (const p of ready.filter((_, i) => i % 40 === 0)) for (const r of [starterRules(p), currentRules(p)]) { const out = compile(r, allCards(), MAX_LEVEL); assert.ok(out.compiled, `${p.id}: ${out.issues.map(i => i.text).join(' ')}`); }
});
test('Chép tỷ lệ gói đang chạy: từng thẻ khớp packOdds; bảng xem tỷ lệ của gói chưa cấu hình cũng khớp', () => {
  for (const p of packs.filter(x => configurable(x) && packOdds(x).pool.length).filter((x, i) => i % 60 === 0 || x.seasonLevels).slice(0, 25)) {
    const { pool } = packOdds(p), want = new Map(pool.map(r => [r.player.id, r.chance]));
    for (const c of [compile(currentRules(p), allCards(), MAX_LEVEL).compiled!, legacyCompiled(p)]) {
      const got = new Map<number, number>(); for (const r of describe(c).rows) got.set(r.item.id, (got.get(r.item.id) ?? 0) + r.base);
      assert.equal(got.size, want.size, p.id); for (const [id, v] of want) near(got.get(id)!, v, 1e-9);
    }
  }
});
test('MULT_ONE khớp hệ số 1,00', () => assert.equal(dupMultiplier(me, [], dup), MULT_ONE));

test('Mở gói: mất mạng thì gửi lại đúng mã yêu cầu cũ; máy chủ chưa có hàm mới thì dùng hàm cũ', async () => {
  const { serverOpen } = await import('../src/inventory-server');
  const { MISSING_FUNCTION, walletMessage } = await import('../src/wallet-state');
  const run = async (script: (string | null)[]) => {
    const calls: { fn: string; args: Record<string, unknown> }[] = [];
    const call = async (fn: string, args: Record<string, unknown> = {}) => { calls.push({ fn, args }); const error = script[calls.length - 1]; if (error) throw new Error(error); return { cards: [], pack: 'a' }; };
    let failed = ''; try { await serverOpen(['a'], 3, call as never, async () => {}); } catch (e) { failed = (e as Error).message; }
    return { calls, failed };
  };
  const net = walletMessage('network');
  const retry = await run([net, null]);
  assert.equal(retry.failed, ''); assert.equal(retry.calls.length, 2);
  assert.match(String(retry.calls[0].args.p_request), /^[0-9a-f-]{36}$/); assert.equal(retry.calls[0].args.p_request, retry.calls[1].args.p_request);
  // Chỉ gửi mã gói, số lượng và mã yêu cầu: không có thẻ, tỷ lệ hay kết quả nào từ trình duyệt.
  assert.deepEqual(Object.keys(retry.calls[0].args).sort(), ['p_count', 'p_packs', 'p_request']);
  const dead = await run([net, net, net, null]); assert.equal(dead.failed, net); assert.equal(dead.calls.length, 3);
  const old = await run([MISSING_FUNCTION, null]); assert.deepEqual(old.calls.map(c => c.fn), ['fco_inv_open_tx', 'fco_inv_open']);
  const refused = await run(['Bạn không có đủ gói.']); assert.equal(refused.calls.length, 1);
  assert.match(walletMessage('FCO_ODDS_UNIQUE_LEFT 7'), /tối đa 7 gói/);
});

test('Trọng số thô và EV có lịch sử: khởi động lại người chơi mới cho đúng kỳ vọng gốc khi rút độc lập', () => {
  const pack = packs.find(p => configurable(p) && p.id === 'eternal')!, rules = starterRules(pack), { compiled, raw } = compile(rules, allCards(), MAX_LEVEL);
  assert.ok(compiled); assert.equal(raw.size, compiled!.groups.reduce((n, g) => n + g.items.length, 0)); assert.ok(Math.abs(Math.max(...raw.values()) - 1) < 1e-12);
  const free: Compiled = { ...compiled!, dup: { ...compiled!.dup, mode: 'INDEPENDENT_RANDOM' } }, s = simulateSessions(free, 10, 5000, rng(5)), want = describe(free).expected * 10;
  assert.ok(Math.abs(s.mean - want) < 5 * s.se, `${s.mean} so với ${want}`);
  // Sau restart() bộ rút giảm trùng phải giống hệt bộ mới tạo.
  const a = new Sampler(compiled!, rng(9)); for (let i = 0; i < 200; i++) a.draw(); a.restart();
  const seq = (x: Sampler, seed: number) => { const r = rng(seed); (x as unknown as { rand: () => number }).rand = r; return Array.from({ length: 100 }, () => x.draw().join()); };
  assert.deepEqual(seq(a, 3), seq(new Sampler(compiled!, rng(1)), 3));
});
