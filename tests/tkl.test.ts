import { sourceOvr } from '../src/season-ovr.ts';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { TIERS, defaultPacks, draw, isPackAvailable, ovr, packOdds, players, seasons } from '../src/game.ts';
import { hasSystemSale, marketQuote } from '../src/market.ts';
import { seasonShort } from '../src/badges.tsx';
import { SEASON_IDS } from '../src/admin/pack-rules.ts';
import { goldTraitOf } from '../src/gold-traits.ts';
import { cardSwapOf, customDefaultOf, portraitOf } from '../src/portraits.ts';
import { emblemLogo } from '../src/teamLogos.ts';
import { isCustomCard } from '../src/custom-cards.ts';

// Mùa TKL (THREE KINGDOMS LEGEND, 2026-11-25): scripts/import-tkl.py, ảnh thẻ hoàn chỉnh người dùng gửi.
const roster = players.filter(p => p.tier === 'tkl' && !isCustomCard(p.id));
const rows = readFileSync('scripts/data/tkl.csv', 'utf8').trim().split('\n').slice(1).map(l => l.split('|'));
const base = defaultPacks.find(p => p.id === 'tkl')!;

test('Mùa TKL: đứng sau DCB trong TIERS (2026-11-30 thêm DR sau TKL), có tên mùa, gói ALL, ảnh gói / hầm / logo / huy hiệu mùa', () => {
  assert.equal(TIERS.indexOf('tkl'), TIERS.indexOf('dcb') + 1);
  assert.ok((SEASON_IDS as readonly string[]).includes('tkl'));
  assert.equal(seasons.tkl, 'TKL');
  assert.equal(seasonShort('tkl'), 'TKL');
  assert.deepEqual(base.weights, TIERS.map(t => t === 'tkl' ? 100 : 0));
  for (const p of defaultPacks) assert.equal(p.weights.length, TIERS.length, p.id);
  for (const path of [base.back, base.tunnel, '/assets/tkl-team.webp', '/assets/seasons/tkl.webp']) assert.ok(path && existsSync(`public${path.replace(/^\/FCO/, '')}`), path);
  assert.ok(existsSync('scripts/data/tkl-badge.png'));
  assert.equal(base.range, `${Math.min(...roster.map(p => p.ovr))}–${Math.max(...roster.map(p => p.ovr))}`);
});

test('5 thẻ TKL khớp scripts/data/tkl.csv, có ảnh, giá tăng theo cấp, logo mùa, CSA vàng, migration fco_player_tiers; không đổi miniface lên thẻ', () => {
  assert.equal(roster.length, 5);
  assert.deepEqual(roster.map(p => p.id), [4454, 4455, 4456, 4457, 4458]);
  const sql = readFileSync('supabase/migrations/202611260001_fco_season_tkl.sql', 'utf8');
  roster.forEach((p, i) => {
    const [id, name, o, pos, wage, nation, flag, club] = rows[i];
    assert.deepEqual([p.id, p.name, sourceOvr(p), p.pos, p.wage, p.nation, p.flag, p.club], [Number(id), name, Number(o), pos, Number(wage), nation, flag, club]);
    assert.ok(p.cardFace && existsSync(`public${p.cardFace.replace(/^\/FCO/, '')}`), name);
    assert.match(emblemLogo(p)!, /\/assets\/tkl-team\.webp$/);
    const prices = Array.from({ length: 13 }, (_, j) => marketQuote({ playerId: p.id, level: j + 1 }).price);
    assert.ok(prices.every((v, j) => v > 0 && (j === 0 || v > prices[j - 1])), name);
    assert.equal(ovr({ playerId: p.id, level: 1 }), p.ovr, name);
    assert.ok(goldTraitOf(p.id), `${name} có CSA vàng`);
    assert.equal(cardSwapOf(p), null, name);
    assert.match(sql, new RegExp(`\\(${p.id},'tkl'\\)`), name);
  });
});

test('Gói TKL (ALL) mở được, ra đúng cầu thủ TKL', () => {
  assert.ok(isPackAvailable(base));
  assert.equal(packOdds(base).pool.length, roster.length);
  for (const r of [.01, .5, .99]) assert.equal(players.find(p => p.id === draw(base, () => r).playerId)!.tier, 'tkl');
});

test('Thẻ TKL dùng miniface người dùng gửi (nhãn TKL) làm miniface mặc định', () => {
  for (const p of roster) {
    const id = customDefaultOf(p.id)!;
    assert.ok(id?.startsWith('tkl-'), p.name);
    assert.ok(portraitOf(p.id)!.endsWith(`/assets/portraits/custom/${id}.webp`), p.name);
    assert.ok(existsSync(`public/assets/portraits/custom/${id}.webp`), p.name);
  }
  assert.equal(new Set(roster.map(p => customDefaultOf(p.id))).size, 5);
});

test('Hệ thống không bán thẻ TKL; khoảng id máy chủ phủ đủ mùa', () => {
  for (const p of roster) assert.equal(hasSystemSale({ playerId: p.id }), false, p.name);
  const m = /values \('TKL', (\d+), (\d+)\)/.exec(readFileSync('supabase/migrations/202611260002_fco_tkl_no_system_sale.sql', 'utf8'))!;
  assert.deepEqual([Number(m[1]), Number(m[2])], [roster[0].id, roster.at(-1)!.id]);
});
