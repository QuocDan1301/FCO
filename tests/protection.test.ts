import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PROTECT_MIN_LEVEL, getPlayer, makeCard, players, upgrade, validateSave } from '../src/game.ts';
import { walletMessage } from '../src/wallet-state.ts';
import priceData from '../src/player-prices.json' with { type: 'json' };
import { CUSTOM_CARD_IDS } from '../src/custom-cards.ts';
import { catalogRules } from '../src/inventory-catalog.ts';
import { initialSave } from './stocked-save.ts';
import { marketQuote } from '../src/market.ts';
import { activeProtection, protectionApplies, protectionCost, setProtection, upgradeWithProtection } from '../src/insurance.ts';
import { fodderTier } from '../src/restore.ts';
import type { Rng } from '../src/upgrade/rng.ts';

const script = (...values: number[]): Rng => () => { if (!values.length) throw new Error('Hết RNG kịch bản'); return values.shift()!; };
const priced = players.find(p => marketQuote({ playerId: p.id, level: 8 }).insuranceFee)!;
const unpriced = players.find(p => marketQuote({ playerId: p.id, level: 8 }).price === null);
const setup = (level = 8, playerId = priced.id) => {
  const target = { ...makeCard(playerId), level }, material = { ...makeCard(players.find(p => fodderTier({ playerId }, { playerId: p.id }) === 'normal')!.id), level: 13 }; // phôi mạnh để tỉ lệ thành công > 0; phôi thường nên không có khôi phục
  return { target, material, state: { ...initialSave(), balance: 10_000_000_000_000, cards: [target, material] } };
};

test('Phí bảo vệ = phí bảo hiểm × mức %; 100% = 80% giá thẻ; chỉ áp dụng từ +6 đến +15 (2026-12-27; trước từ +5; trần +16 từ 2026-12-22)', () => {
  const { target } = setup();
  const quote = marketQuote(target);
  assert.equal(protectionCost(target, 100), quote.insuranceFee);
  for (const p of players) { const q = marketQuote({ playerId: p.id, level: 8 }); if (q.insuranceBase !== null) assert.equal(q.insuranceFee, Math.round(q.insuranceBase * .8), p.name); }
  assert.equal(protectionCost(target, 50), Math.round(quote.insuranceFee! / 2));
  assert.equal(protectionCost(target, 0), 0);
  assert.equal(protectionCost({ ...target, level: 5 }, 100), null);
  assert.ok(protectionCost({ ...target, level: 6 }, 100) !== null, '+6 đã dùng được bảo vệ');
  assert.equal(protectionCost({ ...target, level: 16 }, 100), null);
  assert.ok(protectionApplies({ level: 6 }) && protectionApplies({ level: 7 }) && protectionApplies({ level: 12 }) && protectionApplies({ level: 15 }) && !protectionApplies({ level: 5 }));
});

test('Bảo vệ 100%: thất bại giữ nguyên cấp, phí bị trừ dù kết quả; dây cầu vẫn ghi mức rớt gốc', () => {
  const { target, material, state } = setup();
  const cost = protectionCost(target, 100)!;
  const fail = upgradeWithProtection(state, target.uid, [material.uid], script(.999999, 0, .99), false, { pct: 100, patternRng: () => .5 });
  assert.equal(fail.success, false); assert.equal(fail.shielded, true);
  assert.equal(fail.result.level, 8);
  assert.equal(fail.state.balance, state.balance - cost);
  assert.deepEqual(fail.state.bridge!.levels['9'].chain, [1]);
  assert.match(fail.state.history[0].detail, /giữ nguyên \+8 · Bảo vệ nâng cấp.*Bảo vệ 100%/);
  const win = upgradeWithProtection(state, target.uid, [material.uid], script(0), false, { pct: 100, patternRng: () => .5 });
  assert.equal(win.success, true); assert.equal(win.result.level, 9); assert.equal(win.shielded, false);
  assert.equal(win.state.balance, state.balance - cost);
});

test('Bảo vệ 50%: roll bảo vệ dưới 50% giữ cấp, trên thì rớt ngẫu nhiên; không bảo vệ thì chuỗi RNG không đổi', () => {
  const { target, material, state } = setup();
  const kept = upgradeWithProtection(state, target.uid, [material.uid], script(.999999, .5, .3), true, { pct: 50, patternRng: () => .5 });
  assert.equal(kept.result.level, 8); assert.equal(kept.shielded, true);
  const lost = upgradeWithProtection(state, target.uid, [material.uid], script(.999999, .5, .7), true, { pct: 50, patternRng: () => .5 });
  assert.equal(lost.shielded, false); assert.equal(lost.result.level, lost.droppedLevel); assert.ok(lost.result.level < 8);
  let calls = 0; const counted: Rng = () => { calls++; return calls === 1 ? .999999 : .5; };
  upgrade(state, target.uid, [material.uid], counted, true, { patternRng: () => .5 });
  assert.equal(calls, 2, 'Không bảo vệ: chỉ roll thành công + mức rớt');
});

