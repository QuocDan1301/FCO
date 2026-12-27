import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { TIERS, defaultPacks, packs, draw, getPlayer, isPackAvailable, openPacks, ovr, packOdds, players, seasons, validateSave } from '../src/game.ts';
import { initialSave } from './stocked-save.ts';
import { seasonShort } from '../src/badges.tsx';
import { SEASON_IDS } from '../src/admin/pack-rules.ts';
import { getTeamLogo } from '../src/teamLogos.ts';
import { marketQuote } from '../src/market.ts';
import { flagImageUrl } from '../src/flags.tsx';
import { rngFor } from './pack-rng.ts';

const roster = players.filter(p => p.tier === 'tsubasa');
const source = readFileSync('scripts/data/tsubasa.csv', 'utf8').trim().split(/\r?\n/).slice(1).map(line => line.split('|'));
const base = defaultPacks.find(p => p.id === 'tsubasa')!;

test('Mùa TSUBASA có đủ ảnh gói, hầm, huy hiệu mùa và nhãn', () => {
  assert.ok(TIERS.includes('tsubasa'));
  assert.ok((SEASON_IDS as readonly string[]).includes('tsubasa'));
  assert.equal(seasons.tsubasa, 'TSUBASA');
  assert.equal(seasonShort('tsubasa'), 'TSUBASA');
  assert.deepEqual(base.weights, TIERS.map(t => t === 'tsubasa' ? 100 : 0));
  assert.equal(base.range, '124–130');
  for (const path of [base.back, base.tunnel, '/assets/tsubasa-team.webp', '/assets/seasons/tsubasa.webp']) assert.ok(path && existsSync(`public${path}`), path);
});

test('18 thẻ TSUBASA khớp danh sách (thứ tự ảnh, OVR, vị trí, lương, cờ), có ảnh riêng, logo mùa và giá tăng theo cấp', () => {
  assert.equal(roster.length, 18);
  assert.equal(new Set(players.map(p => p.id)).size, players.length);
  assert.equal(new Set(roster.map(p => p.cardFace)).size, 18);
  assert.deepEqual([roster[0].id, roster.at(-1)!.id], [4177, 4194]);
  for (const [i, p] of roster.entries()) {
    const [name, rating, pos, wage, flag, club] = source[i];
    assert.deepEqual([p.name, p.ovr, p.pos, p.wage, p.flag, p.club], [name, Number(rating), pos, Number(wage), flag, club]);
    assert.ok(p.cardFace && existsSync(`public${p.cardFace}`), name);
    assert.ok(existsSync(`public${getTeamLogo(p)}`), `logo ${name}`);
    if (club === 'Tự do') assert.equal(getTeamLogo(p), p.teamLogo, `logo Captain Tsubasa ${name}`);
    assert.notEqual(flagImageUrl(p.flag), flagImageUrl('unknown'), name);
    assert.equal(ovr({ playerId: p.id, level: 13 }), p.ovr + 27, name);
    const prices = Array.from({ length: 13 }, (_, j) => marketQuote({ playerId: p.id, level: j + 1 }).price);
    assert.ok(prices.every(v => v !== null && v > 0), name);
    prices.slice(2).forEach((v, j) => assert.ok(v! > prices[j]!, name));
  }
  assert.equal(roster[0].name, 'Pelé');
  assert.equal(roster.at(-1)!.name, 'F. Ljungberg');
  // Ảnh gốc ghi tên + vị trí tiếng Trung: tên dịch theo cách viết sẵn có trong game.
  assert.deepEqual(roster.map(p => p.pos), ['ST', 'LW', 'GK', 'CF', 'CAM', 'LW', 'LB', 'CM', 'ST', 'CM', 'CB', 'ST', 'CB', 'RB', 'CAM', 'CDM', 'RW', 'RM']);
  for (const p of roster) assert.ok(players.some(q => q.tier !== 'tsubasa' && q.name === p.name), `tên ${p.name} trùng cách viết mùa khác`);
});

test('Gói quà Top 2 Đua top (vqt-2) ra cầu thủ TSUBASA', () => {
  const pack = packs.find(p => p.id === 'vqt-2')!;
  assert.ok(pack.eventOnly);
  assert.equal(packOdds(pack).pool.length, 18);
});

