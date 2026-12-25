import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// Người dùng 2026-12-21: cầu thủ hệ thống không bán (hasSystemSale = false) không hiện ở Mua cầu thủ trong Nâng cấp thẻ.
// UpgradeMarket kéo theo file .css nên không dựng được trong node:test: kiểm mã nguồn.
test('Mua cầu thủ (Nâng cấp thẻ): danh sách chỉ gồm cầu thủ hệ thống có bán', () => {
  const src = readFileSync('src/UpgradeMarket.tsx', 'utf8');
  // 2026-12-22: lặp tới systemSaleMaxLevel (0 = không bán, nhóm 2 / 3 tới +4) thay cho hasSystemSale.
  assert.match(src, /for \(const p of players\) for \(let level = 1, top = Math\.min\(MAX_LEVEL, systemSaleMaxLevel\(p\.id\)\); level <= top;/);
});

// Người dùng 2026-12-25: ô giá tối đa mỗi thẻ nhận được số trên 100M (money() viết gọn "123M" làm số gõ tiếp bị đọc thành 1.233); số lượng mua gõ tay được.
test('Mua cầu thủ / Mua hàng loạt: ô nhập hiện đủ số, số lượng gõ tay được', () => {
  const bulk = readFileSync('src/UpgradeMarket.tsx', 'utf8'), order = readFileSync('src/BuyOrderDialog.tsx', 'utf8');
  assert.match(bulk, /value=\{fullMoney\(maxPrice\)\}/);
  assert.doesNotMatch(bulk + order, /<input[^>]*value=\{money\(/);
  assert.match(order, /<input aria-label="Số lượng mua"/);
});
