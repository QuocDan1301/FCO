import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { allPacks, defaultPacks } from '../src/game.ts';
import { packThumb } from '../src/PackImage.tsx';

// Lỗi 2026-12-17 "vào sự kiện Bi Lắc bị văng trên iPhone": trang hiện ~106 ảnh gói cùng lúc, ảnh gốc tới 1696 × 2528 px (~770 MB RAM).
// Ô quà (PackImage) dùng bản thu nhỏ public/assets/thumb/… do scripts/pack_thumb.py tạo. Gói mới / ảnh mới: chạy `python scripts/pack_thumb.py`
// (trang quản trị gói và compose-pack.py / compose-voucher.py tự tạo khi ghép ảnh).
const THUMB_W = 320;

// Bề ngang ảnh WebP đọc từ phần đầu tệp (VP8 / VP8L / VP8X).
const webpWidth = (b: Buffer) => {
  assert.equal(b.toString('ascii', 0, 4), 'RIFF'); assert.equal(b.toString('ascii', 8, 12), 'WEBP');
  const chunk = b.toString('ascii', 12, 16);
  if (chunk === 'VP8X') return 1 + b.readUIntLE(24, 3);
  if (chunk === 'VP8 ') return b.readUInt16LE(26) & 0x3fff;
  if (chunk === 'VP8L') return 1 + (b.readUInt32LE(21) & 0x3fff);
  throw new Error('WebP lạ: ' + chunk);
};

test('Ảnh gói thu nhỏ: đường dẫn bản nhỏ đúng, không áp lại cho bản nhỏ / data URL', () => {
  assert.equal(packThumb('/assets/custom/bl-n-1-back.webp'), '/assets/thumb/custom/bl-n-1-back.webp');
  assert.equal(packThumb('/FCO/assets/el-back.webp'), '/FCO/assets/thumb/el-back.webp');
  assert.equal(packThumb('/assets/bdo-back.png'), '/assets/thumb/bdo-back.webp');
  assert.equal(packThumb('/assets/thumb/el-back.webp'), '/assets/thumb/el-back.webp');
  assert.equal(packThumb('/assets/custom/x-back.webp?v=1'), '/assets/custom/x-back.webp?v=1', 'ảnh xem thử ở trang quản trị giữ nguyên');
  assert.equal(packThumb('data:image/webp;base64,AAAA'), 'data:image/webp;base64,AAAA');
});

test('Ảnh gói thu nhỏ: mọi gói có ảnh đều có bản nhỏ ≤ 320 px (thiếu thì chạy python scripts/pack_thumb.py)', () => {
  const backs = new Set([...defaultPacks, ...allPacks].map(p => p.back).filter((b): b is string => !!b && b.startsWith('/assets/')));
  assert.ok(backs.size > 100, 'đọc được danh sách ảnh gói');
  const missing: string[] = [];
  for (const back of backs) {
    const thumb = `public${packThumb(back)}`;
    if (!existsSync(thumb)) { missing.push(back); continue; }
    assert.ok(webpWidth(readFileSync(thumb)) <= THUMB_W, `${thumb} rộng quá ${THUMB_W} px`);
  }
  assert.deepEqual(missing, [], 'thiếu bản nhỏ — chạy: python scripts/pack_thumb.py');
});

test('Ảnh gói thu nhỏ: PackImage dùng bản nhỏ, lỗi thì quay về ảnh gốc; ghép ảnh tự tạo bản nhỏ', () => {
  const src = readFileSync('src/PackImage.tsx', 'utf8');
  assert.match(src, /src=\{packThumb\(back\)\}/);
  assert.match(src, /onError=\{event => \{ const img = event\.currentTarget; if \(!img\.dataset\.full\) \{ img\.dataset\.full = '1'; img\.src = back; \} \}\}/);
  for (const f of ['scripts/compose-pack.py', 'scripts/compose-voucher.py']) assert.match(readFileSync(f, 'utf8'), /from pack_thumb import make_thumb/, f);
  assert.match(readFileSync('scripts/pack_thumb.py', 'utf8'), /THUMB_W = 320/);
});