test('Gói TSUBASA ra đủ 18 cầu thủ, mở và lưu được', () => {
  assert.ok(isPackAvailable(base));
  assert.equal(packOdds(base).pool.length, 18);
  for (const p of roster) assert.equal(draw(base, rngFor(base, p.id)).playerId, p.id, p.name);
  const opened = openPacks(initialSave(), base, 15, Math.random);
  assert.equal(opened.cards.length, 15);
  assert.ok(opened.cards.every(c => getPlayer(c).tier === 'tsubasa'));
  assert.ok(validateSave(JSON.parse(JSON.stringify(opened.state))));
});

test('EL và TSUBASA mở giao dịch giữa người chơi nhưng hệ thống không bán (cả +1), khoảng id máy chủ khớp đúng 2 mùa', async () => {
  const { buyPlayer, sellCards, isTradeLocked, hasSystemSale, sellRange } = await import('../src/market.ts');
  const sql = readFileSync('supabase/migrations/202611170010_fco_market_unlock_el_tsubasa.sql', 'utf8');
  assert.match(sql, /delete from public\.fco_trade_locks where label in \('EL', 'TSUBASA'\)/);
  assert.match(sql, /fco_trade_locked\(p_player\) or public\.fco_mkt_no_system\(p_player\) then return null/);
  assert.match(sql, /fco_mkt_no_system\(p_player\) then raise exception 'FCO_NO_SYSTEM_SALE'/);
  const ranges = [...sql.matchAll(/\('(\w+)', (\d+), (\d+)\)/g)].map(m => [m[1], +m[2], +m[3]] as const);
  assert.deepEqual(ranges.map(r => r[0]), ['EL', 'TSUBASA']);
  // 2026-11-25: NARUTO cũng không có hệ thống bán (202611250003, nâng last_id ở 202611250005).
  ranges.push(...[...readFileSync('supabase/migrations/202611250005_fco_naruto_real_madrid.sql', 'utf8').matchAll(/\('(\w+)', (\d+), (\d+)\)/g)].map(m => [m[1], +m[2], +m[3]] as const));
  // 2026-11-26: TKL cũng không có hệ thống bán (202611260002).
  ranges.push(...[...readFileSync('supabase/migrations/202611260002_fco_tkl_no_system_sale.sql', 'utf8').matchAll(/\('(\w+)', (\d+), (\d+)\)/g)].map(m => [m[1], +m[2], +m[3]] as const));
  // 2026-11-30: thẻ EL bổ sung J. Mascherano (id 4461) có khoảng riêng 'EL2' (202611300001).
  ranges.push(...[...readFileSync('supabase/migrations/202611300001_fco_add_missing_cards.sql', 'utf8').matchAll(/\('(\w+)', (\d+), (\d+)\)/g)].map(m => [m[1], +m[2], +m[3]] as const));
  // 2026-12-04: ML (G. Bale) cũng không có hệ thống bán (202612040015).
  ranges.push(...[...readFileSync('supabase/migrations/202612040015_fco_ml_no_system_sale.sql', 'utf8').matchAll(/\('(\w+)', (\d+), (\d+)\)/g)].map(m => [m[1], +m[2], +m[3]] as const));
  // 2026-12-06: MY (MYTHIC, 50 thẻ) cũng không có hệ thống bán, như EL (202612060001).
  ranges.push(...[...readFileSync('supabase/migrations/202612060001_fco_season_my.sql', 'utf8').matchAll(/\('(\w+)', (\d+), (\d+)\)/g)].map(m => [m[1], +m[2], +m[3]] as const));
  // MY đợt 2 (100 thẻ): 202612060002 nới khoảng 'MY' thành 4685–4784 (cùng nhãn, ghi đè khoảng cũ).
  ranges.push(...[...readFileSync('supabase/migrations/202612060002_fco_season_my_2.sql', 'utf8').matchAll(/\('(\w+)', (\d+), (\d+)\)/g)].map(m => [m[1], +m[2], +m[3]] as const));
  // 2026-12-09: DB (DRAGON BALL, 49 thẻ) cũng không có hệ thống bán, như MY (202612090001).
  ranges.push(...[...readFileSync('supabase/migrations/202612090001_fco_season_db.sql', 'utf8').matchAll(/\('(\w+)', (\d+), (\d+)\)/g)].map(m => [m[1], +m[2], +m[3]] as const));
  // 2026-12-15: PXR (PHOENIX RISING, 31 thẻ 4855–4885) cũng không có hệ thống bán (202612150004).
  ranges.push(...[...readFileSync('supabase/migrations/202612150004_fco_season_pxr.sql', 'utf8').matchAll(/\('(\w+)', (\d+), (\d+)\)/g)].map(m => [m[1], +m[2], +m[3]] as const));
  // 2026-12-23: BLUE LOCK (102 thẻ 5553–5654) cũng không có hệ thống bán (202612230011).
  ranges.push(...[...readFileSync('supabase/migrations/202612230011_fco_season_bluelock.sql', 'utf8').matchAll(/\('(\w+)', (\d+), (\d+)\)/g)].map(m => [m[1], +m[2], +m[3]] as const));
  // 2026-12-09: riêng 2 thẻ ICON TM L. Messi / Cristiano Ronaldo (id 4834–4835) có khoảng riêng 'ITM2' (202612090004), thẻ ITM khác vẫn bán.
  ranges.push(...[...readFileSync('supabase/migrations/202612090004_fco_itm_messi_ronaldo_no_system_sale.sql', 'utf8').matchAll(/\('(\w+)', (\d+), (\d+)\)/g)].map(m => [m[1], +m[2], +m[3]] as const));
  // 2026-12-12: mở lại hệ thống bán NARUTO — 202612120003_fco_naruto_system_sale.sql xoá dòng 'NARUTO'.
  assert.match(readFileSync('supabase/migrations/202612120003_fco_naruto_system_sale.sql', 'utf8'), /delete from public\.fco_mkt_no_system where label = 'NARUTO';/);
  for (let i = ranges.length - 1; i >= 0; i--) if (ranges[i][0] === 'NARUTO') ranges.splice(i, 1);
  // 2026-12-26: NARUTO chỉ bán thẻ OVR +1 ≤ 133 (202612260007).
  ranges.push(...[...readFileSync('supabase/migrations/202612260007_fco_naruto_system_sale_133.sql', 'utf8').matchAll(/\('(\w+)', (\d+), (\d+)\)/g)].map(m => [m[1], +m[2], +m[3]] as const));
  // Thẻ riêng sự kiện Tạo thẻ (Nani 4836) khóa giao dịch hẳn (fco_trade_locks 'MYCARD-4836'), test ở custom-cards.test.ts.
  const { isCustomCard } = await import('../src/custom-cards.ts');
  for (const p of players.filter(q => !isCustomCard(q.id))) {
    const inRange = ranges.some(([, a, b]) => p.id >= a && p.id <= b);
    assert.equal(inRange, p.id === 4834 || p.id === 4835 || p.tier === 'el' || p.tier === 'tsubasa' || (p.tier === 'naruto' && p.ovr > 133) || p.tier === 'tkl' || p.tier === 'ml' || p.tier === 'my' || p.tier === 'db' || p.tier === 'pxr' || p.tier === 'bluelock', `${p.name} (${p.tier}, id ${p.id})`);
    assert.equal(isTradeLocked({ playerId: p.id }), false, p.name);
    assert.equal(hasSystemSale({ playerId: p.id }), !inRange, p.name);
  }
  const rich = { ...initialSave(), balance: 9e15 };
  const el = players.find(p => p.tier === 'el')!, ts = roster[0], other = players.find(p => p.tier === 'gru')!;
  assert.throws(() => buyPlayer(rich, el.id, 1), /Hệ thống không bán/);
  assert.throws(() => buyPlayer(rich, ts.id, 1), /Hệ thống không bán/);
  assert.ok(buyPlayer(rich, other.id, 1).card);
  // Bán được (giữa người chơi / hệ thống nhận sau 3 phút trên máy chủ), giá vẫn còn.
  const withCard = { ...rich, cards: [{ uid: 'ts1', playerId: ts.id, level: 1, received: 1 }, ...rich.cards] };
  assert.ok(sellCards(withCard, [{ uid: 'ts1', price: sellRange({ playerId: ts.id, level: 1 })!.price }]));
  assert.ok(sellRange({ playerId: ts.id, level: 1 })!.price > 0);
});
