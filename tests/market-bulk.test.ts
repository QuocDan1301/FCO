import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { MAX_OPEN_BUY, SERVER_BULK, buyInChunks, buyLimit } from '../src/market-bulk.ts';

// Người dùng 2026-12-30: bỏ giới hạn 10 cầu thủ khi mua nhanh; số lượng theo chỗ trống của kho.
test('Mua nhiều cầu thủ: số lượng tối đa theo chỗ trống của kho', () => {
  assert.equal(buyLimit(500, 0, true), 500);
  assert.equal(buyLimit(Infinity, 0, true), 500);
  assert.equal(buyLimit(37, 0, true), 37);
  assert.equal(buyLimit(0, 0, true), 1);
  assert.equal(buyLimit(300, 120, false), 180, 'thẻ chờ nhận cũng chiếm chỗ');
  assert.equal(buyLimit(0, 40, false), 10, 'kho đầy vẫn mua được như trước');
});
test('Mua nhiều cầu thủ: chia lệnh theo mức máy chủ nhận', async () => {
  const sent: number[] = [];
  assert.deepEqual(await buyInChunks(250, async n => { sent.push(n); return { bought: n, spent: n * 2 }; }), { bought: 250, spent: 500, error: '' });
  assert.deepEqual(sent, [100, 100, 50]);
});
test('Mua nhiều cầu thủ: dừng khi hết người bán hoặc lỗi, giữ phần đã mua', async () => {
  let calls = 0;
  assert.deepEqual(await buyInChunks(300, async () => ({ bought: ++calls === 1 ? 100 : 20, spent: 1 })), { bought: 120, spent: 2, error: '' });
  assert.equal(calls, 2);
  calls = 0;
  assert.deepEqual(await buyInChunks(300, async n => { if (++calls === 2) throw new Error('mất mạng'); return { bought: n, spent: 5 }; }), { bought: 100, spent: 5, error: 'mất mạng' });
});
test('Mua nhiều cầu thủ: khớp giới hạn trên máy chủ, hai màn mua không còn số cố định', () => {
  assert.match(readFileSync('supabase/migrations/202611280002_fco_mkt_bulk_buy_100.sql', 'utf8'), new RegExp(`'p_count > ${SERVER_BULK} '`));
  assert.match(readFileSync('supabase/migrations/202611180011_fco_market_sell_500.sql', 'utf8'), new RegExp(`'maxOpenBuy', ${MAX_OPEN_BUY}\\)`));
  assert.doesNotMatch(readFileSync('src/BuyOrderDialog.tsx', 'utf8') + readFileSync('src/UpgradeMarket.tsx', 'utf8'), /MAX_COUNT|MAX_BULK/);
});
