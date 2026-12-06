import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { INVENTORY_CARD_CAP, makeCard } from '../src/game.ts';
import type { Save } from '../src/game.ts';
import { initialSave } from './stocked-save.ts';
import { addToSquad, getLineups, inventoryCount, membersOf, selectLineup, SQUAD_LIMIT } from '../src/squad.ts';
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
