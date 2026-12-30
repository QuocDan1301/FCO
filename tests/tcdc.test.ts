import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import assert from 'node:assert/strict';
import { packs, players } from '../src/game';
import { isCustomCard } from '../src/custom-cards';
import { DCSS_DRAFT } from '../src/dcss-play';
import { marketQuote } from '../src/market';
import { TCDC_DAILY, TCDC_GIFTS, TCDC_LEVELS, TCDC_MILESTONES, TCDC_RING, TCDC_ROUND, TCDC_SHOP, TCDC_STAGE } from '../src/tcdc-prizes';
import { tcdcMsDone } from '../src/tcdc-ms';

// Thăng cấp đỉnh cao: bảng quà hiển thị (src/tcdc-prizes.ts) phải khớp bảng máy chủ trao (fco_tcdc_data, 202612240012), vì máy chủ chỉ trả số ô / mốc.
const read = (...p: string[]) => readFileSync(join(process.cwd(), ...p), 'utf8');
const sql = read('supabase', 'migrations', '202612240012_fco_tcdc.sql');
type Reward = { pack?: string; count?: number; bp?: number; fc?: number; item?: string };
// Bảng quà đang chạy: 202612240017 thay nguyên hàm fco_tcdc_data (BP 8 ô quanh bàn + quà mốc gấp đôi).
const ringSql = read('supabase', 'migrations', '202612240017_fco_tcdc_ms_bp_x2.sql');
const cutData = (s: string) => { const body = s.slice(s.indexOf('function public.fco_tcdc_data()')); return JSON.parse(body.slice(body.indexOf("'{") + 1, body.indexOf("}'::jsonb") + 1).replaceAll("''", "'")); };
const data = cutData(ringSql);
const rules = JSON.parse(sql.match(/fco_tcdc_rules\(\)[\s\S]*?'(\{[\s\S]*?\})'::jsonb/)![1]);

test('TCDC: bảng hiển thị khớp bảng máy chủ (số cấp, ô, điểm, mốc, Shop)', () => {
  assert.equal(TCDC_ROUND, data.round);
  assert.deepEqual([...TCDC_LEVELS], data.levels);
  assert.deepEqual(TCDC_RING.map(r => r.map(g => g.points)), data.ring.map((r: { points: number }[]) => r.map(g => g.points)));
  assert.deepEqual(TCDC_MILESTONES.map(m => [m.points, m.options.length]), data.milestones.map((m: { points: number; options: unknown[] }) => [m.points, m.options.length]));
  assert.deepEqual(TCDC_SHOP.map(s => s.rounds), data.shop.map((s: { rounds: number }) => s.rounds));
  assert.equal(TCDC_GIFTS.length, data.gifts.length);
  assert.equal(TCDC_DAILY.length, 8);
  assert.deepEqual(TCDC_STAGE.map(s => s.level), [2, 3, 4, 5, 6, 7, 8]);
});

test('TCDC: ô FC / BP trao đúng số ghi trên tên quà', () => {
  TCDC_RING.forEach((ring, lv) => ring.forEach((g, i) => {
    const r: Reward = data.ring[lv][i].reward;
    if (r.fc) assert.match(g.name.replaceAll('.', ''), new RegExp(`${r.fc}\\s*FC`), `cấp ${lv + 1} ô ${i}`);
    if (r.bp) assert.equal(g.name.replace(/\D/g, ''), String(r.bp), `cấp ${lv + 1} ô ${i}`);
  }));
});

test('TCDC: BP 8 ô quanh bàn và quà mốc gấp đôi bản đầu, mọi quà khác giữ nguyên (người dùng 2026-12-24)', () => {
  const old = cutData(sql); let n = 0;
  for (const lv of old.ring) for (const g of lv) if (g.reward.bp) { g.reward.bp *= 2; n++; }
  assert.equal(n, 25);
  for (const m of old.milestones) for (const o of m.options) for (const r of o) if (r.bp) { r.bp *= 2; n++; }
  assert.equal(n, 25 + 61);
  TCDC_MILESTONES.forEach((m, i) => m.options.forEach((o, k) => {
    const bp = data.milestones[i].options[k].find((r: Reward) => r.bp)?.bp;
    assert.equal(o.name.match(/([\d,]+) BP/)?.[1].replaceAll(',', ''), bp && String(bp), `mốc ${m.points}: tên quà khác số BP máy chủ trao`);
    if (bp) assert.match(o.img, /-v4$/, 'ảnh in số BP mới');
  }));
  assert.deepEqual(data, old);
});

