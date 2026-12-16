import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// Người dùng 2026-12-16: file CSS chính lỗi tải (mạng chập / đúng lúc đẩy bản mới) → trang chữ trần. main.tsx kiểm tra --fco-css rồi tải lại CSS.
test('Khởi động: thiếu CSS chính thì tải lại file CSS, vẫn thiếu thì báo lỗi + Thử lại', () => {
  const main = readFileSync('src/main.tsx', 'utf8');
  const css = readFileSync('src/screen-lock.css', 'utf8');
  assert.match(css, /:root\{--fco-css:1\}/);
  const imports = [...main.matchAll(/^import '\.\/([\w-]+\.css)';/gm)].map(m => m[1]);
  assert.equal(imports.at(-1), 'screen-lock.css', 'screen-lock.css phải là file CSS nạp sau cùng');
  assert.match(main, /getPropertyValue\('--fco-css'\)/);
  assert.match(main, /url\.searchParams\.set\('r', String\(Date\.now\(\)\)\)/);
  assert.match(main, /try \{\r?\n    await ensureStyles\(\);/);
  assert.match(main, /throw new Error\('Không tải được giao diện game/);
});
