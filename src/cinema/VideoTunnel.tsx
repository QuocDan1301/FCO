import { useEffect, useRef } from 'react';
import type { RefObject } from 'react';
import { INFO_GAP, OPENING_CUES, cameraPose, cameraProgress } from './timeline';
import { drawWorldInfo } from './sceneBadge';
import { placeFlames } from './PackFlames';
import { FLAME_REF_DISTANCE, FLAME_Y, FLAME_Z } from './flames';
import type { FlamePlacement } from './flames';
import { openVideoUrl } from './openVideos';
import type { OpenVideo } from './openVideos';

type Props = { phase: number; season: string; nation: string; position: string; team: string; flag: string; teamLogo?: string; accent?: string; quick: boolean; playing?: boolean; source?: Extract<OpenVideo, 'tunnel' | 'tunnelBl' | 'tunnelPxr'>;
  flames?: RefObject<HTMLDivElement | null>; getElapsed?: () => number; onReady: () => void; onPrepared?: () => void; onFallback: () => void };

// Đường hầm mở thẻ phát bằng video dựng sẵn (xem openVideos.ts). Video ghi đúng dòng thời gian bản thường (camera theo cameraProgress(t, false),
// nâng cao thêm CAM_LIFT trong lòng hầm rộng hơn bản three.js); bản nhanh phát cùng video với tốc độ đổi theo từng đoạn giữa hai mốc
// (mốc i bản nhanh ↔ mốc i bản thường) nên đèn bật, vòng sáng, màn trắng vẫn rơi đúng mốc.
// Cờ / vị trí / logo đội là 3 tấm canvas (drawWorldInfo) ghim vào tâm 3 vòng sáng trong video: mỗi khung hình chiếu vị trí vòng ra màn hình
// theo camera tại đúng thời điểm video đang phát. Màu mùa thẻ: bộ lọc feColorMatrix đổi riêng tông vàng kim của đèn LED trong video
// (VIDEO_GOLD, đo từ khung hình) sang màu accent; trắng, xám và xanh tối giữ nguyên (lớp phủ mix-blend-mode color nhuộm bệt cả khung).
const CAM_LIFT = .6, LOOK_Y = 3.3 + CAM_LIFT, RING_Y = 4.35, BOARD = [6.3, 4.2] as const, BOARD_PX = [768, 512] as const, INFO_AHEAD = 22, FLAME_SIDE = 5.8;
const TAN_HALF_FOV = Math.tan(27 * Math.PI / 180), INFO_FADE = .3;
const STD = OPENING_CUES.standard, QCK = OPENING_CUES.quick;
// Tâm vòng sáng của mốc 3–5: trước vị trí camera ở giữa lượt hiện INFO_AHEAD đơn vị (trùng RINGZ trong tunnel.py).
const RING_Z = [3, 4, 5].map(phase => { const start = STD[phase - 1], span = STD[phase] - start - INFO_GAP.standard; return cameraPose(cameraProgress(start + span / 2, false)).z - INFO_AHEAD; });
// Thời điểm trong video (ms) ứng với thời gian đã chạy của lượt mở + tốc độ phát của đoạn đó.
export function videoTime(elapsed: number, quick: boolean) {
  if (!quick) return { ms: elapsed, rate: 1 };
  let q0 = 0, s0 = 0;
  for (let i = 0; i < QCK.length; i++) {
    const rate = (STD[i] - s0) / (QCK[i] - q0);
    if (elapsed < QCK[i] || i === QCK.length - 1) return { ms: s0 + (elapsed - q0) * rate, rate };
    q0 = QCK[i]; s0 = STD[i];
  }
  return { ms: elapsed, rate: 1 };
}
// Đoạn cuối video bản v2 (campath.py cam2): từ TAIL.from camera tăng tốc đều (z0, v0, a theo mét / giây) tới sát miệng hầm sáng trắng.
const TAIL = { from: 7800, z0: -72.2321, v0: 11.9621, a: 9.102 };
export function videoPose(ms: number) {
  const pose = cameraPose(cameraProgress(ms, false));
  if (ms <= TAIL.from) return pose;
  const t = (ms - TAIL.from) / 1000, z = TAIL.z0 - (TAIL.v0 * t + TAIL.a * t * t / 2);
  return { ...pose, z, lookZ: z + pose.lookZ - pose.z };
}
const VIDEO_GOLD = [1, .80, .45] as const;
// Ma trận tuyến tính giữ trắng (1,1,1) và xanh (0,0,1), đưa VIDEO_GOLD về màu accent (chuẩn hoá kênh lớn nhất = 1, pha 12% trắng cho đèn vẫn sáng).
export function tintMatrix(accent: string) {
  const hex = /^#?([0-9a-f]{6})/i.exec(accent)?.[1] ?? /^#?([0-9a-f]{3})$/i.exec(accent)?.[1].replace(/./g, c => c + c);
  if (!hex) return null;
  const rgb = [0, 2, 4].map(i => parseInt(hex.slice(i, i + 2), 16) / 255), peak = Math.max(...rgb, .05);
  const [r, g, b] = rgb.map(v => v / peak * .88 + .12), k = 1 / (1 - VIDEO_GOLD[1]);
  const row = (target: number, own: number) => k * (target - own);
  return [1 + row(r, 1), -row(r, 1), 0, 0, 0, 1 + row(g, 1), -row(g, 1), 0, 0, 0, row(b, VIDEO_GOLD[2]), -row(b, VIDEO_GOLD[2]), 1, 0, 0, 0, 0, 0, 1, 0].map(v => +v.toFixed(4)).join(' ');
}
const soft = (t: number) => { const c = Math.min(1, Math.max(0, t)); return c * c * c * (c * (c * 6 - 15) + 10); };

