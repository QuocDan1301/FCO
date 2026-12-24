import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { GATE_STILL, openVideoUrl, preloadOpenVideo } from './cinema/openVideos';
import { tintMatrix } from './cinema/VideoTunnel';
import { GATE_CROSS, OPENING_ENTRY } from './cinema/timeline';
import { isTouchPhone, videoCapable } from './device';

// Cửa hầm ở màn chuẩn bị mở gói (2026-12-23): mặt tiền + miệng hầm dựng bằng Blender cùng kiểu với đường hầm mở thẻ (D:\FCOvv-tmp\packfx\gate.py).
// Mọi máy: ảnh tĩnh GATE_STILL vẽ lên canvas, nhuộm sẵn màu mùa (một lần, không dùng bộ lọc lúc chạy). Máy đủ mạnh thêm hai video:
// vòng lặp lúc chờ và đoạn "bật nguồn → lao vào cửa" phát từ lúc thẻ bắt đầu xoay; không có video thì phóng to ảnh tĩnh bằng CSS như trước.
// Tâm miệng hầm nằm giữa khung (thẻ đứng ở 50% / 51%), miệng hầm cao 52% khung: xem PROJ trong gate.py.
// art: ảnh nền mùa của gói, hiện trên hai màn LED hai bên cửa (phần tử HTML cộng sáng lên phông, bám theo camera lúc lao vào cửa).
const mode = (quick: boolean) => quick ? 'quick' : 'standard';
// Mốc tính từ lúc thẻ bắt đầu xoay (ms): lúc camera bắt đầu lao vào cửa (--dive-at trong App) và lúc sang hầm.
export function gateTimes(quick: boolean) {
  const entry = OPENING_ENTRY[mode(quick)], burst = entry.flip * .26 + entry.glitch;
  return { dive: entry.flip + entry.glitch - burst * .25, end: entry.flip + GATE_CROSS[mode(quick)] };
}
const STD = gateTimes(false);
// Thời điểm trong video (quay theo mốc bản thường) ứng với thời gian đã trôi của bản đang chạy + tốc độ phát của đoạn đó.
export function gateVideoTime(elapsed: number, quick: boolean) {
  const now = gateTimes(quick);
  if (elapsed < now.dive) { const rate = STD.dive / now.dive; return { ms: elapsed * rate, rate }; }
  const rate = (STD.end - STD.dive) / (now.end - now.dive);
  return { ms: Math.min(STD.end, STD.dive + (elapsed - now.dive) * rate), rate };
}
// Hai màn LED hai bên cửa hầm mang ảnh nền mùa (mỗi bên nửa ảnh). Trong gate.py chúng là hai mặt đen phẳng, vuông góc trục nhìn
// (x 10,6–15,9 m, y 1,5–7,7 m, z 15,67) nên hình chiếu luôn là hình chữ nhật: tính lại theo vị trí camera ở từng thời điểm của video
// (camera đứng yên tới mốc lao vào cửa rồi tiến theo u^2,6, như campos() trong gate.py). Trả về phần của khung 16:9.
const WING = { x0: 10.6, x1: 15.9, y0: 1.5, y1: 7.7, z: 15.67 }, CAM = { z0: 35, z1: 6, y0: 2.6, y1: 4.2, aimY: 4.7, aimZ: 15.6, tan: Math.tan(25 * Math.PI / 180) };
const CAM_SHIFT = (CAM.aimY - CAM.y0) / (2 * (CAM.z0 - CAM.aimZ) * CAM.tan);
export function wingRect(ms: number) {
  const u = Math.min(1, Math.max(0, (ms - STD.dive) / (STD.end - STD.dive))), p = u ** 2.6;
  const depth = CAM.z0 + (CAM.z1 - CAM.z0) * p - WING.z, eye = CAM.y0 + (CAM.y1 - CAM.y0) * p;
  if (depth < 1) return null;
  const h = 2 * depth * CAM.tan, w = h * 16 / 9, left = .5 + WING.x0 / w;
  return left >= 1 ? null : { left, width: (WING.x1 - WING.x0) / w, top: .5 + CAM_SHIFT - (WING.y1 - eye) / h, height: (WING.y1 - WING.y0) / h };
}
const canUseVideo = () => videoCapable();

