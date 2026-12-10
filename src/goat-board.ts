// Bảng lục giác giữa nền sự kiện G.O.A.T (người dùng 2026-12-09: "Vẽ chính giữa nền sự kiện GOAT là 2 hình lục giác to nhỏ song song,
// giữa 2 hình chia ra thành các ô gồm 8 ô"). Hai lục giác đều đồng tâm, cạnh song song (đỉnh nằm ngang: đỉnh ở 0°, 60°, …, cạnh trên / dưới phẳng
// — hợp khoảng trống rộng hơn cao giữa hai cầu thủ). Vành giữa chia ô bằng các tia từ tâm cách đều; ô 0 ở trên lệch phải, đánh số theo chiều kim đồng hồ.
// 2026-12-09 người dùng: "tăng lên 12 ô" (trước 8): tia cách 30° rơi đúng đỉnh và trung điểm cạnh → mỗi cạnh lục giác chia đôi thành 2 ô bằng nhau.
// Toạ độ theo px ảnh nền 1920 × 1080 (tâm cx, cy); tôi tự đặt tâm + cỡ cho nằm giữa khoảng tối giữa Ronaldo (mép mặt ~x 660) và Messi (~x 1405).
// Rồi "hai ô trên và hai ô dưới gộp lại thành 1" → 10 ô: ô trên trùm cả cạnh trên (đỉnh 120° → 60°), ô dưới trùm cả cạnh dưới (−60° → −120°),
// 4 cạnh xiên mỗi cạnh vẫn 2 ô. GOAT_CUTS = các tia chia ô (độ, chiều toán học), đi theo chiều kim đồng hồ từ mép trái ô trên; ô i nằm giữa GOAT_CUTS[i] và GOAT_CUTS[i + 1].
// Ô 0 = ô trên, đánh số theo chiều kim đồng hồ (ô 5 = ô dưới).
export const GOAT_CUTS = [120, 60, 30, 0, -30, -60, -120, -150, -180, -210, -240] as const;
// "phóng to bảng lên 30%" (2026-12-09): outer 330 → 429, inner 150 → 195 (cùng tâm); lục giác lớn rộng 858, cao 743 px nền (y 214 → 956).
export const GOAT_BOARD = { cx: 960, cy: 585, outer: 429, inner: 195, cells: GOAT_CUTS.length - 1 } as const;

type Pt = [number, number];
const RAD = Math.PI / 180;
// Khoảng cách từ tâm tới cạnh lục giác (bán kính ngoại tiếp R, đỉnh ở 0°, 60°…) theo hướng a (độ, chiều toán học: ngược kim đồng hồ, y hướng lên).
export function hexReach(R: number, a: number): number {
  const phi = ((((a - 30) % 60) + 90) % 60) - 30;   // lệch so với pháp tuyến cạnh gần nhất (30°, 90°, …), trong [−30°, 30°)
  return R * Math.cos(30 * RAD) / Math.cos(phi * RAD);
}
// Điểm trên cạnh lục giác theo hướng a, đổi sang toạ độ màn hình (y hướng xuống) quanh tâm (cx, cy).
export const hexAt = (R: number, a: number, cx = 0, cy = 0): Pt => {
  const d = hexReach(R, a);
  return [cx + d * Math.cos(a * RAD), cy - d * Math.sin(a * RAD)];
};
export const hexPoints = (R: number, cx = 0, cy = 0): Pt[] => [0, 60, 120, 180, 240, 300].map(a => hexAt(R, a, cx, cy));

// Ô i: vành giữa hai lục giác, từ hướng GOAT_CUTS[i + 1] tới GOAT_CUTS[i].
// Đa giác: cạnh ngoài (gồm các đỉnh lục giác lớn nằm trong khoảng) rồi quay về theo cạnh trong.
type Board = { cx: number; cy: number; outer: number; inner: number };
export function goatCell(i: number, b: Board = GOAT_BOARD, cuts: readonly number[] = GOAT_CUTS): Pt[] {
  const a1 = cuts[i], a0 = cuts[i + 1];
  const corners = (from: number, to: number) => {   // đỉnh lục giác (bội của 60°) nằm hẳn giữa from và to, xếp tăng dần
    const out: number[] = [];
    for (let v = Math.ceil(from / 60) * 60; v < to; v += 60) if (v > from) out.push(v);
    return out;
  };
  const mid = corners(a0, a1);
  return [
    hexAt(b.outer, a0, b.cx, b.cy), ...mid.map(v => hexAt(b.outer, v, b.cx, b.cy)), hexAt(b.outer, a1, b.cx, b.cy),
    hexAt(b.inner, a1, b.cx, b.cy), ...mid.slice().reverse().map(v => hexAt(b.inner, v, b.cx, b.cy)), hexAt(b.inner, a0, b.cx, b.cy),
  ];
}
// Tâm ô (giữa vành, theo hướng giữa ô) — chỗ đặt quà / số sau này.
export function goatCellCenter(i: number, b: Board = GOAT_BOARD, cuts: readonly number[] = GOAT_CUTS): Pt {
  const a = (cuts[i] + cuts[i + 1]) / 2;
  const [ox, oy] = hexAt(b.outer, a, b.cx, b.cy), [ix, iy] = hexAt(b.inner, a, b.cx, b.cy);
  return [(ox + ix) / 2, (oy + iy) / 2];
}
// Diện tích đa giác (công thức dây giày) — dùng cho test: 8 ô phủ kín vành.
// Ảnh quà BP trong ô (người dùng 2026-12-09: "gói bị lòi ra ngoài"): ảnh vuông GOAT_ART_SIZE px đặt lệch khỏi tâm ô một đoạn GOAT_ART_SHIFT[i]
// cho 4 góc ảnh cách cạnh ô ≥ 7 px (tính bằng cách dò mọi vị trí, giữ chỗ có khoảng cách nhỏ nhất lớn nhất); ô 1 / ô 6 rộng, thẻ đặt giữa.
export const GOAT_ART_SIZE = 104;
// Ô 4 / 8 / 9 (chỉ số 3 / 7 / 8) từ 2026-12-10 là gói (ảnh dọc tỉ lệ .663, cao 128): dò riêng → lệch ±26 px ra ngoài, cách cạnh ô 8,4 px.
export const GOAT_ART_SHIFT: readonly (readonly [number, number])[] = [[0, 0], [16, -16], [20, 5], [26, 0], [16, 16], [0, 0], [-16, 16], [-26, 0], [-26, 0], [-16, -16]];
// Ảnh gói trong ô = PackImage (khung tỉ lệ ảnh gói .663, như Shop); cao: ô 1 / ô 6 rộng → 158; ô bên hông hẹp → 128.
export const GOAT_PACK_RATIO = 0.663;
export const goatCardH = (i: number) => (i === 0 || i === 5 ? 158 : 128);
export const goatArtCenter = (i: number): Pt => { const [x, y] = goatCellCenter(i), [dx, dy] = GOAT_ART_SHIFT[i] ?? [0, 0]; return [x + dx, y + dy]; };
export const polyArea = (p: Pt[]) => Math.abs(p.reduce((s, [x, y], k) => { const [x2, y2] = p[(k + 1) % p.length]; return s + x * y2 - x2 * y; }, 0)) / 2;
export const toPath = (p: Pt[]) => p.map(([x, y], k) => `${k ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join('') + 'Z';
