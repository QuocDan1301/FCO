import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { goldSlotOpen, goldSlotsFor } from '../src/gold-traits.ts';

// Tự chọn CSA vàng thêm trong Thông tin cầu thủ (2026-11-24). PlayerDetail kéo theo file .css nên không dựng được trong node:test: kiểm mã nguồn + luật mở ô.
test('Thông tin cầu thủ: ô CSA vàng thêm bấm được (cần onGold và đúng cấp thật của thẻ), mở bảng chọn thay danh sách thông tin', () => {
  const src = readFileSync('src/PlayerDetail.tsx', 'utf8'), app = readFileSync('src/App.tsx', 'utf8');
  assert.match(src, /const canPickGold = !!onGold && level === owned\.level && !other;/);
  // 2026-12-21: dòng "HLV đào tạo đặc điểm bổ sung" để trống (dành cho chức năng khác) — không còn ô +7 / +11 ở đó.
  assert.match(src, /<dt>HLV đào tạo đặc điểm bổ sung<\/dt><dd\/><\/div>/);
  assert.match(src, /canPickGold && goldOpen \? <div className="pd-goldx-view"[\s\S]*<GoldExtraPicker key=\{goldOpen\} card=\{owned\} player=\{p\} only=\{goldOpen\} onChoose=\{onGold!\}\/>/, 'mỗi ô vàng mở bảng chọn riêng của ô đó');
  // 2026-12-21: ô vàng dòng Chỉ số ẩn mới bấm được khi mùa thẻ có ô vàng đã mở (thường từ +11), chưa mở thì hiện ổ khóa vàng.
  // Mỗi ô CSA vàng thêm của mùa thẻ một ô (đã chọn / "+" / ổ khóa), 2026-12-21.
  assert.match(src, /const goldCells = goldSlotsFor\(p\.tier\)\.map\(slot => \(\{ slot, open: canPickGold && goldSlotOpen\(p\.tier, owned\.level, slot\), id: owned\.gold\?\.\[slot\] \}\)\);/);
  assert.match(src, /\{goldCells\.map\([\s\S]*?className="pd-slot-btn" aria-expanded=\{goldOpen === slot\}[\s\S]*?setGoldOpen\(o => o === slot \? null : slot\)/, 'ô vàng ở dòng Chỉ số ẩn mới bấm được');
  assert.match(app, /<PlayerDetail [^\n]*onGold=\{\(slot, trait\) => chooseGold\(detail\.uid, slot, trait\)\}/);
});

test('Luật ô CSA vàng thêm: ICON TM / PRIME / PRM / EL có ô 7 và 11 (EL thêm ô 5), mùa khác chỉ ô 11; mở theo cấp thẻ', () => {
  assert.deepEqual(goldSlotsFor('el'), ['5', '7', '11', '14']);
  assert.equal(goldSlotOpen('el', 7, '7'), true); assert.equal(goldSlotOpen('el', 6, '7'), false);
  assert.equal(goldSlotOpen('el', 10, '11'), false); assert.equal(goldSlotOpen('el', 11, '11'), true);
  assert.deepEqual(goldSlotsFor('uc'), ['11', '14']);
  assert.equal(goldSlotOpen('uc', 11, '7'), false, 'mùa thường không có ô 7');
});