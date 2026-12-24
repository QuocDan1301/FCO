import { useEffect, useRef } from 'react';

// Pháo của sân khấu kết quả (2026-12-23): một canvas phủ khung phông 16:9, cộng sáng lên phông (mix-blend-mode: screen).
// - Pháo hoa: quả pháo bay lên từ sau tường LED rồi nổ trên trời — nổ tròn, nổ rủ (vệt dài rơi chậm), nổ vòng; màu theo tông pháo + màu mùa.
//   Lúc màn kết quả vừa hiện có một loạt 5 quả bắn dồn.
// - Pháo phun tia (fountains, chỉ khi thẻ đủ giá trị để có máy phun): 4 ống đặt trên mép tường LED, phun theo đợt.
// Hạt là đoạn thẳng nối vị trí cũ → mới; vệt đuôi nhờ làm mờ dần khung trước (không xoá hẳn). Toạ độ theo canvas 800 × 450.
export type PyroTone = 'gold' | 'silver' | 'purple';
const PALETTE: Record<PyroTone, string[]> = {
  gold: ['#ffd98a', '#ffb24d', '#fff2cc'],
  silver: ['#eaf2ff', '#b6ccf2', '#ffffff'],
  purple: ['#ff9dff', '#c08cff', '#fde8ff'],
};
const W = 800, H = 450, MAX_STARS = 1100;
// Mép trên của tường LED theo x (0–1): thấp nhất ở giữa, cao dần ra hai bên (wall.py).
const wallTop = (x: number) => .325 - ((x - .5) * 2) ** 2 * .15;
const FOUNTAINS = [.165, .345, .655, .835];
type Star = { x: number; y: number; vx: number; vy: number; age: number; life: number; color: string; drag: number; gravity: number; size: number; twinkle: boolean };
type Shell = { x: number; from: number; apex: number; age: number; time: number; color: string; kind: number };

export default function StagePyro({ tone, accent, fountains, paused }: { tone: PyroTone; accent: string; fountains: boolean; paused: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current, ctx = canvas?.getContext('2d');
    if (paused || !canvas || !ctx) return;
    canvas.width = W; canvas.height = H;
    const colors = [...PALETTE[tone], accent, '#ffffff'], warm = PALETTE[tone];
    const pick = (list: string[]) => list[Math.floor(Math.random() * list.length)];
    const stars: Star[] = [], shells: Shell[] = [];
    let last = performance.now(), frame = 0, clock = 0, nextShell = .05, salvo = 5, spray = 0;
    const launch = () => {
      const x = .1 + Math.random() * .8;
      shells.push({ x: x * W, from: wallTop(x) * H, apex: (.05 + Math.random() * .16) * H, age: 0, time: .5 + Math.random() * .28, color: pick(colors), kind: Math.floor(Math.random() * 3) });
    };
    const burst = (shell: Shell) => {
      if (stars.length > MAX_STARS) return;
      const { x, apex: y, kind, color } = shell, second = pick(colors);
      const count = kind === 1 ? 56 : kind === 2 ? 44 : 84;
      for (let i = 0; i < count; i++) {
        const angle = kind === 2 ? i / count * Math.PI * 2 : Math.random() * Math.PI * 2;
        const speed = kind === 1 ? 110 + Math.random() * 60 : kind === 2 ? 205 : 150 * Math.sqrt(Math.random()) + 90;
        stars.push({ x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed * (kind === 2 ? .82 : 1), age: 0, life: kind === 1 ? 1.7 + Math.random() * .7 : 1 + Math.random() * .6,
          color: kind === 1 ? pick(warm) : i % 5 === 0 ? second : color, drag: kind === 1 ? 1.5 : 2.3, gravity: kind === 1 ? 72 : 42, size: kind === 1 ? 1.6 : 2.1, twinkle: kind !== 1 && i % 3 === 0 });
      }
      // Lõi nổ nhỏ màu thứ hai trong quả nổ vòng + chớp sáng tại tâm.
      if (kind === 2) for (let i = 0; i < 26; i++) { const angle = Math.random() * Math.PI * 2, speed = 40 + Math.random() * 70; stars.push({ x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, age: 0, life: .8 + Math.random() * .4, color: second, drag: 2.3, gravity: 42, size: 1.3, twinkle: true }); }
      const flash = ctx.createRadialGradient(x, y, 0, x, y, 70);
      flash.addColorStop(0, '#ffffffcc'); flash.addColorStop(.3, `${color}88`); flash.addColorStop(1, `${color}00`);
      ctx.globalAlpha = 1; ctx.fillStyle = flash; ctx.fillRect(x - 70, y - 70, 140, 140);
    };
    const tick = (now: number) => {
      frame = requestAnimationFrame(tick);
      const dt = Math.min(.05, (now - last) / 1000); last = now; clock += dt;
      // Làm mờ khung trước thay vì xoá: hạt để lại vệt đuôi.
      ctx.globalCompositeOperation = 'destination-out'; ctx.globalAlpha = 1 - Math.exp(-dt * 9); ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
      ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
      if (clock >= nextShell) { launch(); nextShell = clock + (salvo-- > 0 ? .1 + Math.random() * .08 : .45 + Math.random() * .75); }
      for (let i = shells.length - 1; i >= 0; i--) {
        const shell = shells[i], before = 1 - (1 - shell.age / shell.time) ** 2; shell.age += dt;
        const k = Math.min(1, shell.age / shell.time), after = 1 - (1 - k) ** 2, y0 = shell.from + (shell.apex - shell.from) * before, y1 = shell.from + (shell.apex - shell.from) * after;
        ctx.globalAlpha = .7; ctx.strokeStyle = '#fff1d0'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(shell.x, y0); ctx.lineTo(shell.x, y1); ctx.stroke();
        if (k >= 1) { shells.splice(i, 1); burst(shell); }
      }
      if (fountains && clock % 3.3 < 2) {
        spray += dt * 85 * FOUNTAINS.length;
        while (spray >= 1 && stars.length < MAX_STARS) {
          spray -= 1;
          const x = FOUNTAINS[Math.floor(Math.random() * FOUNTAINS.length)], side = (Math.random() - .5) * 2;
          stars.push({ x: x * W, y: wallTop(x) * H, vx: side * 34, vy: -(150 + Math.random() * 110), age: 0, life: .5 + Math.random() * .45, color: pick(warm), drag: .5, gravity: 300, size: 1.1, twinkle: false });
        }
      }
      for (let i = stars.length - 1; i >= 0; i--) {
        const star = stars[i]; star.age += dt;
        if (star.age >= star.life) { stars[i] = stars[stars.length - 1]; stars.pop(); continue; }
        const x = star.x, y = star.y, slow = Math.exp(-star.drag * dt);
        star.vx *= slow; star.vy = star.vy * slow + star.gravity * dt; star.x += star.vx * dt; star.y += star.vy * dt;
        const left = 1 - star.age / star.life;
        ctx.globalAlpha = Math.min(1, left * 1.6) * (star.twinkle && left < .5 ? (Math.random() < .5 ? .15 : 1) : 1);
        ctx.strokeStyle = star.color; ctx.lineWidth = star.size; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(star.x, star.y); ctx.stroke();
        // Đầu hạt sáng trắng để quả nổ không chìm trước dàn đèn pha.
        if (left > .35) { ctx.globalAlpha *= .8; ctx.fillStyle = '#fff'; ctx.fillRect(star.x - star.size * .4, star.y - star.size * .4, star.size * .8, star.size * .8); }
      }
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [tone, accent, fountains, paused]);
  return <canvas ref={ref} className="rs-pyro"/>;
}