test('TCDC: mọi gói máy chủ trao đều có trong game, không lộ ra Shop thường; ảnh quà đủ', () => {
  const ids = new Set([...sql.matchAll(/"pack":"([^"]+)"/g)].map(m => m[1]));
  assert.ok(ids.size > 100);
  assert.deepEqual([...ids].filter(id => !packs.some(p => p.id === id)), []);
  assert.deepEqual([...ids].filter(id => id.startsWith('td') && !packs.find(p => p.id === id)!.eventOnly), []);

  const imgs = [...TCDC_RING.flat(), ...TCDC_DAILY, ...TCDC_STAGE, ...TCDC_SHOP, ...TCDC_GIFTS, ...TCDC_MILESTONES.flatMap(m => m.options)].map(g => g.img);
  assert.deepEqual([...new Set(imgs)].filter(f => !existsSync(join(process.cwd(), 'public', 'assets', 'tcdc', 'qua', `${f}.webp`))), []);
});

test('TCDC: giá, vòng quay, tuyển chọn ở game khớp luật máy chủ', () => {
  const guide = read('src', 'TcdcGuide.tsx'), pick = read('src', 'TcdcPick.tsx'), dialogs = read('src', 'TcdcDialogs.tsx');
  const cost = guide.match(/TCDC_COST = \{([^}]*)\}/)![1];
  for (const [k, v] of Object.entries(rules.prices)) assert.match(cost, new RegExp(`${k}: ${v}\\b`));
  assert.match(dialogs, new RegExp(`every: ${rules.wheel.every}, goals: ${rules.wheel.goals}, bonus: ${rules.wheel.bonus}`));
  // Trần 300M hạ cùng giá cầu thủ (32 → 100 lần) thành 96M: 202612240015_fco_bp_div100.sql vá fco_tcdc_rules đang chạy.
  rules.draft.cap = Math.round(rules.draft.cap * 32 / 100);
  assert.equal(rules.draft.cap, 96_000_000);
  assert.match(pick, /cap: 96_000_000, sizes: \[10, 9, 7, 5\]/);
  assert.deepEqual(rules.draft.sizes, [10, 9, 7, 5]);
  assert.equal(rules.slotWeights.length, 8); assert.equal(rules.fcWeights.length, 8);
});

test('TCDC: mọi cầu thủ chọn được ở Tuyển chọn đều có trên máy chủ cùng cấp thẻ', () => {
  const pool = new Map<number, number>(), ins = sql.slice(sql.indexOf('insert into public.fco_tcdc_draft_pool'));
  for (const [, a, b, l] of ins.slice(0, ins.indexOf('on conflict')).matchAll(/\((\d+), (\d+), (\d+)\)/g)) for (let i = +a; i <= +b; i++) pool.set(i, +l);
  const levels: Record<string, number> = { ...DCSS_DRAFT.levels, el: 1 };
  const price = (p: { id: number; tier: string }) => marketQuote({ playerId: p.id, level: levels[p.tier] }).price ?? 0;
  const cands = players.filter(p => !isCustomCard(p.id) && levels[p.tier] !== undefined && price(p) > 0 && (price(p) <= rules.draft.cap || p.id === 4106));
  assert.ok(cands.length > 1500, `${cands.length} cầu thủ`);
  assert.deepEqual(cands.filter(p => pool.get(p.id) !== levels[p.tier]).map(p => `${p.id} ${p.name} (${p.tier})`), []);
});

test('TCDC: 1 vòng 1.300 điểm tốn khoảng 14.000 – 15.000 FC ở giá gói 100 lượt (người dùng 2026-12-24)', () => {
  const fix = read('supabase', 'migrations', '202612240018_fco_tcdc_points.sql');
  const slot: number[] = JSON.parse(fix.match(/'"slotWeights": (\[[^\]]*\])'/)![1]);
  assert.equal(slot.length, 8); assert.equal(slot[1], 0); assert.equal(slot.reduce((a, b) => a + b), 10_000);
  const pts = [20, 15, 10, 5, 3, 2, 1, 1], perPlay = rules.prices['100'] / 100;
  for (const fcW of rules.fcWeights.slice(1)) {  // cấp 2 – 8; cấp 1 chỉ dài 20 điểm
    const w = slot.map((v, i) => i === 1 ? fcW : v), avg = w.reduce((a, v, i) => a + v * pts[i], 0) / w.reduce((a, b) => a + b);
    const cost = data.round / avg * perPlay;
    assert.ok(cost > 14_000 && cost < 15_000, `${Math.round(cost)} FC`);
  }
});

