import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PRICE_EPOCH, PRICE_PERIOD_HOURS, pricePeriod } from '../src/market.ts';

// Người dùng 2026-12-24: "khi reset các lệnh mua sẽ được hoàn lại". Máy chủ chạy thật: supabase/tests/fco-mkt-buys-expire.pglite.mjs.
const sql = readFileSync('supabase/migrations/202612240025_fco_mkt_buys_expire.sql', 'utf8');
test('Lệnh đặt mua chưa khớp tự hoàn BP mỗi kỳ giá', () => {
  assert.equal(PRICE_PERIOD_HOURS, 2);
  assert.equal(PRICE_EPOCH, 1794157200000, 'mốc dùng trong bài test máy chủ');
  assert.equal(pricePeriod(Date.UTC(2026, 11, 24, 7)) - pricePeriod(Date.UTC(2026, 11, 24, 7) - 1), 1, 'kỳ mới bắt đầu đúng 14:00 VN');
  assert.match(sql, /select user_id, price, 'refund', id/, 'trả đúng số BP đang giữ');
  assert.match(sql, /side = 'buy' and created_at < since/);
});
test('Chữ trong game không còn ghi lệnh mua không hết hạn', () => {
  for (const f of ['BuyOrderDialog.tsx', 'MarketOrders.tsx', 'App.tsx']) assert.doesNotMatch(readFileSync(`src/${f}`, 'utf8'), /không hết hạn/, f);
  assert.match(readFileSync('src/BuyOrderDialog.tsx', 'utf8'), /`Chưa ai bán giá này[^`']*\$\{PRICE_PERIOD_HOURS\} giờ[^`']*`/, 'phải là chuỗi mẫu để hiện số giờ');
});
