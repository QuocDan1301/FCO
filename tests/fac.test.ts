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

// Mùa FAC (FOOTBALL ASSOCIATION CHAMPIONS, mã FC Online 852, 2026-12-22): scripts/import-fac.py, dữ liệu fifaaddict.com
// (fo4db?class=fac theo từng vị trí + trang chi tiết). Bố cục thẻ theo ảnh mẫu người dùng gửi: hàng cờ · logo giải · logo CLB.
const roster = players.filter(p => p.tier === 'fac');
const rows = readFileSync('scripts/data/fac.csv', 'utf8').trim().split('\n').slice(1).map(l => l.split('|'));
const base = defaultPacks.find(p => p.id === 'fac')!;
const LEAGUES = ['pl', 'efl', 'ligue1', 'bundesliga', 'seriea', 'mls', 'laliga', 'superlig', 'rsl', 'aleague'];

test('Mùa FAC: đứng sau 25UCL trong TIERS, có tên mùa, gói ALL, ảnh gói / nền hầm / huy hiệu mùa / khung trống', () => {
  assert.equal(TIERS.indexOf('fac'), TIERS.indexOf('ucl25') + 1);
  assert.ok((SEASON_IDS as readonly string[]).includes('fac'));
  assert.equal(seasons.fac, 'FAC');
  assert.equal(seasonShort('fac'), 'FAC');
  assert.deepEqual(base.weights, TIERS.map(t => t === 'fac' ? 100 : 0));
  for (const p of defaultPacks) assert.equal(p.weights.length, TIERS.length, p.id);
  for (const path of [base.back, base.tunnel, '/assets/fac-team.webp', '/assets/seasons/fac.webp', '/assets/portraits/blank/fac-v2.webp']) {
    assert.ok(path && existsSync(`public${path.replace(/^\/FCO/, '')}`), path);
  }
  assert.ok(existsSync('scripts/data/fac-frame.png') && existsSync('scripts/data/fac-badge.png'));
  assert.equal(base.range, `${Math.min(...roster.map(p => p.ovr))}–${Math.max(...roster.map(p => p.ovr))}`);
});

test('191 thẻ FAC khớp scripts/data/fac.csv (spid mùa 852), id 5285–5475, có ảnh thẻ + logo CLB, giá tăng theo cấp, migration fco_player_tiers', () => {
  assert.equal(roster.length, 191);
  assert.equal(rows.length, 191);
  assert.deepEqual(roster.map(p => p.id), Array.from({ length: 191 }, (_, i) => 5285 + i));
  assert.equal(new Set(rows.map(r => r[0])).size, 191, 'không trùng spid');
  roster.forEach((p, i) => {
    const [spid, name, o, pos, wage, flag, club, nation] = rows[i];
    assert.equal(Math.floor(Number(spid) / 1e6), 852, name);
    assert.deepEqual([p.name, p.ovr, p.pos, p.wage, p.flag, p.club, p.nation], [name, Number(o), pos, Number(wage), flag, club, nation]);
    assert.ok(p.cardFace && existsSync(`public${p.cardFace.replace(/^\/FCO/, '')}`), name);
    assert.ok(p.teamLogo && existsSync(`public${p.teamLogo.replace(/^\/FCO/, '')}`), name);
    assert.equal(getTeamLogo(p), p.teamLogo, `${name}: góc thẻ dùng logo CLB ghi trên thẻ`);
    const prices = Array.from({ length: 13 }, (_, j) => marketQuote({ playerId: p.id, level: j + 1 }).price);
    assert.ok(prices.every((v, j) => v > 0 && (j === 0 || v > prices[j - 1])), name);
    assert.equal(ovr({ playerId: p.id, level: 1 }), p.ovr, name);
    assert.ok(rows[i][15] === '' || LEAGUES.includes(rows[i][15]), `${name}: giải ${rows[i][15]}`);
  });
  const sql = readFileSync('supabase/migrations/202612220007_fco_season_fac.sql', 'utf8');
  for (const p of roster) assert.match(sql, new RegExp(`\\(${p.id},'fac'\\)`), p.name);
  assert.doesNotMatch(sql, /insert into public\.fco_mkt_no_system/, 'hệ thống vẫn bán FAC như mùa thường');
});

test('Thẻ FAC: CSA vàng đúng fifaaddict, thể hình, ngày sinh; chân dung (nếu có) đúng người', () => {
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
    // Chân dung đúng mùa 852, hoặc mượn mùa khác của chính cầu thủ (cùng mã 6 số cuối).
    assert.match(face, new RegExp(`/assets/portraits/\\d{3}${rows[i][0].slice(3)}\\.webp$`), `${p.name} có chân dung`);
    if (face.endsWith(`/${rows[i][0]}.webp`)) own++;
  });
  assert.equal(gold, 109);
  // 8 chân dung Nexon p852 trả 403 → mượn ảnh mùa khác của chính cầu thủ.
  assert.ok(own >= 183, `chân dung đúng mùa: ${own}`);
});

test('Gói FAC (ALL) mở được, ra đúng cầu thủ FAC', () => {
  assert.ok(isPackAvailable(base));
  assert.equal(packOdds(base).pool.length, roster.length);
  for (const r of [.01, .5, .99]) assert.equal(players.find(p => p.id === draw(base, () => r).playerId)!.tier, 'fac');
});
