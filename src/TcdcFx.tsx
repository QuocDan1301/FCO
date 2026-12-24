import { useEffect, useRef, useState } from 'react';
import type { CSSProperties, RefObject } from 'react';
import { isConstrainedDevice } from './preload';
import './tcdc-fx.css';

// Hiệu ứng sinh động của trang Thăng cấp đỉnh cao (người dùng 2026-12-24: "Thêm hiệu ứng sinh động cho toàn sự kiện"). Kiểu dáng ở tcdc-fx.css.
// Mọi thứ chỉ chạy khi trang có lớp tcdc-live: BẬT HIỆU ỨNG và máy không bật giảm chuyển động. Chỉ động tới transform / opacity để nhẹ máy.
const s = (n: number) => `calc(var(--s) * ${n})`, u = (n: number) => `calc(var(--u) * ${n})`;
const U = (file: string) => `${import.meta.env.BASE_URL}assets/tcdc/ui/${file}.webp`;
const lite = isConstrainedDevice();
// Máy bật giảm chuyển động, hoặc bật "Giảm chuyển động" trong Cài đặt game (.reduced-motion tắt mọi hoạt ảnh CSS).
export const tcdcCalm = () => !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches || !!document.querySelector('.app.reduced-motion');
export const TCDC_LITE = lite;

// Bóng đèn đo trên ảnh nền bg-1 (px 1920): [x, y, cỡ, màu].
const BULBS: [number, number, number, string][] = [
  [980, 89, 20, '#ffd68a'], [973, 104, 18, '#ffe9b8'], [1009, 118, 20, '#ffc56b'], [961, 135, 20, '#ffd68a'], [1017, 137, 18, '#ffb45c'], [957, 155, 22, '#ffe2a6'], [1003, 172, 22, '#ffd68a'], [985, 146, 16, '#fff0cf'],
  [849, 170, 26, '#ffb45c'], [880, 170, 30, '#ffc77a'], [1150, 166, 24, '#ffb45c'],
  [31, 233, 34, '#7dffb0'], [51, 190, 30, '#ff8a70'], [26, 271, 30, '#ff7a60'], [35, 317, 30, '#ff6a50'], [35, 403, 34, '#8dffbd'], [20, 421, 26, '#ff8a70'], [30, 441, 32, '#7dffb0'], [35, 557, 34, '#fff3cf'], [10, 559, 26, '#fff3cf'], [81, 186, 26, '#7dffb0'], [128, 200, 26, '#ff7a60'],
];
export function TcdcLights() {
  return <div className="tcdc-lights" aria-hidden="true">
    <i className="tcdc-star-glow" style={{ left: u(78), top: u(66), width: u(250), height: u(250) }}/>
    <i className="tcdc-star-glow is-small" style={{ left: u(990), top: u(53), width: u(110), height: u(110) }}/>
    {BULBS.map(([x, y, r, c], i) => <i key={i} className="tcdc-bulb" style={{ left: u(x), top: u(y), width: u(r), height: u(r), '--c': c, animationDelay: `${-(i * 0.77) % 3}s`, animationDuration: `${1.6 + (i * 0.37) % 1.5}s` } as CSSProperties}/>)}
    <i className="tcdc-meteor"/><i className="tcdc-meteor is-2"/>
  </div>;
}

// Vệt sáng chạy theo hai vòng đèn của bàn tròn + quầng sáng xoay dưới huy hiệu (px ảnh thiết kế). Vòng tròn xoay đặt trong khung bóp dẹt nên đi đúng hình bầu dục.
const RINGS = [
  { cx: 1108, cy: 550, rx: 447, ry: 262, cls: 'is-outer' },
  { cx: 1107, cy: 463, rx: 307, ry: 181, cls: 'is-inner' },
  { cx: 1104, cy: 393, rx: 143, ry: 77, cls: 'is-halo' },
];
export function TcdcTableFx() {
  return <>{RINGS.map(r => <div key={r.cls} className={`tcdc-ring ${r.cls}`} aria-hidden="true" style={{ left: s(r.cx - r.rx), top: s(r.cy - r.ry - 70), width: s(r.rx * 2), height: s(r.ry * 2) }}>
    <i style={{ width: s(r.rx * 2), height: s(r.rx * 2), transform: `scaleY(${r.ry / r.rx})` }}><b/></i>
  </div>)}</>;
}

