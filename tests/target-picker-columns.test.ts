import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

// 2026-12-22: .tp-row trong daily-gift.css (lịch sử đơn nạp cũ) đè lưới của danh sách "Chọn cầu thủ" ở màn đập thẻ → cột lệch.
test('Danh sách chọn cầu thủ đập thẻ: hàng và tiêu đề chung một lưới cột, không file CSS nào đổi .tp-row sang dạng khác', () => {
  for (const f of readdirSync('src').filter(f => f.endsWith('.css'))) {
    const css = readFileSync(`src/${f}`, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
    for (const [, sel, body] of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
      if (!/\.tp-row(?![\w-])/.test(sel)) continue;
      assert.doesNotMatch(body, /display\s*:\s*(?!grid)/, `${f}: ${sel.trim()}`);
      if (body.includes('grid-template-columns')) assert.match(sel, /\.tp-columns/, `${f}: đổi cột phải đổi cả tiêu đề`);
    }
  }
});