export default function VideoTunnel(props: Props) {
  const host = useRef<HTMLDivElement>(null), videoRef = useRef<HTMLVideoElement>(null);
  const latest = useRef(props); latest.current = props;
  useEffect(() => {
    const container = host.current, video = videoRef.current;
    if (!container || !video) return;
    const boards = [...container.querySelectorAll<HTMLCanvasElement>('.vt-board')];
    let frame = 0, alive = true, prepared = false, started = false, skipped = false, infoKey = '';
    const paint = (i: number) => { const ctx = boards[i].getContext('2d'); if (ctx) drawWorldInfo(ctx, { ...latest.current, phase: 3 + i }, BOARD_PX[0], BOARD_PX[1], () => { if (alive) paint(i); }); };
    const fail = () => { if (alive) { alive = false; latest.current.onFallback(); } };
    video.addEventListener('error', fail);
    const animate = () => {
      if (!alive) return;
      frame = requestAnimationFrame(animate);
      const state = latest.current, playing = state.playing !== false, phase = playing ? state.phase : 0;
      const key = `${state.flag}|${state.nation}|${state.position}|${state.team}|${state.teamLogo}`;
      if (key !== infoKey) { infoKey = key; boards.forEach((_, i) => paint(i)); }
      if (!prepared) { if (video.readyState < 3) return; prepared = true; container.dataset.prepared = 'true'; state.onPrepared?.(); }
      if (!playing) {
        if (started) { started = false; skipped = false; video.pause(); video.currentTime = 0; boards.forEach(board => { board.style.opacity = '0'; }); placeFlames(state.flames?.current, null, null); }
        return;
      }
      if (!started) { started = true; video.currentTime = 0; video.playbackRate = 1; void video.play().catch(() => {}); state.onReady(); }
      const elapsed = state.getElapsed?.() ?? 0, cues = OPENING_CUES[state.quick ? 'quick' : 'standard'];
      // Bỏ qua (tới thẻ trước giờ): dừng video tại chỗ, màn kết quả hiện đè lên.
      if (phase >= 9 && elapsed < cues[8] - 150 && !skipped) { skipped = true; video.pause(); }
      if (!skipped) {
        const want = videoTime(elapsed, state.quick), drift = video.currentTime - want.ms / 1000;
        if (!video.ended && want.ms / 1000 < video.duration) {
          if (Math.abs(drift) > .25) video.currentTime = want.ms / 1000;
          const rate = Math.min(4, Math.max(.25, want.rate * (1 - Math.max(-.2, Math.min(.2, drift * 1.5)))));
          if (Math.abs(video.playbackRate - rate) > .02) video.playbackRate = rate;
          if (video.paused) void video.play().catch(() => {});
        }
      }
      // Camera tại đúng khung video đang hiện; video phủ kín màn (cover) nên tiêu cự tính theo chiều cao khung video.
      const w = container.clientWidth, h = container.clientHeight, videoH = Math.max(h, w * 9 / 16), focal = videoH / 2 / TAN_HALF_FOV;
      const pose = videoPose(video.currentTime * 1000), cy = pose.y + CAM_LIFT;
      let fx = -pose.x, fy = LOOK_Y - cy, fz = pose.lookZ - pose.z; const fl = Math.hypot(fx, fy, fz); fx /= fl; fy /= fl; fz /= fl;
      let rx = -fz, rz = fx; const rl = Math.hypot(rx, rz); rx /= rl; rz /= rl;
      const ux = -rz * fy, uy = rz * fx - rx * fz, uz = rx * fy;
      const project = (x: number, y: number, z: number) => { const vx = x - pose.x, vy = y - cy, vz = z - pose.z, depth = vx * fx + vy * fy + vz * fz; return { depth, x: w / 2 + (vx * rx + vz * rz) / depth * focal, y: h / 2 - (vx * ux + vy * uy + vz * uz) / depth * focal }; };
      boards.forEach((board, i) => {
        let fade = 0;
        if (!skipped && phase === 3 + i) {
          const start = cues[phase - 1], span = cues[phase] - start - INFO_GAP[state.quick ? 'quick' : 'standard'], t = (elapsed - start) / span;
          const at = project(0, RING_Y, RING_Z[i]);
          if (t > 0 && t < 1 && at.depth > 2) {
            fade = soft(Math.min(t / INFO_FADE, (1 - t) / INFO_FADE, 1));
            const scale = BOARD[1] / at.depth * focal / BOARD_PX[1] * (.9 + .1 * soft(t / INFO_FADE));
            board.style.transform = `translate(${(at.x - BOARD_PX[0] / 2).toFixed(1)}px,${(at.y - BOARD_PX[1] / 2).toFixed(1)}px) scale(${scale.toFixed(4)})`;
          }
        }
        board.style.opacity = fade.toFixed(3);
      });
      const flameRoot = state.flames?.current;
      if (flameRoot) {
        const distance = pose.z - FLAME_Z;
        const at = (side: number): FlamePlacement => { if (distance < 1.2) return null; const p = project(side * FLAME_SIDE, FLAME_Y, FLAME_Z); return { x: p.x, y: p.y, k: FLAME_REF_DISTANCE / distance * videoH / h }; };
        placeFlames(flameRoot, at(-1), at(1));
      }
      container.dataset.videoTime = video.currentTime.toFixed(2); container.dataset.cameraZ = pose.z.toFixed(2);
    };
    frame = requestAnimationFrame(animate);
    return () => { alive = false; cancelAnimationFrame(frame); video.removeEventListener('error', fail); video.pause(); };
  }, []);
  // Đường hầm riêng của mùa (tunnelBl, tunnelPxr) đã dựng sẵn màu mùa: phát nguyên, không đổi tông.
  const source = props.source ?? 'tunnel';
  const tint = source === 'tunnel' && props.accent ? tintMatrix(props.accent) : null;
  return <div className="video-tunnel" ref={host} data-renderer="video" data-video={source} data-world-info="true">
    {tint && <svg width="0" height="0" aria-hidden="true"><filter id="vt-tint" colorInterpolationFilters="sRGB"><feColorMatrix type="matrix" values={tint}/></filter></svg>}
    <video ref={videoRef} src={openVideoUrl(source)} style={tint ? { filter: 'url(#vt-tint)' } : undefined} muted playsInline preload="auto" disablePictureInPicture aria-hidden="true"/>
    {[3, 4, 5].map(phase => <canvas key={phase} className="vt-board" width={BOARD_PX[0]} height={BOARD_PX[1]} aria-hidden="true"/>)}
  </div>;
}
