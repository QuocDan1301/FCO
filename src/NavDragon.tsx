import { useEffect, useRef } from 'react';
import './nav-dragon.css';

// Rồng vàng mờ lượn dọc thanh điều hướng (người dùng 2026-12-23: "thêm hiệu ứng rồng chuyển động mờ trên các thanh điều hướng").
// Vẽ bằng canvas để thân rồng uốn lượn thật (sóng chạy từ đầu về đuôi), không cần ảnh: nét theo đúng độ phân giải màn hình.
// Mỗi vòng CYCLE giây rồng bay ngang thanh trong FLIGHT giây rồi nghỉ; thanh trên bay trái → phải, thanh dưới bay ngược lại và lệch pha.
// Tắt khi bật "Giảm chuyển động" (CSS ẩn canvas → rộng 0 → vòng lặp bỏ qua), khi tab ẩn, và giới hạn ~30 khung/giây.
export const DRAGON_CYCLE = 24, DRAGON_FLIGHT = 15;
const TAU = Math.PI * 2;
const GOLD = '#ffd77a', LIGHT = '#fff3c8', AMBER = '#ffac42';

type Ctx = CanvasRenderingContext2D;
type Pt = { x: number; y: number; tx: number; ty: number; r: number; u: number };

// Độ dày thân theo vị trí u (0 = cổ, 1 = chót đuôi): cổ thon, giữa thân đầy, đuôi vuốt nhọn.
function girth(u: number) {
  if (u < .12) return .62 + .38 * (u / .12);
  if (u < .55) return 1;
  return Math.max(.1, Math.pow(1 - (u - .55) / .45, 1.25));
}

// Hình nêm cong (lọn bờm, râu cằm, tai): từ gốc rộng `base` vuốt nhọn tới (tx, ty), bụng cong qua (cx, cy).
function tuft(ctx: Ctx, x: number, y: number, base: number, cx: number, cy: number, tx: number, ty: number) {
  ctx.beginPath(); ctx.moveTo(x, y - base / 2); ctx.quadraticCurveTo(cx, cy - base * .9, tx, ty);
  ctx.quadraticCurveTo(cx + base * .2, cy + base * .5, x, y + base / 2); ctx.closePath(); ctx.fill();
}

