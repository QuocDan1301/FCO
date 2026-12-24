import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { MAX_LEVEL, TIERS, defaultPacks, ovr, players } from '../src/game.ts';
import { isCustomCard } from '../src/custom-cards.ts';
import { SEASON_OVR_BOOST, SEASON_OVR_TOP, ovrBoost, sourceOvr } from '../src/season-ovr.ts';
import { playerStats } from '../src/player-stats.ts';

// Người dùng 2026-12-22: trừ LIVE, mùa nào cầu thủ mạnh nhất chưa đạt 153 ở +16 thì nâng cho người mạnh nhất đúng 153, cả mùa cộng đều theo.
const roster = (tier: string) => players.filter(p => p.tier === tier && !isCustomCard(p.id));
const top = (tier: string, level: number) => Math.max(...roster(tier).map(p => ovr({ playerId: p.id, level })));

test('Nâng OVR theo mùa: 34 mùa có cầu thủ mạnh nhất đúng 153 ở +16, không mùa nào (trừ LIVE) dưới 153', () => {
  assert.equal(Object.keys(SEASON_OVR_BOOST).length, 34);
  for (const tier of TIERS) {
    if (tier === 'live') { assert.equal(SEASON_OVR_BOOST[tier], undefined); assert.equal(top(tier, MAX_LEVEL), 117); continue; }
    if (SEASON_OVR_BOOST[tier]) { assert.equal(top(tier, 1), SEASON_OVR_TOP, tier); assert.equal(top(tier, MAX_LEVEL), 153, tier); }
    else assert.ok(top(tier, MAX_LEVEL) > 153, tier);
  }
});

test('Nâng OVR theo mùa: cộng đều cả mùa, thẻ riêng sự kiện giữ nguyên, chỉ số thành phần tăng theo', () => {
  for (const p of players) assert.equal(p.ovr - sourceOvr(p), isCustomCard(p.id) ? 0 : SEASON_OVR_BOOST[p.tier] ?? 0, p.name);
  assert.equal(players.find(p => p.id === 4922)!.ovr, 135, 'Trường con (JUVENTUS)');
  const p = roster('boe21')[0], mean = (o: number) => { const s = playerStats(p, o); return s.reduce((a, x) => a + x.value, 0) / s.length; };
  assert.equal(ovrBoost(p), 16);
  assert.equal(Math.round(mean(p.ovr) - mean(sourceOvr(p))), 16);
});

test('Nâng OVR theo mùa: giá theo OVR mới (cùng nhóm, cùng OVR thì cùng giá với mùa khác), khoảng OVR gói gốc đúng', () => {
  const prices = JSON.parse(readFileSync('src/player-prices.json', 'utf8')).players, price = (id: number) => prices[id][0];
  const cr = (tier: string) => roster(tier).find(p => p.name === 'Cristiano Ronaldo')!;
  assert.equal(cr('boe21').ovr, 120); assert.equal(cr('cu').ovr, 120);
  assert.equal(price(cr('boe21').id), price(cr('cu').id));
  for (const pack of defaultPacks) {
    const tier = TIERS[pack.weights.indexOf(100)];
    if (SEASON_OVR_BOOST[tier]) assert.equal(pack.range, `${Math.min(...roster(tier).map(p => p.ovr))}–${SEASON_OVR_TOP}`, tier);
  }
});