type Props = { flipping: boolean; quick: boolean; light: boolean; medium?: boolean; reduced: boolean; accent?: string; art?: string };
export default function ReadyTunnel({ flipping, quick, light, medium = false, reduced, accent, art }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null), loopRef = useRef<HTMLVideoElement>(null), runRef = useRef<HTMLVideoElement>(null), wingsRef = useRef<HTMLDivElement>(null);
  // Đặt hai màn LED theo thời điểm video (ms); ra khỏi khung thì ẩn.
  const placeWings = (ms: number) => {
    const box = wingsRef.current, rect = wingRect(ms);
    if (!box) return;
    box.style.visibility = rect ? '' : 'hidden';
    if (!rect) return;
    for (const [name, value] of [['--wl', rect.left], ['--ww', rect.width], ['--wt', rect.top], ['--wh', rect.height]] as const) box.style.setProperty(name, `${(value * 100).toFixed(3)}%`);
  };
  useLayoutEffect(() => { if (!flipping) placeWings(0); }, [flipping]);
  // medium (bản mở thẻ Trung bình): cửa hầm dùng ảnh tĩnh như bản giảm lag, không tải hai video cửa hầm.
  const heavy = useMemo(() => !light && !medium && !reduced && canUseVideo(), [light, medium, reduced]);
  const [videos, setVideos] = useState(() => heavy && !!openVideoUrl('gate') && !!openVideoUrl('gateRun'));
  const [painted, setPainted] = useState(false), [running, setRunning] = useState(false);
  const tint = accent ? tintMatrix(accent) : null;
  useEffect(() => {
    if (!heavy || videos) return;
    let alive = true;
    void Promise.all([preloadOpenVideo('gate'), preloadOpenVideo('gateRun')]).then(ok => { if (alive && ok.every(Boolean)) setVideos(true); });
    return () => { alive = false; };
  }, [heavy, videos]);
  // Ảnh tĩnh: nhuộm màu mùa ngay trên điểm ảnh (cùng ma trận với video), điện thoại vẽ ở cỡ nhỏ hơn.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let alive = true;
    const image = new Image();
    image.onload = () => {
      if (!alive) return;
      const small = isTouchPhone(), w = small ? 1280 : image.naturalWidth, h = small ? 720 : image.naturalHeight;
      canvas.width = w; canvas.height = h;
      const ctx = canvas.getContext('2d', { willReadFrequently: false });
      if (!ctx) return;
      ctx.drawImage(image, 0, 0, w, h);
      if (tint) {
        try {
          const m = tint.split(' ').map(Number), data = ctx.getImageData(0, 0, w, h), px = data.data;
          for (let i = 0; i < px.length; i += 4) {
            const r = px[i], g = px[i + 1], b = px[i + 2];
            px[i] = m[0] * r + m[1] * g; px[i + 1] = m[5] * r + m[6] * g; px[i + 2] = m[10] * r + m[11] * g + b;
          }
          ctx.putImageData(data, 0, 0);
        } catch { /* ảnh khác nguồn không đọc được điểm ảnh: giữ màu gốc */ }
      }
      setPainted(true);
    };
    image.src = GATE_STILL;
    return () => { alive = false; };
  }, [tint]);
  // Thẻ bắt đầu xoay: phát đoạn bật nguồn → lao vào cửa, bám theo đồng hồ (bản nhanh đổi tốc độ phát theo từng đoạn).
  useEffect(() => {
    const video = runRef.current;
    if (!flipping || !videos || !video || video.readyState < 2) { setRunning(false); return; }
    const started = performance.now();
    let frame = 0;
    video.currentTime = 0;
    void video.play().catch(() => setRunning(false));
    setRunning(true);
    loopRef.current?.pause();
    const follow = () => {
      frame = requestAnimationFrame(follow);
      const { ms, rate } = gateVideoTime(performance.now() - started, quick), drift = ms / 1000 - video.currentTime;
      placeWings(video.currentTime * 1000);
      if (video.ended || ms >= STD.end) return;
      if (Math.abs(drift) > .25) video.currentTime = ms / 1000;
      else video.playbackRate = Math.min(4, Math.max(.25, rate * (1 + Math.max(-.3, Math.min(.3, drift * 2)))));
    };
    frame = requestAnimationFrame(follow);
    return () => { cancelAnimationFrame(frame); video.pause(); };
  }, [flipping, videos, quick]);
  useEffect(() => { if (!flipping && videos) void loopRef.current?.play().catch(() => {}); }, [flipping, videos]);
  const filter = tint ? 'url(#rt-tint)' : undefined;
  return <div className={`ready-tunnel ${painted ? 'rt-painted' : ''} ${running ? 'rt-running' : ''}`} data-gate={running ? 'video' : videos ? 'loop' : 'still'} aria-hidden="true">
    {tint && videos && <svg width="0" height="0" aria-hidden="true"><filter id="rt-tint" colorInterpolationFilters="sRGB"><feColorMatrix type="matrix" values={tint}/></filter></svg>}
    <canvas ref={canvasRef} className="rt-plate rt-still"/>
    {videos && <video ref={loopRef} className="rt-plate rt-loop" style={{ filter }} src={openVideoUrl('gate')} muted loop autoPlay playsInline preload="auto" disablePictureInPicture/>}
    {videos && <video ref={runRef} className="rt-plate rt-run" style={{ filter }} src={openVideoUrl('gateRun')} muted playsInline preload="auto" disablePictureInPicture/>}
    <div ref={wingsRef} className="rt-wings">{(['left', 'right'] as const).map(side => <i key={side} className={`rt-wing ${side}`} style={art ? { backgroundImage: `url("${art}")` } : undefined}/>)}</div>
    {flipping && !running && <span className="rt-gate-light"/>}
  </div>;
}
