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

// Mùa 25UCL (25 UEFA CHAMPIONS LEAGUE, mã FC Online 856, 2026-12-22): scripts/import-ucl25.py, dữ liệu fifaaddict.com
// (fo4db?class=25ucl theo từng vị trí + trang chi tiết). Bố cục thẻ theo ảnh mẫu người dùng gửi: hàng cờ · logo giải · logo CLB.
const roster = players.filter(p => p.tier === 'ucl25');
const rows = readFileSync('scripts/data/ucl25.csv', 'utf8').trim().split('\n').slice(1).map(l => l.split('|'));
const base = defaultPacks.find(p => p.id === 'ucl25')!;
const LEAGUES = ['pl', 'efl', 'ligue1', 'bundesliga', 'seriea', 'mls', 'laliga', 'superlig', 'rsl', 'aleague'];

test('Mùa 25UCL: đứng sau PXR trong TIERS, có tên mùa, gói ALL, ảnh gói / nền hầm / huy hiệu mùa / khung trống', () => {
  assert.equal(TIERS.indexOf('ucl25'), TIERS.indexOf('pxr') + 1);
  assert.ok((SEASON_IDS as readonly string[]).includes('ucl25'));
  assert.equal(seasons.ucl25, '25UCL');
  assert.equal(seasonShort('ucl25'), '25UCL');
  assert.deepEqual(base.weights, TIERS.map(t => t === 'ucl25' ? 100 : 0));
  for (const p of defaultPacks) assert.equal(p.weights.length, TIERS.length, p.id);
  for (const path of [base.back, base.tunnel, '/assets/ucl25-team.webp', '/assets/seasons/ucl25.webp', '/assets/portraits/blank/ucl25-v2.webp']) {
    assert.ok(path && existsSync(`public${path.replace(/^\/FCO/, '')}`), path);
  }
  assert.ok(existsSync('scripts/data/ucl25-frame.png') && existsSync('scripts/data/ucl25-badge.png'));
  assert.equal(base.range, `${Math.min(...roster.map(p => p.ovr))}–${Math.max(...roster.map(p => p.ovr))}`);
});

test('361 thẻ 25UCL khớp scripts/data/ucl25.csv (spid mùa 856), id 4924–5284, có ảnh thẻ + logo CLB, giá tăng theo cấp, migration fco_player_tiers', () => {
  assert.equal(roster.length, 361);
  assert.equal(rows.length, 361);
  assert.deepEqual(roster.map(p => p.id), Array.from({ length: 361 }, (_, i) => 4924 + i));
  assert.equal(new Set(rows.map(r => r[0])).size, 361, 'không trùng spid');
  roster.forEach((p, i) => {
    const [spid, name, o, pos, wage, flag, club, nation] = rows[i];
    assert.equal(Math.floor(Number(spid) / 1e6), 856, name);
    assert.deepEqual([p.name, p.ovr, p.pos, p.wage, p.flag, p.club, p.nation], [name, Number(o), pos, Number(wage), flag, club, nation]);
    assert.ok(p.cardFace && existsSync(`public${p.cardFace.replace(/^\/FCO/, '')}`), name);
    assert.ok(p.teamLogo && existsSync(`public${p.teamLogo.replace(/^\/FCO/, '')}`), name);
    assert.equal(getTeamLogo(p), p.teamLogo, `${name}: góc thẻ dùng logo CLB ghi trên thẻ`);
    const prices = Array.from({ length: 13 }, (_, j) => marketQuote({ playerId: p.id, level: j + 1 }).price);
    assert.ok(prices.every((v, j) => v > 0 && (j === 0 || v > prices[j - 1])), name);
    assert.equal(ovr({ playerId: p.id, level: 1 }), p.ovr, name);
    assert.ok(rows[i][15] === '' || LEAGUES.includes(rows[i][15]), `${name}: giải ${rows[i][15]}`);
  });
  const sql = readFileSync('supabase/migrations/202612220004_fco_season_ucl25.sql', 'utf8');
  for (const p of roster) assert.match(sql, new RegExp(`\\(${p.id},'ucl25'\\)`), p.name);
  assert.doesNotMatch(sql, /insert into public\.fco_mkt_no_system/, 'hệ thống vẫn bán 25UCL như mùa thường');
});

test('Thẻ 25UCL: CSA vàng đúng fifaaddict, thể hình, ngày sinh; chân dung (nếu có) đúng người', () => {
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
    // Chân dung đúng mùa 856, hoặc mượn mùa khác của chính cầu thủ (cùng mã 6 số cuối).
    assert.match(face, new RegExp(`/assets/portraits/\\d{3}${rows[i][0].slice(3)}\\.webp$`), `${p.name} có chân dung`);
    if (face.endsWith(`/${rows[i][0]}.webp`)) own++;
  });
  assert.equal(gold, 180);
  // 2026-12-22 tải chân dung Nexon p856: 359/361 đúng mùa (856238216, 856239380 Nexon trả 403).
  assert.ok(own >= 359, `chân dung đúng mùa: ${own}`);
});

test('Gói 25UCL (ALL) mở được, ra đúng cầu thủ 25UCL', () => {
  assert.ok(isPackAvailable(base));
  assert.equal(packOdds(base).pool.length, roster.length);
  for (const r of [.01, .5, .99]) assert.equal(players.find(p => p.id === draw(base, () => r).playerId)!.tier, 'ucl25');
});
