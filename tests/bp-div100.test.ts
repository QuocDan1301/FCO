import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { GROUP_BASE_PRICE, LIVE_BASE_PRICE, PRICE_CAP } from '../src/group-price.ts';
import { GOAT_PRIZES } from '../src/goat-play.ts';

// Người dùng 2026-12-24: "thay đổi giảm 32 lần lên giảm 100 lần", "giảm mọi thứ trừ bp trong sự kiện".
// Máy chủ chạy thật (so mọi bảng / hàm quà trước và sau): supabase/tests/fco-bp-div100.pglite.mjs.
const sql = readFileSync('supabase/migrations/202612240015_fco_bp_div100.sql', 'utf8');

test('Giảm 100 lần: giá gốc 2.000 / 4.000 / 6.000 → 20 / 40 / 60, LIVE và trần giá hạ cùng tỉ lệ 32/100', () => {
  assert.deepEqual(GROUP_BASE_PRICE, { 1: 20, 2: 40, 3: 60 });
  assert.equal(LIVE_BASE_PRICE, 1000 * .32); assert.equal(PRICE_CAP, 8e15 * .32);
});

test('Giảm 100 lần: máy chủ chỉ chạy một lần, không đụng quà sự kiện', () => {
  assert.match(sql, /where key = 'div32'/, 'phải chạy chia 32 trước'); assert.match(sql, /k constant numeric := 0\.32;/);
  assert.match(sql, /if exists \(select 1 from public\.fco_bp_rescales where key = 'div100'\)/);
  const code = sql.split('\n').filter(l => !l.trim().startsWith('--')).join('\n');
  assert.doesNotMatch(code, /fco_goat|fco_tcss_data|fco_tcdc_data|fco_bilac|fco_vqtg|fco_ctp|fco_dcss|fco_tcss_race/);
  assert.deepEqual(GOAT_PRIZES.map(p => p && 'bp' in p ? p.bp : 0).filter(Boolean), [468_750_000, 468_750_000, 468_750_000, 468_750_000, 31_250_000_000]);
});
