import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { SELL_BAND_PERCENT } from '../src/market.ts';

// Người dùng 2026-12-24: "tiền đặt mua cầu thủ cũng không theo giá mới". Máy chủ chạy thật: supabase/tests/fco-mkt-stale-buys.pglite.mjs.
const sql = readFileSync('supabase/migrations/202612240014_fco_mkt_stale_buys.sql', 'utf8');

test('Lệnh đặt mua lệch giá mới: tự huỷ và trả đủ BP sau mỗi lần Đồng bộ dữ liệu', () => {
  assert.equal(SELL_BAND_PERCENT, 10);
  assert.match(sql, /'sellBand'\)::double precision, 10\) \+ 2/, 'rộng hơn khung đặt giá để dao động không làm huỷ lệnh');
  assert.match(sql, /select user_id, price, 'refund', id/, 'trả đúng số BP đang giữ');
  assert.match(sql, /perform public\.fco_mkt_price_check\(\);/);
  assert.match(sql, /o\.side = 'buy'/); assert.doesNotMatch(sql, /side = 'sell'/, 'không đụng lệnh bán');
  assert.match(sql, /Chạy SAU 202612240013_fco_squad_board_refresh\.sql/);
});
