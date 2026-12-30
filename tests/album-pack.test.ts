import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { COLS, PACK_W, PACK_WRAPS, nextWrap, queueSlot, TEAR_V, TEAR_Y, bodyPositions, curl, gridUv, puff, stripPositions, tearEdge, tearProgress } from '../src/album-pack-geometry';

const size = (rows: number) => new Float32Array((COLS + 1) * (rows + 1) * 3);

test('Pack chưa xé: mép thân và mép dải xé trùng nhau', () => {
  const pose = { tear: 0, dir: 1 as const, open: 0, peel: 0 }, body = size(8), strip = size(4);
  for (const side of [1, -1] as const) {
    bodyPositions(body, 8, side, pose); stripPositions(strip, 4, side, pose);
    for (let i = 0; i <= COLS; i++) for (const [k, eps] of [[1, 1e-5], [2, 1e-5]] as const) assert.ok(Math.abs(body[(8 * (COLS + 1) + i) * 3 + k] - strip[i * 3 + k]) < eps, `cột ${i} trục ${k}`);
  }
});

test('Mọi dáng xé / bóc đều cho toạ độ hữu hạn, phần chưa xé đứng yên', () => {
  for (const dir of [1, -1] as const) for (const t of [0, .2, .5, 1]) {
    const pose = { tear: t, dir, open: t, peel: t }, out = size(6);
    bodyPositions(out, 6, 1, pose); assert.ok(out.every(Number.isFinite));
    stripPositions(out, 6, 1, pose); assert.ok(out.every(Number.isFinite));
    if (t === .5) { const still = dir > 0 ? COLS : 0; assert.ok(Math.abs(out[still * 3] - (still / COLS - .5) * PACK_W) < 1e-5); }
  }
});

test('Xé: kéo hết bề ngang là đứt, kéo ngược không làm lành, hai chiều như nhau', () => {
  const half = PACK_W / 2;
  assert.equal(tearProgress(-half, half, 1, 0), 1);
  assert.equal(tearProgress(half, -half, -1, 0), 1);
  assert.equal(tearProgress(0, half, 1, 0), 1, 'bắt đầu giữa pack vẫn xé hết được');
  assert.equal(tearProgress(-half, -half - 1, 1, .4), .4);
  const mid = tearProgress(-half, 0, 1, 0); assert.ok(mid > .4 && mid < .65);
});

test('Vỏ ôm kín chồng bài và lưới đúng số đỉnh', () => {
  // Góc chồng bài khi nằm trong vỏ (AlbumPackScene: tỉ lệ .93, lệch -.075) phải nằm dưới mặt vỏ.
  const u = .5 + .93 / PACK_W, y = (v: number) => .5 + v / 3.52;
  for (const v of [y(-.075 + 1.259 * .93), y(-.075 - 1.259 * .93)]) assert.ok(puff(u, v) > .05, `v=${v}`);
  assert.ok(Math.abs(tearEdge(.3) - TEAR_V) < .01 && TEAR_Y > 1.2);
  const g = gridUv(3, true, 1); assert.equal(g.uv.length, (COLS + 1) * 4 * 2); assert.equal(g.index.length, COLS * 3 * 6);
  assert.equal(curl(-1, .3, 2).along, -1);
});

test('Màu vỏ: đủ ảnh hai mặt, mở liên tiếp không trùng màu và đi hết các màu', () => {
  for (const w of PACK_WRAPS) for (const f of ['front', 'back']) assert.ok(existsSync(new URL(`../public/collection-3d/assets/tfc-pack-${f}-${w}.webp`, import.meta.url)), `${f} ${w}`);
  assert.equal(new Set(PACK_WRAPS.map(() => nextWrap())).size, PACK_WRAPS.length);
});

test('Mở nhiều pack: hàng chữ V so le, lùi dần ra sau, không pack nào ra khỏi màn', () => {
  for (const aspect of [16 / 9, 2.16, .7]) {
    const reach = (z: number) => (9.3 - z) * Math.tan(16 * Math.PI / 180) * aspect, slots = Array.from({ length: 10 }, (_, i) => queueSlot(i, reach));
    assert.deepEqual(slots[0], { x: 0, y: 0, z: 0 });
    slots.slice(1).forEach((s, n) => { assert.ok(s.z <= slots[n].z && s.z < 0); assert.ok(Math.abs(s.x) + PACK_W / 2 <= Math.max(reach(s.z) + .01, PACK_W / 2)); });
    assert.ok(Math.abs(slots[1].x + slots[2].x) < 1e-9);
  }
});

test('Lá Secret: kho công khai không có tên, ảnh, phim; phim suy từ đường dẫn ảnh máy chủ gửi', async () => {
  const { filmOf } = await import('../src/AlbumFilm'), { secretCards } = await import('../src/album-catalog');
  assert.equal(filmOf('/storage/album-secret/card-0123456789.webp'), '/storage/album-secret/film-0123456789.mp4');
  assert.equal(filmOf('/collection-3d/assets/IC-14-Front.webp'), null); assert.equal(filmOf(null), null);
  assert.deepEqual(secretCards().map(c => [c.id, c.name, c.image, c.note]), [1, 2, 3, 4, 5].map(i => [3100 + i, `Lá bí mật ${i}`, null, undefined]));
  const at = (p: string) => new URL('../' + p, import.meta.url), text = (p: string) => readFileSync(at(p), 'utf8');
  assert.deepEqual(readdirSync(at('public/collection-3d/')), ['assets', 'material-fx.js'], 'trang xem 3D + danh mục không được lên web; material-fx.js là hiệu ứng ánh kim game đang dùng (album-material.ts)');
  assert.deepEqual(readdirSync(at('public/collection-3d/assets/')).filter(f => !f.endsWith('.png') && /^(BL-|card-|film-)/.test(f)), []);
  for (const line of ['/private/', '/tools/collection-3d/', '/scripts/album-film/', '/anhthebongda/', 'public/collection-3d/assets/*.png']) assert.ok(text('.gitignore').split(/\r?\n/).includes(line), line);
  // Mã + tên thật chỉ có trên máy; có thì soát mọi file sẽ lên GitHub của Sổ sưu tầm.
  if (!existsSync(at('private/album-secret/cards.json'))) return;
  const words = (JSON.parse(text('private/album-secret/cards.json')) as { name: string; image: string; note: string }[]).flatMap(c => [c.image.match(/card-(\w+)/)![1], c.name, c.note.split(' – ')[0]]);
  const files = ['src/', 'supabase/migrations/', 'supabase/tests/', 'supabase/queries/', 'scripts/'].flatMap(d => readdirSync(at(d)).filter(f => /album|collection/i.test(f) && /\.\w+$/.test(f)).map(f => d + f));
  assert.ok(files.length > 20);
  for (const f of files) { const body = text(f); for (const w of words) assert.ok(!body.includes(w), `${f} lộ danh tính lá Secret`); }
});