/** Đầu rồng Á Đông nhìn nghiêng: trán gồ, mõm dài mũi hếch, hàm há lộ nanh, gạc hươu ngả sau, bờm lửa, hai râu dài. */
function drawHead(ctx: Ctx, t: number) {
  const s1 = Math.sin(t * 2.6), s2 = Math.sin(t * 3.3 + 1.2), s3 = Math.sin(t * 2 + 2.4), gape = 1.5 + s1 * .7;
  // Bờm: năm lọn lửa sau gáy, xoè từ đỉnh đầu xuống góc hàm, phất theo gió.
  ctx.fillStyle = AMBER;
  const mane = [[-.5, -7.2, 3.2, -15, -11.5], [-1.6, -4.4, 3.4, -18, -6], [-2, -1, 3.6, -19.5, -.5], [-1.6, 2.6, 3.4, -17.5, 5], [-.4, 5.4, 3, -13.5, 9.5]];
  mane.forEach(([x, y, base, tx, ty], j) => {
    const wob = Math.sin(t * 3 + j * 1.3) * 1.5;
    tuft(ctx, x, y, base, (x + tx) / 2, (y + ty) / 2 - 1.6 + wob * .5, tx, ty + wob);
  });
  // Gạc: thân chính ngả ra sau + hai nhánh.
  ctx.strokeStyle = LIGHT; ctx.lineCap = 'round';
  ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(7.4, -8.4); ctx.bezierCurveTo(4, -12.4, -2, -12.2, -8.6, -13.6); ctx.stroke();
  ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(2.6, -11.6); ctx.quadraticCurveTo(1.4, -14.2, -1.6, -15.2); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-2.6, -12.6); ctx.quadraticCurveTo(-4.4, -10.6, -7.4, -10.2); ctx.stroke();
  ctx.lineWidth = 1.25; ctx.beginPath(); ctx.moveTo(10, -8.6); ctx.bezierCurveTo(8.4, -11.6, 5.4, -13.4, 1.6, -14.4); ctx.stroke();   // gạc bên kia, ló phía sau
  // Tai lá nhọn sau chân gạc.
  ctx.fillStyle = GOLD; tuft(ctx, 3.2, -7.6, 2.6, -.6, -9.4, -4.6, -8.6 + s2 * .5);
  // Hàm dưới (vẽ trước để hàm trên đè lên khớp hàm): há theo nhịp thở.
  ctx.fillStyle = GOLD;
  ctx.beginPath(); ctx.moveTo(1, 1.2); ctx.lineTo(8.4, .9); ctx.quadraticCurveTo(14.5, 1.4 + gape, 19.6, 3.6 + gape * 1.5);
  ctx.quadraticCurveTo(21.6, 4.6 + gape * 1.5, 20.4, 6.2 + gape * 1.5); ctx.quadraticCurveTo(13, 8.2 + gape, 6.4, 7);
  ctx.quadraticCurveTo(1.4, 6.2, -2, 4.4); ctx.closePath(); ctx.fill();
  // Hộp sọ + mõm: gáy tròn, gờ mày nhô, sống mũi võng, chóp mũi hếch, môi trên lượn sóng.
  ctx.beginPath(); ctx.moveTo(-2, -4.6); ctx.bezierCurveTo(-.4, -8.4, 4.4, -9.8, 8.6, -8.8); ctx.quadraticCurveTo(12.6, -9.4, 13.8, -6.6);
  ctx.quadraticCurveTo(17.6, -5.2, 21, -5.6); ctx.bezierCurveTo(23.4, -7.4, 26.6, -6.8, 26.2, -4.2); ctx.bezierCurveTo(26.4, -2.2, 24.8, -1.2, 23, -1.2);
  ctx.quadraticCurveTo(20, -.2, 17.4, -1.2); ctx.quadraticCurveTo(14.2, .8, 10.6, -.2); ctx.quadraticCurveTo(8.6, 1.4, 6.6, 1.2);
  ctx.lineTo(1, 1.6); ctx.quadraticCurveTo(-1.2, 1, -2, -1); ctx.closePath(); ctx.fill();
  // Lưỡi cong trong miệng.
  ctx.strokeStyle = AMBER; ctx.lineWidth = 1.3;
  ctx.beginPath(); ctx.moveTo(9.4, 1.8 + gape * .3); ctx.quadraticCurveTo(14.6, 2.6 + gape * .9, 18.2, 1.4 + gape * .7); ctx.stroke();
  // Nanh: ba chiếc hàm trên chĩa xuống, hai chiếc hàm dưới chĩa lên.
  ctx.fillStyle = LIGHT;
  for (const [x, y, len] of [[22.6, -1.2, 2.6], [18.4, -.9, 1.9], [14.4, .2, 1.6]]) { ctx.beginPath(); ctx.moveTo(x - .8, y); ctx.lineTo(x - .1, y + len); ctx.lineTo(x + .8, y); ctx.closePath(); ctx.fill(); }
  for (const [x, f] of [[18.6, 1.42], [13.6, .9]]) { const y = 1.6 + gape * f + (x - 8.4) * .16; ctx.beginPath(); ctx.moveTo(x - .75, y + .3); ctx.lineTo(x + .1, y - 2); ctx.lineTo(x + .8, y + .3); ctx.closePath(); ctx.fill(); }
  // Gờ mày sáng + mắt xếch và lỗ mũi khoét thủng (lộ màu thanh) → ánh nhìn dữ.
  ctx.strokeStyle = LIGHT; ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.moveTo(8.2, -8.6); ctx.quadraticCurveTo(12, -9.2, 14.2, -6.4); ctx.stroke();
  ctx.globalCompositeOperation = 'destination-out'; ctx.fillStyle = '#000';
  ctx.beginPath(); ctx.moveTo(9.2, -6.2); ctx.quadraticCurveTo(11.4, -7.8, 13.6, -5.2); ctx.quadraticCurveTo(11, -4.4, 9.2, -6.2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(24.4, -4.3, .95, .6, -.5, 0, TAU); ctx.fill();
  ctx.globalCompositeOperation = 'source-over';
  // Gai má sau khớp hàm.
  ctx.fillStyle = LIGHT;
  for (const [x, y, tx, ty] of [[2.6, 1.4, -3.6, 3.4], [3.6, 3.4, -1.8, 6.6]]) tuft(ctx, x, y, 2, (x + tx) / 2, (y + ty) / 2 - .4, tx, ty + s3 * .4);
  // Râu cằm: ba lọn hất về sau.
  ctx.fillStyle = AMBER;
  for (const [x, len, j] of [[15.6, 5.4, 0], [11.4, 6.4, 1], [7.4, 5.6, 2]]) {
    const y = 6.6 + gape * (x - 6.4) / 14 * 1.1, wob = Math.sin(t * 2.8 + j * 1.5) * .9;
    tuft(ctx, x, y, 2, x - len * .4, y + len * .55, x - len, y + len * .62 + wob);
  }
  // Hai râu dài từ mép mũi: một sợi vút lên lượn ra sau, một sợi buông xuống.
  ctx.strokeStyle = LIGHT; ctx.lineWidth = .95;
  ctx.beginPath(); ctx.moveTo(24.6, -1.8); ctx.bezierCurveTo(31.5, -3 + s1, 29, -11.5 + s2 * 1.4, 19.5, -12 + s1 * 2); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(23.4, -1.3); ctx.bezierCurveTo(30.5, 2 + s2, 28.5, 10 + s1 * 1.4, 18.5, 11.4 + s2 * 2); ctx.stroke();
}

