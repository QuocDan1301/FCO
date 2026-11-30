import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { TIERS, defaultPacks, draw, isPackAvailable, ovr, packOdds, players, seasons } from '../src/game.ts';
import { marketQuote } from '../src/market.ts';
import { seasonShort } from '../src/badges.tsx';
import { SEASON_IDS } from '../src/admin/pack-rules.ts';
import { goldTraitOf } from '../src/gold-traits.ts';
import { physicalOf } from '../src/physical.ts';
import { extraOf } from '../src/player-extra.ts';
import { cardSwapOf, customDefaultOf, portraitOf } from '../src/portraits.ts';

// Mùa DR (DERBY RIVALS, mã FC Online 881, 2026-11-30): scripts/import-dr.py, dữ liệu fifaaddict.com (fo4db?class=dr + trang chi tiết).
const roster = players.filter(p => p.tier === 'dr');
const rows = readFileSync('scripts/data/dr.csv', 'utf8').trim().split('\n').slice(1).map(l => l.split('|'));
const base = defaultPacks.find(p => p.id === 'dr')!;

test('Mùa DR: đứng sau TKL trong TIERS, có tên mùa, gói ALL, ảnh hầm / logo / huy hiệu mùa / khung trống', () => {
  assert.equal(TIERS.indexOf('dr'), TIERS.indexOf('tkl') + 1);
  assert.ok((SEASON_IDS as readonly string[]).includes('dr'));
  assert.equal(seasons.dr, 'DR');
  assert.equal(seasonShort('dr'), 'DR');
  assert.deepEqual(base.weights, TIERS.map(t => t === 'dr' ? 100 : 0));
  for (const p of defaultPacks) assert.equal(p.weights.length, TIERS.length, p.id);
  for (const path of [base.tunnel, '/assets/dr-team.webp', '/assets/seasons/dr.webp', '/assets/portraits/blank/dr.webp']) assert.ok(path && existsSync(`public${path.replace(/^\/FCO/, '')}`), path);
  assert.ok(existsSync('scripts/data/dr-frame.png') && existsSync('scripts/data/dr-badge.png'));
  assert.equal(base.range, `${Math.min(...roster.map(p => p.ovr))}–${Math.max(...roster.map(p => p.ovr))}`);
});

test('35 thẻ DR khớp scripts/data/dr.csv (spid mùa 881), id 4465–4499, có ảnh thẻ, giá tăng theo cấp, migration fco_player_tiers', () => {
  assert.equal(roster.length, 35);
  assert.equal(rows.length, 35);
  assert.deepEqual(roster.map(p => p.id), Array.from({ length: 35 }, (_, i) => 4465 + i));
  roster.forEach((p, i) => {
    const [spid, name, o, pos, wage, flag, club, nation] = rows[i];
    assert.equal(Math.floor(Number(spid) / 1e6), 881, name);
    assert.deepEqual([p.name, p.ovr, p.pos, p.wage, p.flag, p.club, p.nation], [name, Number(o), pos, Number(wage), flag, club, nation]);
    assert.ok(p.cardFace && existsSync(`public${p.cardFace.replace(/^\/FCO/, '')}`), name);
    assert.ok(p.teamLogo?.endsWith('/assets/dr-team.webp'), name);
    const prices = Array.from({ length: 13 }, (_, j) => marketQuote({ playerId: p.id, level: j + 1 }).price);
    assert.ok(prices.every((v, j) => v > 0 && (j === 0 || v > prices[j - 1])), name);
    assert.equal(ovr({ playerId: p.id, level: 1 }), p.ovr, name);
  });
  const sql = readFileSync('supabase/migrations/202611300002_fco_season_dr.sql', 'utf8');
  for (const p of roster) assert.match(sql, new RegExp(`\\(${p.id},'dr'\\)`), p.name);
});

test('Thẻ DR: CSA vàng đúng fifaaddict, có chân dung / thể hình / ngày sinh, đổi miniface lên thẻ bằng khung trống', () => {
  let gold = 0;
  roster.forEach((p, i) => {
    const want = rows[i][8];
    assert.equal(goldTraitOf(p.id)?.id ?? '', want, p.name);
    if (want) { gold++; assert.equal(want === '57' || want === '60' || want === '68', p.pos === 'GK', p.name); }
    assert.ok(physicalOf(p.id), `${p.name} có thể hình`);
    assert.equal(physicalOf(p.id)!.height, Number(rows[i][9]), p.name);
    assert.ok(extraOf(p.id)?.birth, `${p.name} có ngày sinh`);
    assert.equal(customDefaultOf(p.id), undefined, `${p.name} không tự nhận miniface người dùng gửi`);
    assert.ok(portraitOf(p.id), `${p.name} có chân dung`);
  });
  assert.equal(gold, 33);
  const cruyff = roster[0];
  assert.ok(portraitOf(cruyff.id)!.endsWith('/assets/portraits/881190045.webp'));
  assert.ok(cardSwapOf(cruyff) === null || cardSwapOf(cruyff)!.blank, 'đổi miniface dùng khung trống DR');
  assert.equal(extraOf(roster.find(p => p.name === 'T. Walcott')!.id)!.birth, '1989.3.16');
});

test('Gói DR (ALL) mở được, ra đúng cầu thủ DR', () => {
  assert.ok(isPackAvailable(base));
  assert.equal(packOdds(base).pool.length, roster.length);
  for (const r of [.01, .5, .99]) assert.equal(players.find(p => p.id === draw(base, () => r).playerId)!.tier, 'dr');
});