// Hình học vỏ pack (cảnh mở pack 3D, src/AlbumPackScene.tsx): thân + dải xé, mỗi phần là một lưới hai mặt được tính lại khi xé / bóc.
export const PACK_W = 2.36, PACK_H = 3.52;
export const TEAR_V = .895; // vạch xé, tính từ đáy pack (0..1)
export const TEAR_Y = (TEAR_V - .5) * PACK_H;
export const COLS = 96;
// Màu vỏ pack (ảnh tfc-pack-front-<màu>.webp, scripts/make-album-pack.py). Mỗi lần mở đổi sang màu kế tiếp, không liên quan tới độ hiếm bên trong.
export const PACK_WRAPS = ['emerald', 'sapphire', 'ruby', 'violet', 'sunset', 'onyx'] as const;
let turn = Math.floor(Math.random() * PACK_WRAPS.length);
export const nextWrap = () => PACK_WRAPS[turn++ % PACK_WRAPS.length];
const DEPTH = .17, SEAL = .063;
const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const smooth = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };

// Mép rách răng cưa nhẹ, dùng chung cho thân và dải xé nên hai phần khớp khít khi chưa xé.
export const tearEdge = (u: number) => TEAR_V + .0035 * Math.sin(u * 71) + .0028 * Math.sin(u * 163 + 1.7) + .0018 * Math.sin(u * 311 + .6);
// Độ phồng của nửa vỏ (gần 0 ở hai mép ép và hai cạnh bên; chừa khe mỏng để hai lớp không chồng khít gây nhiễu).
export function puff(u: number, v: number) {
  const side = Math.pow(Math.max(0, 1 - Math.pow(Math.abs(2 * u - 1), 3.4)), .4);
  return .007 + DEPTH * side * smooth(SEAL, SEAL + .1, v) * smooth(SEAL, SEAL + .1, 1 - v);
}
// Đường cong cuộn: đi thẳng rồi uốn dần tới góc max với bán kính r. Trả về quãng đi ngang, độ nhô và góc tại độ dài s.
export function curl(s: number, r: number, max: number) {
  if (s <= 0) return { along: s, lift: 0, angle: 0 };
  const angle = Math.min(max, s / r), rest = Math.max(0, s - r * max);
  return { along: r * Math.sin(angle) + rest * Math.cos(angle), lift: r * (1 - Math.cos(angle)) + rest * Math.sin(angle), angle };
}

export type PackPose = {
  tear: number;     // phần đã xé 0..1
  dir: 1 | -1;      // 1 = xé từ trái sang phải
  open: number;     // miệng pack hé 0..1
  peel: number;     // vỏ bóc xuống 0..1
};
// Lưới (COLS+1) × (rows+1) của một mặt. uv và chỉ mục không đổi, chỉ vị trí được ghi lại.
export function gridUv(rows: number, strip: boolean, side: 1 | -1, cols = COLS) {
  const uv = new Float32Array((cols + 1) * (rows + 1) * 2), index: number[] = [];
  for (let j = 0, k = 0; j <= rows; j++) for (let i = 0; i <= cols; i++, k += 2) {
    const u = i / cols, e = tearEdge(u), t = j / rows;
    uv[k] = side > 0 ? u : 1 - u; uv[k + 1] = strip ? e + (1 - e) * t : e * t;
    if (i < cols && j < rows) {
      const a = j * (cols + 1) + i, b = a + 1, c = a + cols + 1, d = c + 1;
      if (side > 0) index.push(a, b, d, a, d, c); else index.push(a, d, b, a, c, d);
    }
  }
  return { uv, index };
}

export function bodyPositions(out: Float32Array, rows: number, side: 1 | -1, p: PackPose, cols = COLS) {
  const foldV = TEAR_V - p.peel * (TEAR_V - .04), r = .2;
  for (let j = 0, k = 0; j <= rows; j++) for (let i = 0; i <= cols; i++, k += 3) {
    const u = i / cols, v = tearEdge(u) * j / rows, x = (u - .5) * PACK_W;
    // Chỗ đã xé thì hai lớp vỏ tách nhau ra ở miệng pack.
    const from = p.dir > 0 ? u : 1 - u, torn = smooth(0, .16, p.tear * 1.16 - from);
    const mouth = p.open * torn * .15 * Math.sin(Math.PI * u) * Math.exp(-(TEAR_V - v) / .06);
    let y = (v - .5) * PACK_H, z = puff(u, v) + mouth;
    if (p.peel > 0) {
      // Bóc như vỏ chuối: phần trên vạch gấp cuộn ra ngoài rồi thõng xuống; hai góc cuộn sớm hơn giữa một chút.
      const fold = foldV - .05 * p.peel * Math.abs(2 * u - 1), c = curl((v - fold) * PACK_H, r, 2.9);
      if (v > fold) { y = (fold - .5) * PACK_H + c.along; z = puff(u, fold) * (1 - smooth(0, .3, v - fold)) + c.lift + mouth * .2; }
    }
    out[k] = x * (1 - .05 * puff(u, v) / DEPTH); out[k + 1] = y; out[k + 2] = z * side;
  }
}

// Trục gập của dải xé nghiêng về phía người chơi: phần đã rời cuộn lên và ra trước.
const NY = .45, NZ = Math.sqrt(1 - NY * NY);
export function stripPositions(out: Float32Array, rows: number, side: 1 | -1, p: PackPose, cols = COLS) {
  const tip = p.tear * 1.02;
  for (let j = 0, k = 0; j <= rows; j++) for (let i = 0; i <= cols; i++, k += 3) {
    const u = i / cols, e = tearEdge(u), v = e + (1 - e) * j / rows, z = puff(u, v) * side, dy = (v - TEAR_V) * PACK_H;
    const s = (tip - (p.dir > 0 ? u : 1 - u)) * PACK_W;
    let x = (u - .5) * PACK_W, y = dy, zz = z;
    if (s > 0) {
      const c = curl(s, .34, 1.75), tipX = (tip - .5) * PACK_W;
      const a = dy * NZ - z * NY, n = dy * NY + z * NZ; // a: dọc trục gập, n: theo pháp tuyến
      const up = c.lift + n * Math.cos(c.angle);
      x = p.dir * (tipX - c.along + n * Math.sin(c.angle));
      y = a * NZ + up * NY; zz = -a * NY + up * NZ;
    }
    out[k] = x; out[k + 1] = TEAR_Y + y; out[k + 2] = zz;
  }
}

// Mở nhiều pack: pack thứ i đứng sau pack đầu, hai cánh so le thành chữ V. reach = nửa bề ngang nhìn thấy ở độ sâu z; màn hẹp thì xếp cao dần lên.
export function queueSlot(i: number, reach: (z: number) => number) {
  if (i === 0) return { x: 0, y: 0, z: 0 };
  const k = Math.ceil(i / 2), z = -1.15 * k - .15, want = 1.62 * k, x = clamp(reach(z) - PACK_W * .55, 0, want);
  return { x: i % 2 ? -x : x, y: .27 * k + (want - x) * .45, z };
}

// Ngón tay kéo từ x0 tới x (toạ độ pack) → phần đã xé. Bắt đầu lệch vào trong vẫn xé hết được khi kéo tới mép kia.
export function tearProgress(x0: number, x: number, dir: 1 | -1, before: number) {
  const a = clamp(.5 + dir * x0 / PACK_W, 0, .6), b = .5 + dir * x / PACK_W;
  return clamp(Math.max(before, before + (1 - before) * (b - a) / (.95 - a)));
}
