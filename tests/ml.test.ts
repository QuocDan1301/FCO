import { sourceOvr } from '../src/season-ovr.ts';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { TIERS, defaultPacks, draw, isPackAvailable, ovr, packOdds, players, seasons } from '../src/game.ts';
import { hasSystemSale, marketQuote } from '../src/market.ts';
import { SEASON_PRICE_FACTOR } from '../src/group-price.ts';
import { seasonShort } from '../src/badges.tsx';
import { SEASON_IDS } from '../src/admin/pack-rules.ts';
import { goldTraitOf } from '../src/gold-traits.ts';
import { cardSwapOf, portraitOf } from '../src/portraits.ts';
import { emblemLogo } from '../src/teamLogos.ts';
import { seasonFullName } from '../src/season-names.ts';

// Mùa ML (MYTHICAL LEGEND, 2026-12-04): scripts/import-ml.py, ảnh thẻ hoàn chỉnh người dùng gửi — "chỉ có 1 cầu thủ là G.Bale".
const roster = players.filter(p => p.tier === 'ml');
const rows = readFileSync('scripts/data/ml.csv', 'utf8').trim().split('\n').slice(1).map(l => l.split('|'));
const base = defaultPacks.find(p => p.id === 'ml')!;

test('Mùa ML: đứng sau 26TY trong TIERS, có tên mùa, gói ALL, ảnh gói / hầm / logo / huy hiệu mùa', () => {
  assert.equal(TIERS.indexOf('ml'), TIERS.indexOf('ty26') + 1);
  assert.ok((SEASON_IDS as readonly string[]).includes('ml'));
  assert.equal(seasons.ml, 'ML');
  assert.equal(seasonShort('ml'), 'ML');
  assert.equal(seasonFullName('ml'), 'Mythical Legend');
  assert.deepEqual(base.weights, TIERS.map(t => t === 'ml' ? 100 : 0));
  for (const p of defaultPacks) assert.equal(p.weights.length, TIERS.length, p.id);
  for (const path of [base.back, base.tunnel, '/assets/ml-team.webp', '/assets/seasons/ml.webp']) assert.ok(path && existsSync(`public${path.replace(/^\/FCO/, '')}`), path);
  assert.ok(existsSync('scripts/data/ml-badge.png') && existsSync('public/assets/ml-back.png'));
  assert.match(readFileSync('src/season-badges.css', 'utf8'), /\.season-tag-ml\{--season-img:url\(\/assets\/seasons\/ml-v2\.webp\)\}/);  // 2026-12-10 ép về tỉ lệ 38×30 → bản -v2
  assert.equal(base.range, `${Math.min(...roster.map(p => p.ovr))}–${Math.max(...roster.map(p => p.ovr))}`);
});

test('1 thẻ ML (G. Bale) khớp scripts/data/ml.csv, có ảnh, giá tăng theo cấp, logo mùa, CSA vàng, chân dung, migration fco_player_tiers; không đổi miniface lên thẻ', () => {
  assert.equal(roster.length, 1);
  assert.deepEqual(roster.map(p => p.id), [4684]);
  assert.ok(!players.some(p => p.tier !== 'ml' && p.id === 4684), 'id 4684 chỉ của ML (mùa MY bắt đầu 4685)');
  const sql = readFileSync('supabase/migrations/202612040001_fco_season_ml.sql', 'utf8');
  roster.forEach((p, i) => {
    const [id, name, o, pos, wage, nation, flag, club] = rows[i];
    assert.deepEqual([p.id, p.name, sourceOvr(p), p.pos, p.wage, p.nation, p.flag, p.club], [Number(id), name, Number(o), pos, Number(wage), nation, flag, club]);
    assert.deepEqual([p.name, sourceOvr(p), p.pos, p.wage, p.nation], ['G. Bale', 119, 'RW', 31, 'Wales']);
    assert.ok(p.cardFace && existsSync(`public${p.cardFace.replace(/^\/FCO/, '')}`), name);
    assert.match(emblemLogo(p)!, /\/assets\/ml-team\.webp$/);
    const prices = Array.from({ length: 13 }, (_, j) => marketQuote({ playerId: p.id, level: j + 1 }).price);
    assert.ok(prices.every((v, j) => v > 0 && (j === 0 || v > prices[j - 1])), name);
    assert.equal(ovr({ playerId: p.id, level: 1 }), p.ovr, name);
    assert.ok(goldTraitOf(p.id), `${name} có CSA vàng`);
    assert.ok(portraitOf(p.id), `${name} có chân dung (mượn mùa mới nhất của chính cầu thủ)`);
    assert.equal(cardSwapOf(p), null, name);
    assert.match(sql, new RegExp(`\\(${p.id},'ml'\\)`), name);
  });
});

test('Gói ML (ALL) mở được, ra đúng G. Bale ML; giá gói ≈ 4,45% giá +1', () => {
  assert.ok(isPackAvailable(base));
  assert.equal(packOdds(base).pool.length, roster.length);
  for (const r of [.01, .5, .99]) assert.equal(draw(base, () => r).playerId, 4684);
  const one = JSON.parse(readFileSync('src/player-prices.json', 'utf8')).players['4684'][0];
  assert.ok(Math.abs(base.price / one - .0445) < .0006, `${base.price} / ${one}`);
});

test('Thẻ ML: hệ thống không bán (người dùng 2026-12-04), máy chủ khoá cùng khoảng id (202612040015)', () => {
  for (const p of roster) assert.equal(hasSystemSale({ playerId: p.id }), false, p.name);
  const sql = readFileSync('supabase/migrations/202612040015_fco_ml_no_system_sale.sql', 'utf8');
  const ids = roster.map(p => p.id);
  assert.match(sql, new RegExp(`\\('ML', ${Math.min(...ids)}, ${Math.max(...ids)}\\)`));
});

test('Giá G. Bale ML gấp 10 lần giá theo nhóm + OVR (người dùng 2026-12-04)', () => {
  const prices = JSON.parse(readFileSync('src/player-prices.json', 'utf8')).players['4684'] as number[];
  // Bảng giá Giacauthu.xlsx 2026-12-22 (gốc OVR 99 = 20 / 40 / 60 từ 2026-12-24); OVR 119 → 120 (SEASON_OVR_BOOST) nên ×1,5.
  assert.equal(prices[0], 2_992_730);
  assert.equal(SEASON_PRICE_FACTOR.ml, 10);
});
