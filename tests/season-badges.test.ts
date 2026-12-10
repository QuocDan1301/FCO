import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { TIERS } from '../src/game.ts';

test('Mọi mùa đều có ảnh khung mùa cho nhãn cạnh tên cầu thủ', () => {
  const css = readFileSync('src/season-badges.css', 'utf8');
  // Ảnh huy hiệu đã đổi thì file có hậu tố -v<n> (đổi tên để người chơi không dính cache ảnh cũ; VERSIONS trong scripts/season-badges.py): EL = el-v3.
  // 2026-12-10 ép mọi huy hiệu về tỉ lệ 38×30 (76×60) → các mùa cắt từ ảnh gói / file riêng lên bản mới (el-v4 …).
  const versioned: Record<string, string> = { el: 'el-v4', eternal: 'eternal-v2', prime: 'prime-v2', tsubasa: 'tsubasa-v2', ch: 'ch-v2', up26: 'up26-v2', live: 'live-v2',
    naruto: 'naruto-v2', tkl: 'tkl-v2', ty26: 'ty26-v2', ml: 'ml-v2', my: 'my-v2', db: 'db-v2' };   // eternal-v2, prime-v2, el-v3 = WebP động (scripts/make-itm-badge.py)
  for (const tier of TIERS) {
    const name = versioned[tier] ?? tier;
    assert.ok(existsSync(`public/assets/seasons/${name}.webp`), `thiếu ảnh khung mùa ${tier}`);
    assert.ok(css.includes(`.season-tag-${tier}{--season-img:url(/assets/seasons/${name}.webp)}`), `thiếu luật CSS mùa ${tier}`);
  }
  assert.ok(!existsSync('public/assets/seasons/el.webp'), 'ảnh EL cũ đã được thay bằng el-v3');
  assert.ok(existsSync('scripts/season-badges/sheet.png'), 'bảng huy hiệu gốc phải còn để cắt khi thêm mùa mới');
  assert.match(readFileSync('src/squad.css', 'utf8'), /^@import '\.\/season-badges\.css';/, 'phải nạp trước các luật của squad.css');
});

// Người dùng 2026-12-10: "có khung không đều" (bảng Ý nghĩa các mùa thẻ) → mọi ảnh khung mùa cùng tỉ lệ ô bảng 38×30, hiện cùng cỡ trong ô 2,1 × 1,65em.
test('Mọi ảnh khung mùa cùng tỉ lệ 38 × 30 (WebP lưu 38×30 hoặc 76×60)', () => {
  const css = readFileSync('src/season-badges.css', 'utf8');
  const files = [...css.matchAll(/url\(\/assets\/seasons\/([\w-]+\.webp)\)/g)].map(m => m[1]);
  assert.equal(files.length, TIERS.length);
  for (const f of files) {
    const b = readFileSync(`public/assets/seasons/${f}`);
    // Kích thước canvas WebP: khối VP8X (ảnh động / có alpha) hoặc VP8L / VP8 (ảnh tĩnh).
    const kind = b.toString('ascii', 12, 16);
    const [w, h] = kind === 'VP8X' ? [1 + b.readUIntLE(24, 3), 1 + b.readUIntLE(27, 3)]
      : kind === 'VP8L' ? [1 + (b.readUInt32LE(21) & 0x3fff), 1 + ((b.readUInt32LE(21) >> 14) & 0x3fff)]
      : [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff];
    assert.ok((w === 38 && h === 30) || (w === 76 && h === 60), `${f}: ${w}×${h}`);
  }
});
