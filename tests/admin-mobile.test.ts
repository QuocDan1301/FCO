// Trang Quản trị trên điện thoại + cài về máy (người dùng 2026-12-25).
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import test from 'node:test';
import { installWay } from '../src/standalone/install';

const read = (p: string) => readFileSync(p, 'utf8');
const manifest = JSON.parse(read('public/quan-tri.webmanifest')) as { id: string; start_url: string; scope: string; display: string; icons: { src: string; sizes: string; purpose: string }[]; shortcuts: { url: string }[] };
const tabs = [...read('src/standalone/AdminApp.tsx').match(/const TABS[^=]*= \[([^\]]+)\]/)![1].matchAll(/'([a-z]+)'/g)].map(m => m[1]);

test('ứng dụng Quản trị tách khỏi ứng dụng game', () => {
  const game = JSON.parse(read('public/manifest.webmanifest')) as { id?: string; start_url: string };
  assert.notEqual(manifest.id, game.id); assert.notEqual(manifest.start_url, game.start_url);
  assert.equal(manifest.start_url, './quan-tri'); assert.equal(manifest.scope, './quan-tri'); assert.equal(manifest.display, 'standalone');
  const html = read('quan-tri.html');
  assert.match(html, /rel="manifest" href="\/quan-tri\.webmanifest"/); assert.match(html, /viewport-fit=cover/); assert.match(html, /apple-touch-icon/);
});

test('icon Quản trị đúng kích thước, có maskable', () => {
  for (const icon of manifest.icons) { const png = readFileSync(`public/${icon.src.replace(/^\.\//, '')}`); assert.equal(`${png.readUInt32BE(16)}x${png.readUInt32BE(20)}`, icon.sizes, icon.src); }
  assert.ok(manifest.icons.some(i => i.purpose === 'maskable'));
  assert.ok(existsSync('public/icons/admin-192.png'));
});

test('lối tắt và thanh mục dưới đều trỏ tới mục có thật', () => {
  const quick = [...read('src/AdminPanel.tsx').match(/const QUICK[^=]*= \[(.+)\];/)![1].matchAll(/id: '([a-z]+)'/g)].map(m => m[1]);
  assert.equal(quick.length, 4);
  for (const id of [...quick, ...manifest.shortcuts.map(s => s.url.split('#')[1])]) assert.ok(tabs.includes(id), id);
});

test('chọn đúng cách cài theo máy', () => {
  const iphone = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile Safari/604.1';
  const android = 'Mozilla/5.0 (Linux; Android 15) AppleWebKit/537.36 Chrome/140.0 Mobile Safari/537.36';
  assert.equal(installWay(iphone, 5, false, false), 'ios');
  assert.equal(installWay(iphone.replace('Version/18.0', 'CriOS/140.0'), 5, false, false), 'ios-other');
  assert.equal(installWay('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Version/18.0 Safari/605.1.15', 5, false, false), 'ios');
  assert.equal(installWay(`${iphone} Zalo iOS/500`, 5, false, false), 'in-app');
  assert.equal(installWay(android, 5, false, true), 'prompt');
  assert.equal(installWay(android, 5, false, false), 'manual');
  assert.equal(installWay(iphone, 5, true, false), 'done');
});

test('không đồng bộ dữ liệu khi trang đang chạy bản cũ', () => {
  assert.match(read('src/InventoryAdmin.tsx'), /checkForUpdate\(\)/); assert.match(read('src/GuardPanel.tsx'), /await api\.stale\(\)/);
});
