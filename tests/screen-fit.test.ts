import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// Chạy đúng đoạn script trong index.html với môi trường giả lập; trả về nội dung thẻ viewport và tỉ lệ thu nhỏ.
const script = /<script id="screen-fit">([\s\S]*?)<\/script>/.exec(readFileSync('index.html', 'utf8'))?.[1] ?? '';
const initial = 'width=device-width';
function run({ coarse, screenW, screenH, innerW, innerH, landscape, focused = false }: { coarse: boolean; screenW: number; screenH: number; innerW: number; innerH: number; landscape: boolean; focused?: boolean }) {
  let content = initial;
  const classes = new Set<string>();
  const listeners: Record<string, () => void> = {};
  const win: Record<string, unknown> = { innerWidth: innerW, innerHeight: innerH, addEventListener: (type: string, fn: () => void) => { listeners[type] = fn; } };
  const vars: Record<string, string> = {};
  const documentElement = { classList: { toggle: (name: string, on: boolean) => { if (on) classes.add(name); else classes.delete(name); } }, style: { setProperty: (k: string, v: string) => { vars[k] = v; } } };
  const doc = { documentElement, querySelector: () => ({ setAttribute: (_: string, value: string) => { content = value; } }), activeElement: focused ? { tagName: 'INPUT' } : { tagName: 'BODY' } };
  const matchMedia = (query: string) => ({ matches: query.includes('orientation') ? landscape : coarse });
  new Function('window', 'document', 'screen', 'matchMedia', script)(win, doc, { width: screenW, height: screenH }, matchMedia);
  return { get content() { return content; }, scale: win.__FCO_FIT_SCALE as number | undefined, listeners, win, classes, vars };
}

test('Máy tính giữ nguyên khung hiển thị', () => {
  const { content, scale } = run({ coarse: false, screenW: 1920, screenH: 1080, innerW: 1536, innerH: 826, landscape: true });
  assert.equal(content, initial);
  assert.equal(scale, undefined);
});

test('Điện thoại cầm ngang dùng đúng khung PC: cao 826, thu nhỏ vừa màn', () => {
  const { content, scale, vars } = run({ coarse: true, screenW: 390, screenH: 844, innerW: 844, innerH: 340, landscape: true });
  const width = Number(/width=(\d+)/.exec(content)?.[1]);
  assert.ok(width >= 1536 && Math.abs(width - 826 * 844 / 340) <= 10, `width = ${width}`);
  assert.ok(Math.abs(scale! - 844 / width) < .001);
  assert.match(content, new RegExp(`initial-scale=${scale!.toFixed(4)}, minimum-scale=${scale!.toFixed(4)}, maximum-scale=${scale!.toFixed(4)}`));
  assert.match(content, /viewport-fit=cover/);
  // Trang thu nhỏ → CSS nhân env(safe-area-inset-*) với --fit-inv = 1 / scale để chừa đủ vạch Home / tai thỏ thật.
  assert.equal(vars['--fit-inv'], (1 / scale!).toFixed(4));
});

test('Không còn lớp fit-phone riêng cho điện thoại', () => {
  assert.ok(!run({ coarse: true, screenW: 390, screenH: 844, innerW: 844, innerH: 340, landscape: true }).classes.has('fit-phone'));
});

test('Máy bảng tỉ lệ 4:3 dùng đúng bề ngang PC', () => {
  const { content, scale } = run({ coarse: true, screenW: 768, screenH: 1024, innerW: 1024, innerH: 768, landscape: true });
  assert.match(content, /^width=1536,/);
  assert.ok(Math.abs(scale! - 1024 / 1536) < .001);
});

test('Điện thoại màn ít dài hơn vẫn đủ bề ngang PC 1536', () => {
  const { content } = run({ coarse: true, screenW: 375, screenH: 667, innerW: 667, innerH: 375, landscape: true });
  assert.match(content, /^width=1536,/);
});

test('Điện thoại cầm dọc giữ khung thường để màn yêu cầu xoay ngang đọc được', () => {
  const { content, scale } = run({ coarse: true, screenW: 390, screenH: 844, innerW: 390, innerH: 700, landscape: false });
  assert.match(content, /^width=device-width, initial-scale=1/);
  assert.equal(scale, 1);
});

test('Bàn phím mở khi đang gõ không làm giao diện thu nhỏ thêm', () => {
  const page = run({ coarse: true, screenW: 390, screenH: 844, innerW: 844, innerH: 340, landscape: true, focused: true });
  const before = page.content;
  assert.notEqual(before, initial);
  page.win.innerHeight = 150;
  page.listeners.resize();
  assert.equal(page.content, before);
});

test('Đo nhầm lúc trình duyệt vừa đổi tỉ lệ nhưng chưa đổi bề ngang: tự đo lại và về đúng khung', async () => {
  // Android 915×356 pt (kiểm tra giao diện 2026-11-22): sự kiện resize ngay sau khi đổi thẻ viewport thấy scale mới nhưng width cũ.
  let content = initial;
  const listeners: Record<string, () => void> = {};
  const vv = { width: 915, height: 356, scale: 1, addEventListener: (type: string, fn: () => void) => { listeners['vv-' + type] = fn; } };
  const win: Record<string, unknown> = { innerWidth: 915, innerHeight: 356, visualViewport: vv, addEventListener: (type: string, fn: () => void) => { listeners[type] = fn; } };
  const doc = { documentElement: { style: { setProperty: () => {} } }, activeElement: { tagName: 'BODY' }, querySelector: () => ({ setAttribute: (_: string, value: string) => { content = value; } }) };
  new Function('window', 'document', 'screen', 'matchMedia', script)(win, doc, { width: 915, height: 412 }, () => ({ matches: true }));
  const good = content;
  assert.match(good, /width=2130, initial-scale=0\.4295/);
  // Trình duyệt mới đổi scale, width chưa đổi → lần đo này ra tỉ lệ quá nhỏ.
  vv.scale = 0.4295;
  listeners['vv-resize']();
  const bad = Number(/initial-scale=([\d.]+)/.exec(content)?.[1]);
  assert.ok(bad < 0.3, `tình huống lỗi phải tái hiện được (scale ${bad})`);
  // Trình duyệt áp khung sai đó: bề ngang trang = 915 / scale.
  vv.scale = bad; vv.width = 915 / bad; vv.height = 356 / bad;
  await new Promise(r => setTimeout(r, 1300));
  assert.equal(content, good, 'đo lại sau 250 ms / 1 s phải về khung đúng');
});


