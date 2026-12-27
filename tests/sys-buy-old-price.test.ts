import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { MAX_LEVEL, players } from '../src/game.ts';
import { SELL_BAND_PERCENT, isOldCard, priceAt, setOldCardCut, systemBuyBase, systemPays } from '../src/market.ts';
import { ovrBoost } from '../src/season-ovr.ts';

const sql = readFileSync('supabase/migrations/202612240015_fco_bp_div100.sql', 'utf8');
const server = new Map<number, number[]>();
for (const m of sql.matchAll(/\('\{([\d,]+)\}', '\{([\d,]+)\}'\)/g)) for (const id of m[1].split(',')) server.set(Number(id), m[2].split(',').map(Number));

test('Hệ thống mua mùa vừa nâng OVR theo giá trước khi nâng (người dùng 2026-12-23): bảng máy chủ khớp game, đủ 2.985 thẻ', () => {
  const boosted = players.filter(p => ovrBoost(p) > 0);
  assert.equal(boosted.length, 2985); assert.equal(server.size, boosted.length);
  for (const p of players) for (let level = 1; level <= MAX_LEVEL; level++) assert.equal(systemBuyBase({ playerId: p.id, level }), server.get(p.id)?.[level - 1] ?? null, `${p.name} ${p.id} +${level}`);
  assert.deepEqual([server.get(3502)![0], server.get(3502)![7]], [90, 59115]);   // Jordi Alba BOE21
});

test('Giá hệ thống trả: mùa vừa nâng thấp hơn giá mới, mùa khác tối đa giá tham chiếu, giá treo thấp hơn thì trả đúng giá treo', () => {
  for (const p of players.filter((_, i) => i % 7 === 0)) for (const level of [1, 8, 13, 16]) {
    const card = { playerId: p.id, level }, ref = priceAt(card)!, asked = Math.floor(ref * (100 + SELL_BAND_PERCENT) / 100), old = systemBuyBase(card);
    assert.equal(systemPays(card, asked), old === null ? ref : Math.min(old, ref), `${p.name} +${level}`);
    if (old !== null) assert.ok(old <= ref, `${p.name} +${level}: ${old} / ${ref}`);
    if (ref > 10) assert.equal(systemPays(card, 1), 1);
  }
});

test('Thẻ cũ của mùa vừa nâng OVR bán theo giá cũ, cho cả người chơi (người dùng 2026-12-26) lẫn hệ thống; thẻ nhận sau mốc mua bán bình thường', () => {
  const at = 1_000_000, old = { playerId: 3502, level: 8, received: at - 1 }, fresh = { ...old, received: at }, other = { playerId: 5000, level: 1, received: 0 };
  assert.equal(isOldCard(fresh), true);   // chưa tải được mốc: coi là thẻ cũ, không báo giá cao hơn thực nhận
  setOldCardCut(at);
  try {
    assert.deepEqual([isOldCard(old), isOldCard({ playerId: 3502, level: 8 }), isOldCard(fresh), isOldCard(other)], [true, true, false, false]);
    assert.equal(systemPays(old, priceAt(old)!), 59115); assert.equal(systemPays(fresh, priceAt(fresh)!), priceAt(fresh));
  } finally { setOldCardCut(null); }
  const src = readFileSync('src/SellDialog.tsx', 'utf8'), mig = readFileSync('supabase/migrations/202612230003_fco_mkt_old_cards_system_only.sql', 'utf8');
  assert.doesNotMatch(src, /hang: true|Treo bán/);
  assert.match(mig, /and price >= asked and not public\.fco_mkt_old_card\(o\.card\) and user_id <> uid/);
  assert.doesNotMatch(src, /chỉ bán cho hệ thống|không giao dịch với người chơi/);
  const open = readFileSync('supabase/migrations/202612260004_fco_mkt_old_cards_to_players.sql', 'utf8');
  assert.match(open, /and price >= coalesce\(public\.fco_mkt_old_price\(o\.card\), asked\)/);
  assert.match(open, /case when old is null then to_jsonb\(public\.fco_now_ms\(\)\) else coalesce\(p_sell\.card->'received'/, 'thẻ cũ sang tay vẫn là thẻ cũ');
});
