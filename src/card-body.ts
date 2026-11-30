// Đo "thân thẻ" trong ảnh mặt trước của thẻ (người dùng 2026-11-26: "đưa tất cả thẻ cầu thủ về chung 1 kích thước" ở màn chờ đập nền video).
// Ảnh mỗi mùa khác tỉ lệ (259×282, 548×656, 555×684…), khác viền trong suốt và có chi tiết thò ra (rồng TKL), nên cùng bề rộng khung
// mà thân thẻ cao thấp khác nhau tới ±9%. Thân thẻ = các cột / hàng có ≥ 50% điểm ảnh đục so với cột / hàng đục nhất: bỏ viền trong suốt
// và chi tiết mảnh. Kết quả theo tỉ lệ 0–1 của ảnh; aspect = cao / rộng của ảnh.
export type CardBody = { x0: number; x1: number; y0: number; y1: number; aspect: number };

// Chiều cao thân thẻ / bề rộng khung của mùa phổ biến (ảnh 259×282): mọi thẻ được chỉnh về cỡ này.
export const BODY_REF = 0.996;

export function bodyBox(alpha: ArrayLike<number>, width: number, height: number, stride = 4, offset = 3): CardBody | null {
  if (!width || !height) return null;
  const col = new Array<number>(width).fill(0), row = new Array<number>(height).fill(0);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    if (alpha[(y * width + x) * stride + offset] > 128) { col[x]++; row[y]++; }
  }
  const span = (counts: number[]) => {
    const max = Math.max(...counts);
    if (!max) return null;
    const first = counts.findIndex(c => c >= max * 0.5);
    let last = counts.length - 1;
    while (counts[last] < max * 0.5) last--;
    return [first / counts.length, (last + 1) / counts.length] as const;
  };
  const xs = span(col), ys = span(row);
  return xs && ys ? { x0: xs[0], x1: xs[1], y0: ys[0], y1: ys[1], aspect: height / width } : null;
}

// Hệ số bề rộng khung + độ lệch tâm thân thẻ (theo bề rộng khung) để thân thẻ cao BODY_REF × bề rộng chuẩn và nằm giữa.
export function bodyFit(body: CardBody | null) {
  if (!body) return { fit: 1, dx: 0, dy: 0 };
  const h = body.aspect * (body.y1 - body.y0);
  const fit = h > 0 ? Math.min(1.25, Math.max(0.8, BODY_REF / h)) : 1;
  return { fit, dx: (body.x0 + body.x1) / 2 - 0.5, dy: ((body.y0 + body.y1) / 2 - 0.5) * body.aspect };
}

const cache = new Map<string, Promise<CardBody | null>>();

// Đọc ảnh (cùng nguồn với game nên canvas đọc được), thu về rộng ≤ 300 px cho nhanh. Lỗi → null (giữ cỡ cũ).
export function measureCardBody(src: string): Promise<CardBody | null> {
  if (typeof document === 'undefined' || !src) return Promise.resolve(null);
  let hit = cache.get(src);
  if (!hit) {
    hit = (async () => {
      try {
        const img = new Image();
        img.decoding = 'async';
        img.src = src;
        await img.decode();
        const scale = Math.min(1, 300 / img.naturalWidth);
        const w = Math.max(1, Math.round(img.naturalWidth * scale)), h = Math.max(1, Math.round(img.naturalHeight * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w; canvas.height = h;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (!ctx) return null;
        ctx.drawImage(img, 0, 0, w, h);
        return bodyBox(ctx.getImageData(0, 0, w, h).data, w, h);
      } catch { return null; }
    })();
    cache.set(src, hit);
  }
  return hit;
}