test('Cố định chi phí giữ mức cho lần sau; không cố định thì về 0% sau lượt đập; lưu / khôi phục an toàn', () => {
  const { target, material, state } = setup();
  const loose = setProtection(state, 60, false), fixed = setProtection(state, 60, true);
  assert.equal(activeProtection(loose, target, 100), 60);
  assert.equal(activeProtection(loose, { playerId: target.playerId, level: 5 }, 100), 0, 'Thẻ dưới +6 không áp dụng');
  const a = upgradeWithProtection(loose, target.uid, [material.uid], script(0), true, { pct: activeProtection(loose, target, 100), patternRng: () => .5 });
  assert.deepEqual(a.state.protection, { pct: 0, fixed: false });
  const b = upgradeWithProtection(fixed, target.uid, [material.uid], script(0), true, { pct: activeProtection(fixed, target, 100), patternRng: () => .5 });
  assert.deepEqual(b.state.protection, { pct: 60, fixed: true });
  assert.throws(() => setProtection(state, 55, true), /nấc 10%/);
  for (const bad of [{ pct: 120, fixed: true }, { pct: 35, fixed: false }, { pct: 50 }, 'abc']) {
    const save = JSON.parse(JSON.stringify({ ...state, protection: bad }));
    assert.ok(validateSave(save)); assert.equal(save.protection, undefined);
  }
  const ok = JSON.parse(JSON.stringify(fixed)); assert.ok(validateSave(ok)); assert.deepEqual(ok.protection, { pct: 60, fixed: true });
});

test('Chặn bảo vệ cho thẻ dưới +6, thẻ chưa có giá, hoặc không đủ BP', () => {
  const low = setup(5);
  assert.equal(PROTECT_MIN_LEVEL, 6); assert.equal(catalogRules().protectMin, 6, 'máy chủ nhận cùng mức qua Đồng bộ dữ liệu');
  assert.ok(walletMessage({ message: 'FCO_PROTECTION_LEVEL' }).includes(`từ +${PROTECT_MIN_LEVEL}.`), 'thông báo của máy chủ ghi đúng mức');
  assert.throws(() => upgradeWithProtection(low.state, low.target.uid, [low.material.uid], script(0), true, { pct: 50 }), /từ \+6/);
  assert.throws(() => upgrade(low.state, low.target.uid, [low.material.uid], script(0), true, { protection: { pct: 50, cost: 1 } }), /từ \+6/);
  if (unpriced) { const u = setup(8, unpriced.id); assert.throws(() => upgradeWithProtection(u.state, u.target.uid, [u.material.uid], script(0), true, { pct: 50 }), /chưa có giá/); }
  const { target, material, state } = setup();
  const poor = { ...state, balance: protectionCost(target, 100)! - 1 };
  assert.throws(() => upgradeWithProtection(poor, target.uid, [material.uid], script(0), false, { pct: 100 }), /phí bảo vệ/);
});

test('Không chọn bảo vệ thì đập thẻ từ +8 với 0 BP vẫn được và không trừ gì', () => {
  const { target, material, state } = setup();
  const result = upgradeWithProtection({ ...state, balance: 0 }, target.uid, [material.uid], script(0), false, { pct: 0, patternRng: () => .5 });
  assert.equal(result.success, true); assert.equal(result.state.balance, 0);
  assert.throws(() => upgradeWithProtection({ ...state, balance: 0 }, target.uid, [material.uid], script(0), false, { pct: 100 }), /phí bảo vệ/);
});

test('Thẻ riêng sự kiện Tạo thẻ được bảo vệ miễn phí, thẻ thường vẫn trả phí (2026-12-27)', () => {
  const rules = catalogRules().protectPrices;
  assert.deepEqual(Object.keys(rules).map(Number).sort(), [...CUSTOM_CARD_IDS].sort());
  for (const id of CUSTOM_CARD_IDS) {
    assert.ok(rules[id].every(v => v === 0), `${id}`);
    for (let level = 6; level <= 15; level++) assert.equal(protectionCost({ ...makeCard(id), level }, 100), 0, `${id} +${level}`);
    assert.equal(protectionCost({ ...makeCard(id), level: 5 }, 100), null, 'dưới +6 vẫn không bảo vệ được');
  }
  const { state } = setup(), card = { ...makeCard(4917), level: 12 }, materials = Array.from({ length: 5 }, () => ({ ...makeCard(4917), level: 12 }));
  const result = upgradeWithProtection({ ...state, balance: 0, cards: [card, ...materials] }, card.uid, materials.map(m => m.uid), () => .9999, false, { pct: 100, patternRng: () => .5 });
  assert.equal(result.success, false); assert.equal(result.state.balance, 0);
});

test('Thẻ đặc biệt dưới 2 vạch thì không được bảo vệ; thẻ thường không đổi (2026-12-27)', () => {
  const { target, state } = setup(), card = { ...makeCard(4917), level: 12 };
  const on = setProtection(state, 100, true);
  assert.deepEqual([0, 20, 39.9, 40, 100].map(energy => activeProtection(on, card, energy)), [0, 0, 0, 100, 100]);
  assert.equal(activeProtection(on, target, 5), 100, 'thẻ thường: bao nhiêu vạch cũng bảo vệ được');
  const same = (n: number) => Array.from({ length: n }, () => ({ ...makeCard(4917), level: 12 })); // mỗi phôi ngang OVR = 1 vạch
  const hit = (n: number, pct: number) => { const mats = same(n); return upgradeWithProtection({ ...on, balance: 0, cards: [card, ...mats] }, card.uid, mats.map(m => m.uid), () => .9999, false, { pct, patternRng: () => .5 }); };
  assert.throws(() => hit(1, 100), /ít nhất 2 vạch/);
  assert.equal(hit(1, 0).success, false, 'vẫn đập được khi không bảo vệ');
  assert.equal(hit(2, 100).state.cards.find(c => c.uid === card.uid)!.level, 12, 'đủ 2 vạch: được bảo vệ, giữ cấp');
  assert.match(walletMessage({ message: 'FCO_PROTECT_BARS' }), /2 vạch/);
});
