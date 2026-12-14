import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// Màn loá trắng khi đập thẻ ở vài máy (2026-12-14): máy bật Giảm chuyển động thì upgrade-confirm.css tắt mọi hoạt cảnh trong .uc-screen.
// Lớp chỉ được làm mờ dần bằng hoạt cảnh (.uc-flash) phải trong suốt sẵn, nếu không sẽ phủ trắng cả màn mãi.
const css = readFileSync(new URL('../src/upgrade-confirm.css', import.meta.url), 'utf8');

test('màn đập: giảm chuyển động tắt hoạt cảnh trong .uc-screen', () => {
  assert.match(css, /prefers-reduced-motion:reduce\)\{\.uc-screen,\.uc-screen \*\{animation:none!important\}/);
});

test('màn đập: lớp chớp sáng .uc-flash trong suốt khi không có hoạt cảnh', () => {
  const rule = css.match(/^\.uc-flash\{([^}]*)\}/m);
  assert.ok(rule, 'thiếu quy tắc .uc-flash');
  assert.match(rule[1], /(^|;)opacity:0(;|$)/);
  assert.match(rule[1], /animation:uc-flash /);
});