// Vệt loé quét qua đúng hình của ảnh (mặt nạ là chính ảnh đó).
export function Glint({ src, style }: { src: string; style?: CSSProperties }) {
  if (lite) return null;
  return <i className="tcdc-glint" aria-hidden="true" style={{ ...style, WebkitMaskImage: `url(${src})`, maskImage: `url(${src})` }}/>;
}

// Logo lớn: tấm biển đung đưa có chiều sâu, hộp quà nảy riêng (title-base + title-gift do scripts/make-tcdc-logo-layers.py tách từ title.webp), sao loé ở các góc chữ.
const TWINKLES: [number, number, number][] = [[528, 108, 46], [84, 62, 34], [386, 78, 30], [634, 128, 38], [262, 158, 26], [470, 190, 30], [597, 36, 34]];
export function TcdcLogo({ alt, style }: { alt: string; style: CSSProperties }) {
  return <div className="tcdc-logo" style={style}><div className="tcdc-logo-in">
    <img src={U('title-base')} alt={alt} style={{ left: 0, top: 0, width: s(719), height: s(275) }}/>
    <img className="tcdc-logo-gift" src={U('title-gift')} alt="" style={{ left: s(510), top: s(16), width: s(130), height: s(104) }}/>
    <Glint src={U('title')}/>
    {TWINKLES.map(([x, y, r], i) => <i key={i} className="tcdc-twinkle" aria-hidden="true" style={{ left: s(x), top: s(y), width: s(r), height: s(r), animationDelay: `${i * .83}s` }}/>)}
  </div></div>;
}

// Sao điểm bay từ ô trúng (hoặc quỹ Jackpot, ô -1) về ô TỔNG ĐIỂM ĐANG CÓ.
const TOTAL = [1593, 778] as const, POT = [1531, 155] as const;
export function FlyStars({ from, slots }: { from: number[]; slots: [number, number][] }) {
  return <>{from.map(i => { const [x, y] = i < 0 ? POT : [slots[i][0] + 38, slots[i][1] + 62], n = from.length > 3 ? 2 : 5;
    return <div key={i} className="tcdc-burst" aria-hidden="true" style={{ left: s(x), top: s(y - 70) }}>
      <i className="tcdc-shock"/>
      {!lite && Array.from({ length: 8 }, (_, k) => <i key={k} className="tcdc-spark" style={{ rotate: `${k * 45 + 12}deg` }}/>)}
      {Array.from({ length: n }, (_, k) => <i key={`f${k}`} className="tcdc-fly" style={{ '--dx': s(TOTAL[0] - x), '--dy': s(TOTAL[1] - y), animationDelay: `${120 + k * 70 + (i < 0 ? 0 : i * 25)}ms` } as CSSProperties}><b/></i>)}
    </div>; })}</>;
}

// Số chạy lên khi được cộng, kèm "+N" bay lên. ready = đã có số thật từ máy chủ (lần đầu không chạy).
export function CountUp({ value, ready, live }: { value: number; ready: boolean; live: boolean }) {
  const [shown, setShown] = useState(value), [gain, setGain] = useState<{ n: number; id: number } | null>(null);
  const last = useRef({ value, ready }), id = useRef(0);
  useEffect(() => {
    const was = last.current; last.current = { value, ready };
    if (!live || !was.ready || !ready || value <= was.value) { setShown(value); return; }
    const from = was.value; let raf = 0, t0 = 0;
    const step = (t: number) => { t0 ||= t; const k = Math.min(1, Math.max(0, (t - t0 - 450) / 650)); setShown(Math.round(from + (value - from) * (1 - (1 - k) ** 3))); if (k < 1) raf = requestAnimationFrame(step); };
    raf = requestAnimationFrame(step);
    setGain({ n: value - from, id: ++id.current });
    return () => { cancelAnimationFrame(raf); };
  }, [value, ready, live]);
  return <>{shown.toLocaleString('vi-VN')}{live && gain && <em key={gain.id} className="tcdc-gain" aria-hidden="true" onAnimationEnd={() => setGain(null)}>+{gain.n.toLocaleString('vi-VN')}</em>}</>;
}

