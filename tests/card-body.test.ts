import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BODY_REF, bodyBox, bodyFit } from '../src/card-body.ts';

// Ảnh giả: thân thẻ đục ở giữa + viền trong suốt + "râu" mảnh thò ra (như rồng TKL) không được tính vào thân.
function image(w: number, h: number, body: [number, number, number, number], whisker = false) {
  const data = new Uint8ClampedArray(w * h * 4);
  const [x0, y0, x1, y1] = body;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const inBody = x >= x0 && x < x1 && y >= y0 && y < y1;
    const inWhisker = whisker && x === 1 && y < 30;         // nét mảnh ngắn thò ra mép trái (như đuôi rồng)
    if (inBody || inWhisker) data[(y * w + x) * 4 + 3] = 255;
  }
  return data;
}

test('bodyBox bỏ viền trong suốt và chi tiết mảnh thò ra', () => {
  const b = bodyBox(image(100, 120, [20, 10, 80, 110], true), 100, 120)!;
  assert.deepEqual([b.x0, b.x1, b.y0, b.y1], [0.2, 0.8, 10 / 120, 110 / 120]);
  assert.equal(b.aspect, 1.2);
  assert.equal(bodyBox(new Uint8ClampedArray(16), 2, 2), null);
});

test('bodyFit: thân thẻ cao hơn chuẩn thì thu nhỏ, thấp hơn thì phóng to; lệch tâm thì kéo về giữa', () => {
  const tall = bodyFit({ x0: 0.1, x1: 0.9, y0: 0, y1: 1, aspect: 1.2 });            // thân cao 1,2 × bề rộng
  assert.ok(Math.abs(tall.fit - BODY_REF / 1.2) < 1e-9);
  const short = bodyFit({ x0: 0.1, x1: 0.9, y0: 0.1, y1: 0.9, aspect: 1.1 });       // 0,88
  assert.ok(short.fit > 1);
  const off = bodyFit({ x0: 0.2, x1: 1, y0: 0.2, y1: 1, aspect: 1 });
  assert.ok(Math.abs(off.dx - 0.1) < 1e-9 && Math.abs(off.dy - 0.1) < 1e-9);
  assert.deepEqual(bodyFit(null), { fit: 1, dx: 0, dy: 0 });
  assert.ok(bodyFit({ x0: 0, x1: 1, y0: 0, y1: 1, aspect: 3 }).fit >= 0.8, 'giới hạn để ảnh lạ không làm thẻ quá nhỏ');
});