test('Bật chế độ cảm ứng SAU khi trang đã mở (DevTools / nối màn cảm ứng): tự chuyển sang khung PC; tắt thì trả thẻ viewport gốc', () => {
  let coarse = false, content = 'width=device-width, initial-scale=1.0';
  const listeners: Record<string, (() => void)[]> = {}, media: (() => void)[] = [];
  const win: Record<string, unknown> = { innerWidth: 667, innerHeight: 375, addEventListener: (type: string, fn: () => void) => { (listeners[type] ??= []).push(fn); } };
  const doc = { documentElement: { style: { setProperty() {} } }, querySelector: () => ({ getAttribute: () => content, setAttribute: (_: string, v: string) => { content = v; } }), activeElement: { tagName: 'BODY' } };
  const matchMedia = (query: string) => ({ get matches() { return query.includes('orientation') ? true : coarse; }, addEventListener: (_: string, fn: () => void) => { if (!query.includes('orientation')) media.push(fn); } });
  new Function('window', 'document', 'screen', 'matchMedia', script)(win, doc, { width: 667, height: 375 }, matchMedia);
  assert.equal(content, 'width=device-width, initial-scale=1.0', 'máy tính: chưa đổi');
  coarse = true; media.forEach(fn => fn());
  assert.match(content, /^width=\d{4}, initial-scale=0\.\d+/, 'bật cảm ứng → khung PC thu nhỏ');
  assert.ok((win.__FCO_FIT_SCALE as number) < 1);
  coarse = false; listeners.resize.forEach(fn => fn());
  assert.equal(content, 'width=device-width, initial-scale=1.0', 'tắt cảm ứng → trả thẻ viewport gốc');
  assert.equal(win.__FCO_FIT_SCALE, 1);
});
// Chế độ khung toàn màn hình (nút "Toàn màn hình & xoay ngang"): Chrome Android toàn màn hình bỏ qua thẻ viewport nên game chạy trong iframe
// #fs-frame cỡ khung PC, trang ngoài thu nhỏ bằng transform.
function runFrame({ inner, host }: { inner?: string; host?: boolean }) {
  let content = initial, sets = 0;
  const vars: Record<string, string> = {}, attrs: Record<string, string> = {}, listeners: Record<string, () => void> = {};
  const top = {};
  const win: Record<string, unknown> = { innerWidth: 780, innerHeight: 360, addEventListener: (type: string, fn: () => void) => { listeners[type] = fn; } };
  win.self = win; win.top = inner ? top : win;
  if (inner) win.frameElement = { id: 'fs-frame', getAttribute: () => inner };
  if (host) win.__FCO_FRAME_HOST = true;
  const documentElement = { style: { setProperty: (k: string, v: string) => { vars[k] = v; } }, setAttribute: (k: string, v: string) => { attrs[k] = v; } };
  const doc = { documentElement, querySelector: () => ({ getAttribute: () => initial, setAttribute: (_: string, value: string) => { content = value; sets++; } }), activeElement: { tagName: 'BODY' } };
  const matchMedia = (query: string) => ({ matches: query.includes('orientation') ? true : true });
  new Function('window', 'document', 'screen', 'matchMedia', script)(win, doc, { width: 780, height: 360 }, matchMedia);
  return { get content() { return content; }, get sets() { return sets; }, win, vars, attrs, listeners };
}

test('Trang TRONG khung toàn màn hình không đổi thẻ viewport, lấy tỉ lệ thu nhỏ từ trang ngoài', () => {
  const r = runFrame({ inner: '0.4358' });
  assert.equal(r.sets, 0);
  assert.equal(r.win.__FCO_FIT_SCALE, .4358);
  assert.equal(r.vars['--fit-inv'], (1 / .4358).toFixed(4));
  assert.equal(r.attrs['data-fs-frame'], 'inner');
  assert.equal(r.listeners.resize, undefined);
});

test('Trang NGOÀI đang chứa khung giữ cỡ thật của máy, tỉ lệ 1', () => {
  const r = runFrame({ host: true });
  assert.match(r.content, /^width=device-width, initial-scale=1\.0,/);
  assert.equal(r.win.__FCO_FIT_SCALE, 1);
  assert.equal(r.vars['--fit-inv'], '1');
});

test('Nút toàn màn hình vào chế độ khung sau khi khoá ngang; thoát toàn màn hình thì tải lại', () => {
  const html = readFileSync('index.html', 'utf8');
  assert.match(html, /\.then\(enterFrame\)/);
  assert.match(html, /fullscreenchange[\s\S]{0,200}location\.reload\(\)/);
  assert.match(html, /html\[data-fs-frame="host"\] #root/);
  const main = readFileSync('src/main.tsx', 'utf8');
  assert.match(main, /if \(window\.__FCO_FRAME_HOST\) return;/);
  assert.match(main, /window\.__FCO_UNMOUNT = \(\) => root\.unmount\(\);/);
});
