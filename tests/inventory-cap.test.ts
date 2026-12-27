import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { getPackStock, INVENTORY_CARD_CAP, isPackAvailable, makeCard, MAX_INVENTORY_OPEN, openSelectedPacks, packs } from '../src/game.ts';
import type { Save } from '../src/game.ts';
import { initialSave } from './stocked-save.ts';
import { addToSquad, getLineups, inventoryCount, inventoryRoom, membersOf, openableCount, selectLineup, SQUAD_LIMIT } from '../src/squad.ts';
import { walletMessage } from '../src/wallet-state.ts';

// Giới hạn kho 500 không tính bộ đội hình đang dùng (người dùng 2026-12-05: bán hết kho mà mở 500 gói vẫn báo đầy; chọn cách B).
test('Kho 500 không tính đội hình đang dùng: game đếm như máy chủ (202612050002)', () => {
  const base = initialSave();
  let state: Save = { ...base, cards: [...base.cards, ...[10, 11, 12, 13, 14].map(id => makeCard(id))] };
  const extra = state.cards.slice(-5);
  for (const c of extra.slice(0, 3)) state = addToSquad(state, c.uid);
  const team = new Set(membersOf(getLineups(state).sets[getLineups(state).active]));
  const inTeam = state.cards.filter(c => team.has(c.uid)).length;
  assert.ok(inTeam >= 3, 'cầu thủ vừa đăng ký nằm trong bộ đang dùng');
  assert.equal(inventoryCount(state), state.cards.length - inTeam);
  // Bộ khác (chưa có ai) đang dùng → mọi thẻ tính vào kho.
  const other = selectLineup(state, (getLineups(state).active + 1) % getLineups(state).sets.length);
  assert.equal(inventoryCount(other), other.cards.length - other.cards.filter(c => new Set(membersOf(getLineups(other).sets[getLineups(other).active])).has(c.uid)).length);
  assert.ok(inventoryCount(other) >= inventoryCount(state));
});

test('Máy chủ dùng đúng giới hạn 500 và trừ tối đa SQUAD_LIMIT người đội hình; lời báo đầy kho nói rõ', () => {
  const sql = readFileSync('supabase/migrations/202612060007_fco_squad_limit_50.sql', 'utf8');   // 50 người từ 2026-12-06 (trước 202612050002, 28)
  assert.match(sql, new RegExp(`least\\(${SQUAD_LIMIT},`), `máy chủ trừ tối đa ${SQUAD_LIMIT}`);
  assert.match(readFileSync('supabase/migrations/202612050002_fco_inventory_cap_lineup.sql', 'utf8'), new RegExp(`fco_inv_lineup_count\\(new\\.data\\) <= ${INVENTORY_CARD_CAP}`), `máy chủ giới hạn ${INVENTORY_CARD_CAP}`);
  assert.match(walletMessage(new Error('FCO_INVENTORY_FULL')), /không tính đội hình đang dùng/);
});

// Người dùng 2026-12-26: mở nhiều thẻ thì số tối đa dựa vào số lượng kho trống.
test('Mở nhiều thẻ: tối đa theo chỗ trống của kho, phiếu giảm thuế không chiếm chỗ, tài khoản miễn giới hạn mở như cũ', () => {
  const base = initialSave(), at = (n: number): Save => ({ ...base, squad: [], lineups: undefined, cards: Array.from({ length: n }, () => makeCard(10)) } as Save);
  assert.deepEqual([0, 420, 500, 510].map(n => inventoryRoom(at(n), false)), [500, 80, 0, 0]);
  assert.equal(inventoryRoom(at(420), true), Infinity); assert.equal(inventoryRoom(at(510)), Infinity, 'chưa biết mà kho đã vượt 500: để máy chủ quyết định'); assert.equal(inventoryRoom(at(420)), 80);
  assert.equal(openableCount([{ stock: 300 }, { stock: 300 }], 80, MAX_INVENTORY_OPEN), 80);
  assert.equal(openableCount([{ stock: 300 }, { stock: 300 }], Infinity, MAX_INVENTORY_OPEN), 500);
  assert.equal(openableCount([{ stock: 40, voucher: 10 }, { stock: 5 }], 2, MAX_INVENTORY_OPEN), 42);
  assert.equal(openableCount([{ stock: 5 }], 0, MAX_INVENTORY_OPEN), 0);
  const list = packs.filter(p => isPackAvailable(p) && !p.choose && !p.voucher).slice(0, 2), start = { ...at(420), unopened: Object.fromEntries(list.map(p => [p.id, 60])) };
  const opened = openSelectedPacks(start, list, undefined, inventoryRoom(start, false));
  assert.equal(opened.cards.length, 80); assert.equal(opened.state.cards.length, INVENTORY_CARD_CAP);
  assert.deepEqual(list.map(p => getPackStock(opened.state, p)), [0, 40]);
  assert.match(readFileSync('supabase/migrations/202612260005_fco_inv_open_room.sql', 'utf8'), new RegExp(`greatest\\(0, ${INVENTORY_CARD_CAP} - `));
});
