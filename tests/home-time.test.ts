import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { isHomeNight, msToHomeSwitch } from '../src/home-time.ts';

// Người dùng 2026-12-09: "từ 18h đến 5h59 thì sẽ dùng ảnh nền cảnh ban đêm này, từ 6h đến 17h59 sẽ dùng ảnh nền cảnh ban ngày".
const at = (h: number, m = 0, s = 0) => new Date(2026, 11, 9, h, m, s);

test('nền trang chủ: 18:00–05:59 là đêm, 06:00–17:59 là ngày', () => {
  for (const [h, m] of [[18, 0], [19, 30], [23, 59], [0, 0], [3, 15], [5, 59]]) assert.equal(isHomeNight(at(h, m)), true, `${h}:${m}`);
  for (const [h, m] of [[6, 0], [9, 0], [12, 0], [17, 59]]) assert.equal(isHomeNight(at(h, m)), false, `${h}:${m}`);
});

test('hẹn giờ đổi nền rơi đúng mốc 06:00 / 18:00 kế tiếp', () => {
  const H = 3_600_000;
  assert.equal(msToHomeSwitch(at(17, 59, 30)), 30_000);
  assert.equal(msToHomeSwitch(at(6)), 12 * H);
  assert.equal(msToHomeSwitch(at(18)), 12 * H);          // 18:00 hôm nay → 06:00 hôm sau
  assert.equal(msToHomeSwitch(at(23, 30)), 6.5 * H);
  assert.equal(msToHomeSwitch(at(5, 59, 59)), 1000);
  // Sau khi hẹn giờ chạy (đúng mốc) thì trạng thái phải đổi.
  for (const d of [at(5, 59, 59), at(17, 59, 59), at(2), at(10), at(20)]) assert.notEqual(isHomeNight(new Date(d.getTime() + msToHomeSwitch(d))), isHomeNight(d));
});

test('trang chủ gắn ảnh ngày / đêm và tự đổi khi đang mở', () => {
  const css = readFileSync('src/home.css', 'utf8'), app = readFileSync('src/App.tsx', 'utf8'), hook = readFileSync('src/home-time.ts', 'utf8');
  assert.match(css, /\.view-packs \.stadium\{[^}]*url\(\/assets\/home-kame-bg\.webp\)/);
  assert.match(css, /\.view-packs \.stadium\.night\{[^}]*url\(\/assets\/home-kame-night-bg\.webp\)/);
  assert.ok(existsSync('public/assets/home-kame-bg.webp') && existsSync('public/assets/home-kame-night-bg.webp'));
  assert.match(app, /<Stadium reduced=\{save\.reduced\} night=\{homeNight\}\/>/);
  assert.match(app, /const homeNight = useHomeNight\(\);/);
  assert.match(hook, /setTimeout\(sync, msToHomeSwitch\(\) \+ 1000\)/);
  assert.match(hook, /visibilitychange/);
});
