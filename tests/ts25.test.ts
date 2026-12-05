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
import { portraitOf } from '../src/portraits.ts';
import { getTeamLogo } from '../src/teamLogos.ts';

// Mùa 25TS (25 TEAM OF THE SEASON, mã FC Online 844, 2026-11-30): scripts/import-ts25.py, dữ liệu fifaaddict.com (fo4db?class=25ts theo từng vị trí + trang chi tiết).
const roster = players.filter(p => p.tier === 'ts25');
const rows = readFileSync('scripts/data/ts25.csv', 'utf8').trim().split('\n').slice(1).map(l => l.split('|'));
const base = defaultPacks.find(p => p.id === 'ts25')!;

test('Mùa 25TS: đứng sau DR trong TIERS, có tên mùa, gói ALL, ảnh gói / hầm / nhãn / huy hiệu mùa / khung trống', () => {
  assert.equal(TIERS.indexOf('ts25'), TIERS.indexOf('dr') + 1);
  assert.ok((SEASON_IDS as readonly string[]).includes('ts25'));
  assert.equal(seasons.ts25, '25TS');
  assert.equal(seasonShort('ts25'), '25TS');
  assert.deepEqual(base.weights, TIERS.map(t => t === 'ts25' ? 100 : 0));
  for (const p of defaultPacks) assert.equal(p.weights.length, TIERS.length, p.id);
  for (const path of [base.back, base.tunnel, '/assets/ts25-label.webp', '/assets/ts25-team.webp', '/assets/seasons/ts25.webp', '/assets/portraits/blank/ts25-v2.webp']) {
    assert.ok(path && existsSync(`public${path.replace(/^\/FCO/, '')}`), path);
  }
  assert.ok(existsSync('scripts/data/ts25-frame.png') && existsSync('scripts/data/ts25-badge.png'));
  assert.equal(base.range, `${Math.min(...roster.map(p => p.ovr))}–${Math.max(...roster.map(p => p.ovr))}`);
});

test('161 thẻ 25TS khớp scripts/data/ts25.csv (spid mùa 844), id 4500–4660, có ảnh thẻ + logo CLB, giá tăng theo cấp, migration fco_player_tiers', () => {
  assert.equal(roster.length, 161);
  assert.equal(rows.length, 161);
  assert.deepEqual(roster.map(p => p.id), Array.from({ length: 161 }, (_, i) => 4500 + i));
  assert.equal(new Set(rows.map(r => r[0])).size, 161, 'không trùng spid');
  roster.forEach((p, i) => {
    const [spid, name, o, pos, wage, flag, club, nation] = rows[i];
    assert.equal(Math.floor(Number(spid) / 1e6), 844, name);
    assert.deepEqual([p.name, p.ovr, p.pos, p.wage, p.flag, p.club, p.nation], [name, Number(o), pos, Number(wage), flag, club, nation]);
    assert.ok(p.cardFace && existsSync(`public${p.cardFace.replace(/^\/FCO/, '')}`), name);
    assert.ok(p.teamLogo && existsSync(`public${p.teamLogo.replace(/^\/FCO/, '')}`), name);
    assert.equal(getTeamLogo(p), p.teamLogo, `${name}: góc thẻ dùng logo CLB ghi trên thẻ`);
    const prices = Array.from({ length: 13 }, (_, j) => marketQuote({ playerId: p.id, level: j + 1 }).price);
    assert.ok(prices.every((v, j) => v > 0 && (j === 0 || v > prices[j - 1])), name);
    assert.equal(ovr({ playerId: p.id, level: 1 }), p.ovr, name);
  });
  const sql = readFileSync('supabase/migrations/202611300004_fco_season_ts25.sql', 'utf8');
  for (const p of roster) assert.match(sql, new RegExp(`\\(${p.id},'ts25'\\)`), p.name);
});

test('Thẻ 25TS: CSA vàng đúng fifaaddict, có chân dung mùa 844, thể hình, ngày sinh', () => {
  let gold = 0;
  roster.forEach((p, i) => {
    const want = rows[i][8];
    assert.equal(goldTraitOf(p.id)?.id ?? '', want, p.name);
    if (want) gold++;
    assert.ok(physicalOf(p.id), `${p.name} có thể hình`);
    assert.equal(physicalOf(p.id)!.height, Number(rows[i][9]), p.name);
    assert.ok(extraOf(p.id)?.birth, `${p.name} có ngày sinh`);
    assert.ok(portraitOf(p.id)?.endsWith(`/assets/portraits/${rows[i][0]}.webp`), `${p.name} có chân dung đúng mùa`);
  });
  assert.equal(gold, 65);
});

test('Gói 25TOTS (ALL) mở được, ra đúng cầu thủ 25TS', () => {
  assert.ok(isPackAvailable(base));
  assert.equal(packOdds(base).pool.length, roster.length);
  for (const r of [.01, .5, .99]) assert.equal(players.find(p => p.id === draw(base, () => r).playerId)!.tier, 'ts25');
});
