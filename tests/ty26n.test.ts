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

// Mùa 26TY-N (26 TOTY NOMINEE, mã FC Online 855, 2026-12-22): scripts/import-ty26n.py, dữ liệu fifaaddict.com
// (fo4db?class=26TYN + trang chi tiết). Bố cục thẻ theo ảnh mẫu người dùng gửi: hàng cờ · logo giải · logo CLB.
const roster = players.filter(p => p.tier === 'ty26n');
const rows = readFileSync('scripts/data/ty26n.csv', 'utf8').trim().split('\n').slice(1).map(l => l.split('|'));
const base = defaultPacks.find(p => p.id === 'ty26n')!;
const LEAGUES = ['pl', 'efl', 'ligue1', 'bundesliga', 'seriea', 'mls', 'laliga', 'superlig', 'rsl', 'aleague'];

test('Mùa 26TY-N: đứng sau FAC trong TIERS, có tên mùa, gói ALL, ảnh gói / nền hầm / huy hiệu mùa / khung trống', () => {
  assert.equal(TIERS.indexOf('ty26n'), TIERS.indexOf('fac') + 1);
  assert.ok((SEASON_IDS as readonly string[]).includes('ty26n'));
  assert.equal(seasons.ty26n, '26TY-N');
  assert.equal(seasonShort('ty26n'), '26TY-N');
  assert.deepEqual(base.weights, TIERS.map(t => t === 'ty26n' ? 100 : 0));
  for (const p of defaultPacks) assert.equal(p.weights.length, TIERS.length, p.id);
  for (const path of [base.back, base.tunnel, '/assets/seasons/ty26n.webp', '/assets/portraits/blank/ty26n-v2.webp']) {
    assert.ok(path && existsSync(`public${path.replace(/^\/FCO/, '')}`), path);
  }
  assert.ok(existsSync('scripts/data/ty26n-frame.png') && existsSync('scripts/data/ty26n-badge.png'));
  assert.equal(base.range, `${Math.min(...roster.map(p => p.ovr))}–${Math.max(...roster.map(p => p.ovr))}`);
});

test('77 thẻ 26TY-N khớp scripts/data/ty26n.csv (spid mùa 855), id 5476–5552, có ảnh thẻ + logo CLB, giá tăng theo cấp, migration fco_player_tiers', () => {
  assert.equal(roster.length, 77);
  assert.equal(rows.length, 77);
  assert.deepEqual(roster.map(p => p.id), Array.from({ length: 77 }, (_, i) => 5476 + i));
  assert.equal(new Set(rows.map(r => r[0])).size, 77, 'không trùng spid');
  roster.forEach((p, i) => {
    const [spid, name, o, pos, wage, flag, club, nation] = rows[i];
    assert.equal(Math.floor(Number(spid) / 1e6), 855, name);
    assert.deepEqual([p.name, p.ovr, p.pos, p.wage, p.flag, p.club, p.nation], [name, Number(o), pos, Number(wage), flag, club, nation]);
    assert.ok(p.cardFace && existsSync(`public${p.cardFace.replace(/^\/FCO/, '')}`), name);
    assert.ok(p.teamLogo && existsSync(`public${p.teamLogo.replace(/^\/FCO/, '')}`), name);
    assert.equal(getTeamLogo(p), p.teamLogo, `${name}: góc thẻ dùng logo CLB ghi trên thẻ`);
    const prices = Array.from({ length: 13 }, (_, j) => marketQuote({ playerId: p.id, level: j + 1 }).price);
    assert.ok(prices.every((v, j) => v > 0 && (j === 0 || v > prices[j - 1])), name);
    assert.equal(ovr({ playerId: p.id, level: 1 }), p.ovr, name);
    assert.ok(rows[i][15] === '' || LEAGUES.includes(rows[i][15]), `${name}: giải ${rows[i][15]}`);
  });
  const sql = readFileSync('supabase/migrations/202612220009_fco_season_ty26n.sql', 'utf8');
  for (const p of roster) assert.match(sql, new RegExp(`\\(${p.id},'ty26n'\\)`), p.name);
  assert.doesNotMatch(sql, /insert into public\.fco_mkt_no_system/, 'hệ thống vẫn bán 26TY-N như mùa thường');
});

test('Thẻ 26TY-N: CSA vàng đúng fifaaddict, thể hình, ngày sinh; chân dung (nếu có) đúng người', () => {
  let gold = 0, own = 0;
  roster.forEach((p, i) => {
    const want = rows[i][8];
    assert.equal(goldTraitOf(p.id)?.id ?? '', want, p.name);
    if (want) gold++;
    assert.ok(physicalOf(p.id), `${p.name} có thể hình`);
    assert.equal(physicalOf(p.id)!.height, Number(rows[i][9]), p.name);
    assert.ok(extraOf(p.id)?.birth, `${p.name} có ngày sinh`);
    const face = portraitOf(p.id);
    if (!face) return;
    // Chân dung đúng mùa 855, hoặc mượn mùa khác của chính cầu thủ (cùng mã 6 số cuối).
    assert.match(face, new RegExp(`/assets/portraits/\\d{3}${rows[i][0].slice(3)}\\.webp$`), `${p.name} có chân dung`);
    if (face.endsWith(`/${rows[i][0]}.webp`)) own++;
  });
  assert.equal(gold, 46);
  assert.ok(own >= 77, `chân dung đúng mùa: ${own}`);
});

test('Gói 26TY-N (ALL) mở được, ra đúng cầu thủ 26TY-N', () => {
  assert.ok(isPackAvailable(base));
  assert.equal(packOdds(base).pool.length, roster.length);
  for (const r of [.01, .5, .99]) assert.equal(players.find(p => p.id === draw(base, () => r).playerId)!.tier, 'ty26n');
});
