import { useEffect, useRef } from "react";

// Sét hồng lúc "vượt bậc" (đập một lần lên từ 2 cấp), theo nhịp đo ở Videos/vuotbac.mp4 (người dùng 2026-12-23):
// 0,4 s đầu vài tia sét mảnh quét ngang cả sân khấu, dừng ở hai mép thẻ; sau đó điện chạy quanh viền thẻ dày dần tới lúc thẻ trắng lên.
// Vẽ canvas 2D (nét chồng 3 lớp thay cho shadowBlur — rẻ hơn nhiều), đổi hình 15 lần/giây cho ra dáng chớp giật.
export type LeapGeo = { cx: number; cy: number; w: number; h: number };

type Props = {
  // Khung thẻ trên màn hình (px), UpgradeConfirm cập nhật mỗi khung hình khi máy quay dí vào; null thì đo theo anchor.
  geo: { current: LeapGeo | null };
  anchor: { current: HTMLElement | null };
  // Thời gian từ tia sét đầu tới lúc nhảy (giây).
  duration: number;
};

export default function LeapFx({ geo, anchor, duration }: Props) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const cv = ref.current, ctx = cv?.getContext("2d");
    if (!cv || !ctx) return;
    const dpr = Math.min(1.5, window.devicePixelRatio || 1);
    let W = 0, H = 0;
    const size = () => {
      W = cv.clientWidth; H = cv.clientHeight;
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    };
    size();
    window.addEventListener("resize", size);
    let seed = 1;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    // Đường gãy khúc giữa hai điểm: chia đôi dời điểm giữa 6 lần.
    const strand = (x0: number, y0: number, x1: number, y1: number, amp: number) => {
      let pts: [number, number][] = [[x0, y0], [x1, y1]];
      for (let d = 0; d < 6; d++) {
        const n: [number, number][] = [];
        for (let i = 0; i < pts.length - 1; i++) {
          const a = pts[i], b = pts[i + 1];
          n.push(a, [(a[0] + b[0]) / 2 + (rnd() - 0.5) * amp * 0.35, (a[1] + b[1]) / 2 + (rnd() - 0.5) * amp]);
        }
        n.push(pts[pts.length - 1]);
        pts = n; amp *= 0.56;
      }
      return pts;
    };
    const LAYERS: [number, number, string][] = [[10, 0.14, "#c53dff"], [4, 0.38, "#ff6cf0"], [1, 1, "#fff2ff"]];
    const stroke = (pts: [number, number][], w: number, a: number) => {
      for (const [k, al, col] of LAYERS) {
        ctx.lineWidth = w * k; ctx.strokeStyle = col; ctx.globalAlpha = Math.min(1, al * a);
        ctx.beginPath();
        pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])));
        ctx.stroke();
      }
    };
    let measured: LeapGeo | null = null, frame = 0, raf = 0;
    const t0 = performance.now();
    const tick = (now: number) => {
      const t = (now - t0) / 1000, p = Math.min(1, t / duration);
      if (!geo.current && frame++ % 12 === 0 && anchor.current) {
        const r = anchor.current.getBoundingClientRect();
        measured = { cx: r.left + r.width / 2, cy: r.top + r.height / 2, w: r.width, h: r.height };
      }
      const g = geo.current ?? measured ?? { cx: W / 2, cy: H / 2, w: W * 0.16, h: W * 0.24 };
      const sc = g.h / 420, x0 = g.cx - g.w * 0.47, x1 = g.cx + g.w * 0.47, y0 = g.cy - g.h * 0.48, y1 = g.cy + g.h * 0.48;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);
      ctx.globalCompositeOperation = "lighter";
      ctx.lineJoin = "round"; ctx.lineCap = "round";
      seed = 1 + Math.floor(t * 15) * 7919;
      // 1) Sét quét ngang: bên phải ló trước, 0,1 s sau tới bên trái; tắt dần sau 0,45 s.
      const sweep = t < 0.5 ? Math.sin(Math.PI * Math.min(1, t / 0.5)) ** 0.6 : 0;
      if (sweep > 0) {
        for (let j = 0; j < 3; j++) {
          const y = g.cy + g.h * (0.16 + 0.07 * j) + (rnd() - 0.5) * g.h * 0.05, a = sweep * (j ? 0.6 : 1);
          const right = strand(x1, y + (rnd() - 0.5) * g.h * 0.06, W + 30, y + (rnd() - 0.5) * g.h * 0.2, g.h * 0.11);
          stroke(right, 2.3 * sc, a);
          if (t > 0.08) stroke(strand(x0, y + (rnd() - 0.5) * g.h * 0.06, -30, y + (rnd() - 0.5) * g.h * 0.2, g.h * 0.11), 2.3 * sc, a * 0.9);
          // nhánh rẽ
          const b = right[8 + Math.floor(rnd() * 40)];
          stroke(strand(b[0], b[1], b[0] + g.h * (0.3 + rnd() * 0.4), b[1] + (rnd() - 0.5) * g.h * 0.5, g.h * 0.07), 1.5 * sc, a * 0.6);
        }
      }
      // 2) Điện chạy quanh viền thẻ: số tia + độ dài tăng dần.
      const P = 2 * (x1 - x0 + y1 - y0);
      const per = (u: number): [number, number, number, number] => {
        let d = (((u % 1) + 1) % 1) * P;
        if (d < x1 - x0) return [x0 + d, y0, 0, -1];
        d -= x1 - x0;
        if (d < y1 - y0) return [x1, y0 + d, 1, 0];
        d -= y1 - y0;
        if (d < x1 - x0) return [x1 - d, y1, 0, 1];
        d -= x1 - x0;
        return [x0, y1 - d, -1, 0];
      };
      const arcs = 2 + Math.round(6 * p), grow = 0.6 + 0.9 * p;
      for (let i = 0; i < arcs; i++) {
        const u0 = rnd(), len = (0.05 + 0.13 * rnd()) * grow, pts: [number, number][] = [];
        for (let s = 0; s <= 9; s++) {
          const [x, y, nx, ny] = per(u0 + (len * s) / 9), o = (rnd() - 0.32) * g.h * 0.045 * grow;
          pts.push([x + nx * o + (rnd() - 0.5) * 3 * sc, y + ny * o + (rnd() - 0.5) * 3 * sc]);
        }
        stroke(pts, 1.7 * sc, 0.6 + 0.4 * rnd());
        // tia phóng ra ngoài viền (cuối pha mới có)
        if (rnd() < p * 0.55) {
          const [x, y, nx, ny] = per(u0), r = g.h * (0.10 + 0.22 * rnd()) * grow;
          stroke(strand(x, y, x + nx * r + (rnd() - 0.5) * r, y + ny * r + (rnd() - 0.5) * r, r * 0.3), 1.4 * sc, 0.75);
        }
      }
      ctx.globalAlpha = 1;
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", size);
    };
  }, [geo, anchor, duration]);
  return <canvas ref={ref} className="uc-leap-fx" aria-hidden="true" />;
}