// Các khối bên dưới (data-rise) hiện dần khi cuộn tới; mỗi khối một lần; data-in = đang trong khung nhìn, gói quà chỉ nhấp nhô lúc đó. Chỉ ẩn trước khi trang có lớp tcdc-live nên tắt hiệu ứng là thấy hết.
export function useRise(page: RefObject<HTMLElement | null>, live: boolean) {
  useEffect(() => {
    const root = page.current;
    if (!root || !live) return;
    const io = new IntersectionObserver(list => { for (const e of list) { const el = e.target as HTMLElement; if (e.isIntersecting) { el.dataset.seen = '1'; el.dataset.in = '1'; } else delete el.dataset.in; } }, { root });
    root.querySelectorAll<HTMLElement>('[data-rise]').forEach(el => io.observe(el));
    return () => io.disconnect();
  }, [page, live]);
}

// Pháo giấy trong hộp CHÚC MỪNG: hai khẩu hai bên bắn vào giữa. big = trúng lớn / lên cấp; coins = trúng Jackpot (đồng vàng rơi).
const PAPER = ['#e30613', '#ff5a4d', '#0f8a3c', '#37c76a', '#ffd23d', '#fff6d8'], GOLD = ['#ffd23d', '#ffb800', '#ffe9a0'];
export function Confetti({ big = false, coins = false }: { big?: boolean; coins?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const cv = ref.current, g = cv?.getContext('2d');
    if (!cv || !g) return;
    const w = cv.width = Math.max(1, cv.clientWidth), h = cv.height = Math.max(1, cv.clientHeight), k = Math.max(.45, w / 1905), life = coins ? 4.2 : big ? 3.4 : 2.4;
    const total = Math.round((coins ? 190 : big ? 150 : 56) * (lite ? .5 : 1)), colors = coins ? GOLD : PAPER;
    const bits = Array.from({ length: total }, (_, i) => { const left = i % 2 === 0, a = (left ? -62 : -118) * Math.PI / 180 + (Math.random() - .5) * .75, v = h * (.95 + Math.random() * .85);
      return { x: left ? w * .1 : w * .9, y: h * .86, vx: Math.cos(a) * v * .95, vy: Math.sin(a) * v, r: (coins ? 9 : 6 + Math.random() * 6) * k, q: Math.random() * 6.28, dq: (Math.random() - .5) * 9, f: 3 + Math.random() * 6, c: colors[i % colors.length], t: -(coins ? Math.random() * 1.1 : big ? Math.random() * .5 : Math.random() * .12) }; });
    let raf = 0, last = 0, age = 0;
    const draw = (now: number) => {
      const dt = last ? Math.min(.05, (now - last) / 1000) : 0; last = now; age += dt;
      g.clearRect(0, 0, w, h);
      for (const b of bits) {
        b.t += dt; if (b.t < 0) continue;
        const drag = Math.exp(-1.25 * dt); b.vx *= drag; b.vy = b.vy * drag + h * 1.15 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.q += b.dq * dt;
        const flip = Math.cos(b.t * b.f), fade = Math.min(1, Math.max(0, (life - age) / .6));
        g.globalAlpha = fade; g.fillStyle = b.c;
        g.setTransform(Math.cos(b.q), Math.sin(b.q), -Math.sin(b.q) * flip, Math.cos(b.q) * flip, b.x, b.y);
        if (coins) { g.beginPath(); g.arc(0, 0, b.r, 0, 6.29); g.fill(); g.fillStyle = '#fff3'; g.beginPath(); g.arc(0, 0, b.r * .62, 0, 6.29); g.fill(); }
        else g.fillRect(-b.r, -b.r * .6, b.r * 2, b.r * 1.2);
      }
      g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1;
      if (age < life) raf = requestAnimationFrame(draw); else g.clearRect(0, 0, w, h);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [big, coins]);
  return <canvas ref={ref} className="tcdc-confetti" aria-hidden="true"/>;
}
