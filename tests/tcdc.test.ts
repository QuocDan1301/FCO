import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import assert from 'node:assert/strict';
import { packs, players } from '../src/game';
import { isCustomCard } from '../src/custom-cards';
import { DCSS_DRAFT } from '../src/dcss-play';
import { marketQuote } from '../src/market';
import { TCDC_DAILY, TCDC_GIFTS, TCDC_LEVELS, TCDC_MILESTONES, TCDC_RING, TCDC_ROUND, TCDC_SHOP, TCDC_STAGE } from '../src/tcdc-prizes';

// Thăng cấp đỉnh cao: bảng quà hiển thị (src/tcdc-prizes.ts) phải khớp bảng máy chủ trao (fco_tcdc_data, 202612240012), vì máy chủ chỉ trả số ô / mốc.
const read = (...p: string[]) => readFileSync(join(process.cwd(), ...p), 'utf8');
const sql = read('supabase', 'migrations', '202612240012_fco_tcdc.sql');
type Reward = { pack?: string; count?: number; bp?: number; fc?: number; item?: string };
const body = sql.slice(sql.indexOf('function public.fco_tcdc_data()'));
const data = JSON.parse(body.slice(body.indexOf("'{") + 1, body.indexOf("}'::jsonb") + 1).replaceAll("''", "'"));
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
  assert.equal(rules.draft.cap, 300_000_000);
  assert.match(pick, /cap: 300_000_000, sizes: \[10, 9, 7, 5\]/);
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

test('TCDC: DELETE / UPDATE trong migration luôn có WHERE (pg_safeupdate)', () => {
  const bare = [...sql.matchAll(/\b(delete from|update) public\.[^;]*;/g)].map(m => m[0]).filter(s => !/\bwhere\b/.test(s));
  assert.deepEqual(bare, []);
});
