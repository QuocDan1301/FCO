import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { TIERS } from '../src/game.ts';

test('Mọi mùa đều có ảnh khung mùa cho nhãn cạnh tên cầu thủ', () => {
  const css = readFileSync('src/season-badges.css', 'utf8');
  // Ảnh huy hiệu đã đổi thì file có hậu tố -v<n> (đổi tên để người chơi không dính cache ảnh cũ; VERSIONS trong scripts/season-badges.py): EL = el-v3.
  const versioned: Record<string, string> = { el: 'el-v3', eternal: 'eternal-v2', prime: 'prime-v2' };   // eternal-v2, prime-v2, el-v3 = WebP động (scripts/make-itm-badge.py)
  for (const tier of TIERS) {
    const name = versioned[tier] ?? tier;
    assert.ok(existsSync(`public/assets/seasons/${name}.webp`), `thiếu ảnh khung mùa ${tier}`);
    assert.ok(css.includes(`.season-tag-${tier}{--season-img:url(/assets/seasons/${name}.webp)}`), `thiếu luật CSS mùa ${tier}`);
  }
  assert.ok(!existsSync('public/assets/seasons/el.webp'), 'ảnh EL cũ đã được thay bằng el-v3');
  assert.ok(existsSync('scripts/season-badges/sheet.png'), 'bảng huy hiệu gốc phải còn để cắt khi thêm mùa mới');
  assert.match(readFileSync('src/squad.css', 'utf8'), /^@import '\.\/season-badges\.css';/, 'phải nạp trước các luật của squad.css');
});