/** Vẽ một khung hình: p = tiến độ bay 0…1 (đầu rồng đi từ ngoài mép trái tới khi đuôi ra khỏi mép phải), t = giây (nhịp uốn, râu, bờm). */
export function drawDragon(ctx: Ctx, w: number, h: number, p: number, t: number, reverse = false) {
  ctx.clearRect(0, 0, w, h);
  ctx.save();
  if (reverse) { ctx.translate(w, 0); ctx.scale(-1, 1); }
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  const mid = h / 2, amp = h * .16, lambda = h * 3.9, half = h * .115, len = Math.min(w * .42, h * 10);
  const lead = h * 1.6;                                     // viên ngọc bay trước đầu rồng
  const hx = -lead - h * .4 + p * (w + len + lead + h * 2);
  const wave = (x: number) => Math.sin(x / lambda * TAU - t * 1.1) + .28 * Math.sin(x / lambda * TAU * .41 + t * .7);
  const N = 54, pts: Pt[] = [];
  for (let i = 0; i <= N; i++) {
    const u = i / N, x = hx - u * len;
    pts.push({ x, y: mid + amp * (.4 + .6 * Math.min(1, u * 3.2)) * wave(x), tx: 1, ty: 0, r: half * girth(u), u });
  }
  for (let i = 0; i <= N; i++) {                              // tiếp tuyến hướng về phía đầu
    const a = pts[Math.min(N, i + 1)], b = pts[Math.max(0, i - 1)], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1;
    pts[i].tx = dx / d; pts[i].ty = dy / d;
  }
  const up = (q: Pt, m: number) => [q.x + q.ty * m, q.y - q.tx * m] as const;   // điểm lệch về phía lưng (m > 0) hoặc bụng (m < 0)

  // Chùm đuôi: bốn dải lửa xoè về phía sau.
  const tail = pts[N];
  ctx.strokeStyle = AMBER;
  for (let j = 0; j < 4; j++) {
    const spread = (j - 1.5) * .42 + .18 * Math.sin(t * 3.1 + j * 1.7), reach = half * (3.6 - Math.abs(j - 1.5) * .7);
    const bx = -tail.tx, by = -tail.ty, cos = Math.cos(spread), sin = Math.sin(spread), dx = bx * cos - by * sin, dy = bx * sin + by * cos;
    ctx.lineWidth = Math.max(.7, half * .32);
    ctx.beginPath(); ctx.moveTo(tail.x, tail.y);
    ctx.quadraticCurveTo(tail.x + dx * reach * .5 - dy * half * .7, tail.y + dy * reach * .5 + dx * half * .7, tail.x + dx * reach, tail.y + dy * reach);
    ctx.stroke();
  }

  // Bốn chân (vẽ trước, nằm sau thân): đùi chếch ra sau, ống chân chếch ra trước, ba móng.
  ctx.strokeStyle = GOLD;
  for (const [u, phase] of [[.2, 0], [.29, 2.2], [.56, 1.1], [.66, 3.4]] as const) {
    const q = pts[Math.round(u * N)], [sx, sy] = up(q, -q.r * .7), leg = half * 1.75, swing = .35 * Math.sin(t * 3.4 + phase);
    const kx = sx - q.tx * leg * (.45 + swing * .3), ky = sy + leg * .55;
    const fx = kx + q.tx * leg * (.5 + swing * .4), fy = ky + leg * .5;
    ctx.lineWidth = Math.max(1, half * .5);
    ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(kx, ky); ctx.lineTo(fx, fy); ctx.stroke();
    ctx.lineWidth = Math.max(.6, half * .22);
    for (const a of [-.55, 0, .55]) { ctx.beginPath(); ctx.moveTo(fx, fy); ctx.lineTo(fx + (q.tx * Math.cos(a) + .35) * half * .8, fy + (Math.sin(a) + .55) * half * .6); ctx.stroke(); }
  }

  // Vây lưng: hàng gai tam giác ngả về phía đuôi.
  ctx.fillStyle = AMBER;
  for (let i = 3; i < N - 3; i += 2) {
    const q = pts[i], z = pts[i + 2], fin = half * (.55 + .75 * girth(q.u)) * (.85 + .15 * Math.sin(t * 2.4 + i));
    const [ax, ay] = up(q, q.r * .8), [bx, by] = up(z, z.r * .8), [cx, cy] = up(z, z.r + fin);
    ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(cx - z.tx * half * .5, cy - z.ty * half * .5); ctx.lineTo(bx, by); ctx.closePath(); ctx.fill();
  }

  // Thân: đa giác bọc quanh sống lưng, rồi dải bụng sáng và các rãnh vảy (khoét trong suốt để lộ màu thanh).
  ctx.fillStyle = GOLD;
  ctx.beginPath();
  for (let i = 0; i <= N; i++) { const [x, y] = up(pts[i], pts[i].r); if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); }
  for (let i = N; i >= 0; i--) { const [x, y] = up(pts[i], -pts[i].r); ctx.lineTo(x, y); }
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = LIGHT;
  for (let i = 1; i < N - 4; i++) {
    const a = pts[i], b = pts[i + 1], [ax, ay] = up(a, -a.r * .52), [bx, by] = up(b, -b.r * .52);
    ctx.lineWidth = Math.max(.5, a.r * .5); ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke();
  }
  ctx.globalCompositeOperation = 'destination-out';
  ctx.strokeStyle = 'rgba(0,0,0,.5)'; ctx.lineWidth = Math.max(.5, half * .16);
  for (let i = 2; i < N - 5; i++) {
    const q = pts[i], [ax, ay] = up(q, q.r * .95), [bx, by] = up(q, -q.r * .15);
    ctx.beginPath(); ctx.moveTo(ax, ay); ctx.quadraticCurveTo((ax + bx) / 2 - q.tx * q.r * .7, (ay + by) / 2 - q.ty * q.r * .7, bx, by); ctx.stroke();
  }
  ctx.globalCompositeOperation = 'source-over';

  // Đầu rồng: toạ độ thiết kế 28 × 26 đơn vị, mõm hướng +x, gốc toạ độ ở khớp cổ; xoay theo hướng bay.
  const head = pts[0];
  ctx.save();
  ctx.translate(head.x, head.y); ctx.rotate(Math.atan2(head.ty, head.tx) * .8); ctx.scale(h * .0286, h * .0286);
  drawHead(ctx, t);
  ctx.restore();

  // Ngọc: quầng sáng + lõi, bay trước đầu rồng, có ba tia lửa hất về sau.
  const px = hx + lead, py = mid + amp * .5 * wave(px) + Math.sin(t * 2.1) * h * .03, pr = h * .075;
  const glow = ctx.createRadialGradient(px, py, 0, px, py, pr * 3.4);
  glow.addColorStop(0, 'rgba(255,246,214,.95)'); glow.addColorStop(.3, 'rgba(255,214,122,.5)'); glow.addColorStop(1, 'rgba(255,190,90,0)');
  ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(px, py, pr * 3.4, 0, TAU); ctx.fill();
  ctx.strokeStyle = AMBER; ctx.lineWidth = Math.max(.7, pr * .34);
  for (let j = 0; j < 3; j++) {
    const a = (j - 1) * .55 + Math.sin(t * 4 + j) * .18;
    ctx.beginPath(); ctx.moveTo(px - pr * .9, py + (j - 1) * pr * .5);
    ctx.quadraticCurveTo(px - pr * 2.2, py + Math.sin(a) * pr * 2.4 - pr * .6, px - pr * (3.2 - Math.abs(j - 1) * .6), py + Math.sin(a) * pr * 3); ctx.stroke();
  }
  ctx.fillStyle = '#fffbe9'; ctx.beginPath(); ctx.arc(px, py, pr, 0, TAU); ctx.fill();
  ctx.restore();
}

export default function NavDragon({ reverse = false, offset = 0 }: { reverse?: boolean; offset?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current, ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    let raf = 0, last = 0, w = 0, h = 0, blank = true;
    const fit = () => {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      w = canvas.clientWidth; h = canvas.clientHeight;
      canvas.width = Math.max(1, Math.round(w * dpr)); canvas.height = Math.max(1, Math.round(h * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0); blank = true;
    };
    const observer = new ResizeObserver(fit); observer.observe(canvas); fit();
    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      if (now - last < 32 || w < 60 || h < 16 || document.hidden) return;
      last = now;
      const t = now / 1000 + offset, p = (t % DRAGON_CYCLE) / DRAGON_FLIGHT;
      if (p >= 1) { if (!blank) { ctx.clearRect(0, 0, w, h); blank = true; } return; }   // đang nghỉ giữa hai lượt bay: không vẽ gì
      blank = false;
      drawDragon(ctx, w, h, p, t, reverse);
    };
    raf = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(raf); observer.disconnect(); };
  }, [reverse, offset]);
  return <canvas ref={ref} className="nav-dragon" aria-hidden="true"/>;
}
