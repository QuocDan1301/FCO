import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const manifest = JSON.parse(readFileSync('public/manifest.webmanifest', 'utf8')) as {
  start_url: string; scope: string; display: string;
  icons: { src: string; sizes: string; purpose: string }[];
};

test('manifest dùng đường dẫn tương đối để cài được dưới base /FCO/', () => {
  assert.equal(manifest.start_url, './');
  assert.equal(manifest.scope, './');
  assert.equal(manifest.display, 'standalone');
  for (const icon of manifest.icons) assert.ok(!icon.src.startsWith('/'), icon.src);
});

test('icon có đúng kích thước đã khai và đủ loại maskable để cài trên máy', () => {
  for (const icon of manifest.icons) {
    const png = readFileSync(`public/${icon.src}`);
    assert.equal(`${png.readUInt32BE(16)}x${png.readUInt32BE(20)}`, icon.sizes, icon.src);
  }
  assert.ok(manifest.icons.some(icon => icon.purpose === 'maskable'));
  for (const size of ['192x192', '512x512']) assert.ok(manifest.icons.some(icon => icon.sizes === size && icon.purpose === 'any'), size);
});

test('trang chính khai báo manifest, bản mothe.html thì bỏ', () => {
  assert.match(readFileSync('index.html', 'utf8'), /<link rel="manifest" href="\/manifest\.webmanifest"/);
  assert.match(readFileSync('scripts/standalone.mjs', 'utf8'), /manifest\|apple-touch-icon/);
});

test('Trang chính cũ gọi file mã đã xoá sau khi cập nhật (người dùng 2026-12-15): tự tải lại 1 lần bằng địa chỉ mới, lỗi tiếp thì hiện Thử lại', () => {
  const html = readFileSync('index.html', 'utf8');
  const script = html.match(/<script id="stale-reload">([^]*?)<\/script>/)?.[1] ?? '';
  assert.ok(html.indexOf('<script id="stale-reload">') < html.indexOf('</head>'), 'nằm trong <head>, đăng ký trước khi Vite chèn thẻ script mã game');
  assert.match(script, /addEventListener\("error", [^]*?, true\)/, 'bắt lỗi tải file (pha capture)');
  assert.match(script, /url\.indexOf\("\/assets\/"\) < 0/);
  assert.match(script, /Date\.now\(\) - last < 60000\) return false/, 'không lặp tải lại mãi');
  assert.match(script, /searchParams\.set\("v"/);
  assert.match(script, /searchParams\.delete\("v"\)/, 'xoá ?v= khỏi địa chỉ sau khi tải lại');
  assert.match(script, /vite:preloadError/);
  assert.match(html, /id="boot-retry"[^>]*onclick="location\.replace\(window\.__fcoFreshUrl/);
});
