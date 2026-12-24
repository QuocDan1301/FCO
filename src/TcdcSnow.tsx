import { useEffect, useRef } from 'react';
import { TCDC_LITE, tcdcCalm } from './TcdcFx';

// Tuyết rơi + sao vàng lấp lánh trên trang Thăng cấp đỉnh cao: một canvas phủ khung nhìn, 30 hình/giây, tự dừng khi ẩn tab. Tắt khi TẮT HIỆU ỨNG hoặc máy bật giảm chuyển động.
export default function TcdcSnow({ count = 60, stars = TCDC_LITE ? 6 : 14 }: { count?: number; stars?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const cv = ref.current, g = cv?.getContext('2d');
    if (!cv || !g || tcdcCalm()) return;
    let w = 0, h = 0, raf = 0, last = 0;
    const fit = () => { w = cv.width = Math.max(1, cv.clientWidth); h = cv.height = Math.max(1, cv.clientHeight); };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(cv);
    const flakes = Array.from({ length: count }, () => ({ x: Math.random(), y: Math.random(), r: 2 + Math.random() * 6, v: .035 + Math.random() * .06, s: Math.random() * 6.28, a: .35 + Math.random() * .5 }));
    // Sao 4 cánh loé lên rồi tắt, mỗi lần một chỗ khác.
    const twinkles = Array.from({ length: stars }, () => ({ x: Math.random(), y: Math.random(), r: 9 + Math.random() * 13, age: -Math.random() * 4, life: .9 + Math.random() * .9 }));
    const draw = (t: number) => {
      raf = requestAnimationFrame(draw);
      if (t - last < 32) return;
      const dt = Math.min(.1, (t - last) / 1000);
      last = t;
      g.clearRect(0, 0, w, h);
      for (const f of flakes) {
        f.y += f.v * dt;
        if (f.y > 1.03) { f.y = -.03; f.x = Math.random(); }
        const x = (f.x + Math.sin(t / 2600 + f.s) * .012) * w, y = f.y * h, r = f.r * w / 1905;
        const c = g.createRadialGradient(x, y, 0, x, y, r);
        c.addColorStop(0, `rgba(255,255,255,${f.a})`);
        c.addColorStop(.55, `rgba(255,255,255,${f.a * .75})`);
        c.addColorStop(1, 'rgba(255,255,255,0)');
        g.fillStyle = c;
        g.fillRect(x - r, y - r, r * 2, r * 2);
      }
      for (const f of twinkles) {
        f.age += dt;
        if (f.age > f.life) { f.age = -Math.random() * 3.5; f.x = Math.random(); f.y = Math.random(); }
        if (f.age <= 0) continue;
        const k = Math.sin(f.age / f.life * Math.PI), x = f.x * w, y = f.y * h, r = f.r * w / 1905 * (.4 + .6 * k), q = r * .16;
        g.globalAlpha = k; g.fillStyle = '#ffd75e';
        g.beginPath(); g.moveTo(x, y - r);
        g.quadraticCurveTo(x + q * .5, y - q * .5, x + r, y); g.quadraticCurveTo(x + q * .5, y + q * .5, x, y + r);
        g.quadraticCurveTo(x - q * .5, y + q * .5, x - r, y); g.quadraticCurveTo(x - q * .5, y - q * .5, x, y - r); g.fill();
        g.fillStyle = '#fffbe6'; g.beginPath(); g.arc(x, y, q * 1.3, 0, 6.29); g.fill(); g.globalAlpha = 1;
      }
    };
    raf = requestAnimationFrame(draw);
    return () => { cancelAnimationFrame(raf); ro.disconnect(); };
  }, [count, stars]);
  return <div className="tcdc-snow" aria-hidden="true"><canvas ref={ref}/></div>;
}
