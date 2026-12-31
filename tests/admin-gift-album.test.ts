import test from 'node:test';
import assert from 'node:assert/strict';
import { applyAdminGifts, giftRewardText } from '../src/gift-codes.ts';
import { initialSave } from '../src/game.ts';

// Admin tặng pack Sổ sưu tầm (người dùng 2026-12-31): máy chủ đã cộng vào sổ, game chỉ ghi lịch sử.
test('Quà pack Sổ sưu tầm: có câu hiển thị, không cộng vào kho gói / BP', () => {
  assert.equal(giftRewardText({ album: 1500 }), '1.500 pack Sổ sưu tầm');
  const save = initialSave();
  const result = applyAdminGifts(save, [{ id: 7, rewards: [{ album: 5 }] as never, note: 'Đền bù', time: 0 }]);
  assert.deepEqual(result.ids, [7]);
  assert.deepEqual(result.texts, ['5 pack Sổ sưu tầm']);
  assert.equal(result.state.balance, save.balance);
  assert.equal(result.state.history[0].detail, 'Nhận 5 pack Sổ sưu tầm · Đền bù');
});
