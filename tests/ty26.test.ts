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

// Mùa 26TY (26 TEAM OF THE YEAR, mã FC Online 854, 2026-12-03): scripts/import-ty26.py, dữ liệu fifaaddict.com (fo4db?class=26ty + trang chi tiết).
const roster = players.filter(p => p.tier === 'ty26');
const rows = readFileSync('scripts/data/ty26.csv', 'utf8').trim().split('\n').slice(1).map(l => l.split('|'));
const base = defaultPacks.find(p => p.id === 'ty26')!;

test('Mùa 26TY: đứng sau mùa 25 TOTS trong TIERS, có tên mùa, gói ALL, ảnh gói / hầm / huy hiệu mùa / khung trống', () => {
  assert.equal(TIERS.indexOf('ty26'), TIERS.indexOf('ts25') + 1);
  assert.ok((SEASON_IDS as readonly string[]).includes('ty26'));
  assert.equal(seasons.ty26, '26TY');
  assert.equal(seasonShort('ty26'), '26TY');
  assert.deepEqual(base.weights, TIERS.map(t => t === 'ty26' ? 100 : 0));
  for (const p of defaultPacks) assert.equal(p.weights.length, TIERS.length, p.id);
  for (const path of [base.back, base.tunnel, '/assets/ty26-team.webp', '/assets/seasons/ty26.webp', '/assets/portraits/blank/ty26-v2.webp']) {
    assert.ok(path && existsSync(`public${path.replace(/^\/FCO/, '')}`), path);
  }
  assert.ok(existsSync('scripts/data/ty26-frame.png') && existsSync('scripts/data/ty26-badge.png'));
  assert.equal(base.range, `${Math.min(...roster.map(p => p.ovr))}–${Math.max(...roster.map(p => p.ovr))}`);
});

test('23 thẻ 26TY khớp scripts/data/ty26.csv (spid mùa 854), id 4661–4683, có ảnh thẻ + logo CLB, giá tăng theo cấp, migration fco_player_tiers', () => {
  assert.equal(roster.length, 23);
  assert.equal(rows.length, 23);
  assert.deepEqual(roster.map(p => p.id), Array.from({ length: 23 }, (_, i) => 4661 + i));
  assert.equal(new Set(rows.map(r => r[0])).size, 23, 'không trùng spid');
  roster.forEach((p, i) => {
    const [spid, name, o, pos, wage, flag, club, nation] = rows[i];
    assert.equal(Math.floor(Number(spid) / 1e6), 854, name);
    assert.deepEqual([p.name, p.ovr, p.pos, p.wage, p.flag, p.club, p.nation], [name, Number(o), pos, Number(wage), flag, club, nation]);
    assert.ok(p.cardFace && existsSync(`public${p.cardFace.replace(/^\/FCO/, '')}`), name);
    assert.ok(p.teamLogo && existsSync(`public${p.teamLogo.replace(/^\/FCO/, '')}`), name);
    assert.equal(getTeamLogo(p), p.teamLogo, `${name}: góc thẻ dùng logo CLB ghi trên thẻ`);
    const prices = Array.from({ length: 13 }, (_, j) => marketQuote({ playerId: p.id, level: j + 1 }).price);
    assert.ok(prices.every((v, j) => v > 0 && (j === 0 || v > prices[j - 1])), name);
    assert.equal(ovr({ playerId: p.id, level: 1 }), p.ovr, name);
  });
  const sql = readFileSync('supabase/migrations/202612030001_fco_season_ty26.sql', 'utf8');
  for (const p of roster) assert.match(sql, new RegExp(`\\(${p.id},'ty26'\\)`), p.name);
});

test('Thẻ 26TY: CSA vàng đúng fifaaddict, có chân dung (ít nhất 18 thẻ đúng mùa 854), thể hình, ngày sinh', () => {
  let gold = 0, own = 0;
  roster.forEach((p, i) => {
    const want = rows[i][8];
    assert.equal(goldTraitOf(p.id)?.id ?? '', want, p.name);
    if (want) gold++;
    assert.ok(physicalOf(p.id), `${p.name} có thể hình`);
    assert.equal(physicalOf(p.id)!.height, Number(rows[i][9]), p.name);
    assert.ok(extraOf(p.id)?.birth, `${p.name} có ngày sinh`);
    // 5 thẻ (Raphinha, F. Valverde, V. Gyökeres, Cucurella, T. Courtois) kho chưa có ảnh mùa 854 → mượn chân dung mùa khác của chính cầu thủ (cùng mã 6 số cuối).
    assert.match(portraitOf(p.id) ?? '', new RegExp(`/assets/portraits/\\d{3}${rows[i][0].slice(3)}\\.webp$`), `${p.name} có chân dung`);
    if (portraitOf(p.id)!.endsWith(`/${rows[i][0]}.webp`)) own++;
  });
  assert.equal(gold, 20);
  assert.ok(own >= 18, `chân dung đúng mùa: ${own}`);
});

test('Gói 26TOTY (ALL) mở được, ra đúng cầu thủ 26TY', () => {
  assert.ok(isPackAvailable(base));
  assert.equal(packOdds(base).pool.length, roster.length);
  for (const r of [.01, .5, .99]) assert.equal(players.find(p => p.id === draw(base, () => r).playerId)!.tier, 'ty26');
});