test('TCDC: một lần bấm quay chỉ trúng tối đa một giải Jackpot (người dùng 2026-12-24)', () => {
  const roll = read('supabase', 'migrations', '202612240019_fco_tcdc_one_jackpot.sql');
  assert.match(roll, /specialPoints'\)::integer; sp := false; mini := false;/);
  assert.match(roll, /miniPoints'\)::integer; mini := false; sp := false;/);
  // Bản mới nhất: chốt số tiền lúc trúng, không để 0 FC trong hai bộ của Thẻ cơ hội.
  const fixed = read('supabase', 'migrations', '202612250001_fco_tcdc_chance_jackpot.sql');
  assert.match(fixed, /sp := false; mini := false; amount := pot;/); assert.match(fixed, /mini := false; sp := false; amount := pot \/ 10;/);
  assert.doesNotMatch(fixed.slice(0, fixed.indexOf('fco_tcdc_settle(')), /'fc', 0\)/);
});

test('TCDC: hiệu ứng chỉ chạy khi BẬT HIỆU ỨNG; tắt thì không khối nào bị ẩn (người dùng 2026-12-24)', () => {
  const css = read('src', 'tcdc-fx.css'), page = read('src', 'TcdcPage.tsx');
  for (const line of css.split(/\r?\n/).filter(l => l.includes('[data-rise]') && l.includes('{'))) assert.match(line, /^\.tcdc-live /, line);
  // Gói quà đứng im (người dùng 2026-12-24: "Các gói đứng im mà"); hộp quà trên logo (tcdc-logo-gift) thì được nảy.
  assert.doesNotMatch(css, /(tcdc-slot>:is|tcdc-slot>img|tcdc-ms-gift|tcdc-group-gift|tcdc-shop-gift|tcdc-daily-gift|tcdc-win-img)[^{]*\{[^}]*animation:/);
  assert.match(page, /live = fx && !tcdcCalm\(\)/);
  assert.match(page, /const JP_HOT = 10_000;/); assert.equal(rules.jackpot.min, 10_000);
  for (const f of ['title', 'title-base', 'title-gift']) assert.ok(existsSync(join(process.cwd(), 'public', 'assets', 'tcdc', 'ui', `${f}.webp`)), f);
});

test('TCDC: DELETE / UPDATE trong migration luôn có WHERE (pg_safeupdate)', () => {
  const bare = [...sql.matchAll(/\b(delete from|update) public\.[^;]*;/g)].map(m => m[0]).filter(s => !/\bwhere\b/.test(s));
  assert.deepEqual(bare, []);
});

test('TCDC: mốc 1–75 đã nhận ở vòng này thì hiện huy hiệu Đã nhận, sang vòng mới thì mất tới khi nhận lại (người dùng 2026-12-24)', () => {
  const at = (points: number, ms: Record<string, number>) => [1, 10, 25, 50, 75].filter(p => tcdcMsDone({ points, ms }, p));
  assert.deepEqual(at(0, {}), []);
  assert.deepEqual(at(30, { 1: 1, 10: 1, 25: 1 }), [1, 10, 25]);
  assert.deepEqual(at(1299, { 1: 1, 10: 1, 25: 1, 50: 1, 75: 1 }), [1, 10, 25, 50, 75]);
  assert.deepEqual(at(1305, { 1: 1, 10: 1, 25: 1, 50: 1, 75: 1 }), [1]);
  assert.deepEqual(at(1330, { 1: 1, 10: 2, 25: 2, 50: 1, 75: 1 }), [1, 10, 25]);
  assert.match(readFileSync('src/TcdcAccum.tsx', 'utf8'), /done = tcdcMsDone\(st, m\.points\)/);
});

test('TCDC: gói mốc 1–1.200, gói 8 ô quanh bàn và gói Shop đúng +2 mức so với danh sách gốc, tối đa +13; quà lên cấp, hộp quà giữ nguyên (người dùng 2026-12-24, Shop 2026-12-25)', () => {
  const lv = (id: string) => packs.find(p => p.id === id)!.levels!, shown = (name: string) => { const m = name.match(/\(\+?(\d+)(?:~(\d+))?\)/)!; return [Number(m[1]), Number(m[2] ?? m[1])]; };
  assert.deepEqual(['tdm-1', 'tdm-10', 'tdm-25', 'tdm-75', 'tdm-200-1', 'tdm-300-3', 'tdm-650-1', 'tdm-1200-2'].map(lv), [[8, 10], [7, 8], [11, 11], [13, 13], [13, 13], [12, 13], [13, 13], [10, 10]]);
  assert.deepEqual(['td-1-1', 'td-1-3', 'td-1-5', 'td-6-1', 'td-7-5'].map(lv), [[3, 3], [9, 10], [11, 11], [12, 12], [11, 12]]);
  assert.deepEqual(['tdm-lv2', 'td-gift-2'].map(lv), [[6, 6], [9, 9]]);
  assert.deepEqual([1, 2, 3, 4, 5, 6, 8, 9, 10, 11, 12, 13, 14, 15, 16].map(n => lv(`tdm-s${n}`)[0]), [13, 10, 12, 13, 3, 12, 12, 13, 13, 13, 12, 11, 11, 11, 10]);
  TCDC_SHOP.forEach((g, i) => { const r = (data.shop[i].rewards as Reward[]).find(x => x.pack?.startsWith('tdm-')); if (r) { assert.deepEqual([shown(g.name), lv(r.pack!)[0]], [lv(r.pack!), lv(r.pack!)[1]], r.pack); assert.match(g.img, /-v3$/); } });
  const slot = (g: { name: string; img: string }, r: Reward) => { if (r.pack) { assert.deepEqual(shown(g.name), lv(r.pack), r.pack); assert.match(g.img, r.pack.startsWith('td-gift') ? /^\d+$/ : /-v3$/); } };
  TCDC_RING.forEach((ring, a) => ring.forEach((g, b) => slot(g, data.ring[a][b].reward)));
  TCDC_GIFTS.forEach((g, i) => slot(g, data.gifts[i]));
  TCDC_MILESTONES.forEach((m, i) => m.options.forEach((o, k) => {
    const pack = (data.milestones[i].options[k] as Reward[]).find(r => r.pack?.startsWith('tdm-'))!.pack!;
    assert.deepEqual(shown(o.name), lv(pack), `${pack}: tên quà khác cấp trong gói`);
    assert.match(o.img, /-v[34]$/, 'ảnh in huy hiệu cấp mới');
  }));
});

test('TCDC: Đua top 2 đợt trong khung sự kiện, quà Top 1–10 đúng bảng duatop.xlsx (người dùng 2026-12-24), Top 11–15 (2026-12-30)', () => {
  const race = read('supabase', 'migrations', '202612240027_fco_tcdc_race.sql'), gifts = read('supabase', 'migrations', '202612240028_fco_tcdc_race_rewards.sql');
  assert.match(race, /\(1, '2026-12-24 00:00\+07', '2026-12-28 23:00\+07'\),\s*\(2, '2026-12-29 00:00\+07', '2027-01-02 23:00\+07'\)/);
  assert.doesNotMatch(race + gifts, /fco_tcss_(players|race)[^_.]/);
  const top15 = read('supabase', 'migrations', '202612300017_fco_tcdc_race_top15.sql');
  const rows = [...(gifts + top15).matchAll(/^ {2}\((\d+), '(\[.*?\])', ''\)/gm)].map(m => ({ rank: Number(m[1]), rewards: JSON.parse(m[2]) as Reward[] }));
  assert.deepEqual(rows.map(r => r.rank), Array.from({ length: 15 }, (_, i) => i + 1));
  rows.forEach(({ rank, rewards }) => {
    const [bl, my, pxr, bp] = rewards.map(r => r.pack ? packs.find(p => p.id === r.pack)! : r) as [typeof packs[0], typeof packs[0], typeof packs[0], Reward];
    assert.ok(bl && my && pxr, `Top ${rank}: gói có trong packs.json`);
    assert.equal(bl.minOvr ?? null, rank < 8 ? 139 - rank : null); assert.deepEqual(bl.seasons, ['bluelock']);
    assert.deepEqual([my.topPrice, my.choose, my.seasons], [rank + 2, true, ['my']]); assert.deepEqual([pxr.topPrice, pxr.choose, pxr.seasons], [rank + 2, true, ['pxr']]);
    assert.equal(bp.bp, rank < 11 ? (11 - rank) * 50e9 : [40, 30, 20, 10, 5][rank - 11] * 1e9);
    for (const p of [bl, my, pxr]) { assert.deepEqual(p.levels, [1, 1]); assert.ok(p.eventOnly); assert.ok(existsSync(join(process.cwd(), 'public', p.back!)), p.id); }
  });
  // Mảng nền chèn và phần dời xuống phải bằng nhau (1 px thiết kế = 1,007874 px nền), không thì nền và mục Tuyển chọn lệch nhau.
  const page = read('src', 'TcdcPage.tsx'), ui = read('src', 'TcdcRace.tsx');
  assert.ok(Math.abs(Number(page.match(/RACE_BG = (\d+)/)![1]) / 1.007874 - Number(ui.match(/TCDC_RACE_GAP = (\d+)/)![1])) < 1);
  for (const f of ['ui/race-frame.webp', 'bg-4.webp']) assert.ok(existsSync(join(process.cwd(), 'public', 'assets', 'tcdc', f)), f);
});
