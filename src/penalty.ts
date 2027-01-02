// Penalty (src/PenaltyPage.tsx): kiểu dữ liệu trao đổi với máy chủ + toạ độ sân khấu + đường bay để diễn.
// Luật / công thức nằm ở src/penaltyEngine.ts (bộ máy kiểu FC Online, 2026-12-07); máy chủ tính kết quả bằng bản SQL giống hệt
// (supabase/migrations/202612070001_fco_penalty_fco.sql). Vị trí tính theo % sân khấu 16:10, khớp hình vẽ khung thành:
// cột trái 24%, cột phải 76%, xà ngang 20%, vạch cầu môn 56% (theo chiều cao).
import { DIVES, HITBOXES, TUNING, bestDive, diveSide, isDive, isKickKind } from './penaltyEngine';
import type { Dive, KickKind, KickOutcome } from './penaltyEngine';

export type PenaltyStart = { streak: number; best: number };
// Người sút gửi (đã khoá hướng ở progress 0,75): kiểu sút, lực 0…1, hướng −1…1.
export type KickShot = { kind: KickKind; power: number; x: number };
// Thủ môn gửi: vị trí trên vạch vôi, hướng đổ người, thời điểm (ms so với lúc bóng rời chân, âm = đổ trước).
export type KickDive = { pos: number; dive: Dive; dt: number };
// Kết quả một quả (máy chủ): điểm rơi cuối (fx, fy) sau sai số + lựa chọn thủ môn + phân xử.
export type KickResult = { outcome: KickOutcome; shot: KickShot & { fx: number; fy: number }; dive: KickDive; pressure?: boolean };
// Đấu máy: thêm chuỗi / kỷ lục / hết lượt.
export type PenaltyRun = KickResult & { streak: number; best: number; over: boolean };
// Vai trò: cầu thủ sút hoặc thủ môn, đổi được giữa hai lượt; sút vào hay bắt được đều +1 chuỗi.
export type PenaltyRole = 'shooter' | 'keeper';

// Điểm trên khung thành (x −1…1, y 0…1; ngoài khoảng là ra ngoài / vọt xà) → vị trí trên sân khấu (%). Ngoài khung thì kẹp trong màn.
export const aimToStage = (x: number, y: number) => ({ left: 50 + Math.max(-1.9, Math.min(1.9, x)) * 23.5, top: 52.5 - Math.max(0, Math.min(1.7, y)) * 28.5 });
// Đứng trên vạch vôi: vị trí ngang của thủ môn (đơn vị khung thành) → % sân khấu.
export const keeperLeft = (pos: number) => 50 + pos * 23.5;
// Tư thế thủ môn khi đổ người: thân người nằm giữa phần hitbox phía xa (với tới), cao theo tâm hitbox.
export function diveStage(dive: Dive, pos: number) {
  const b = HITBOXES[dive], side = diveSide(dive);
  const cx = pos + (side < 0 ? b.x0 + (b.x1 - b.x0) * .38 : side > 0 ? b.x0 + (b.x1 - b.x0) * .62 : (b.x0 + b.x1) / 2), cy = (b.y0 + b.y1) / 2;
  const rotate = dive.startsWith('up_') ? -26 : dive.startsWith('down_') ? 8 : side ? -6 : 0;
  return { left: keeperLeft(cx), bottom: side ? Math.max(42.5, 39.8 + 28.5 * cy) : dive === 'up' ? 54 : 44, rotate, side, lying: side !== 0 };
}

export type Point = { left: number; top: number };
export type DivePose = ReturnType<typeof diveStage>;

// ----- Khớp hình với kết quả (2026-12-07) -----
// Găng tay của tư thế thủ môn trên sân (% left / top). Hình: KeeperDive rộng 19% sân (viewBox 110 × 56, găng ở x ≈ 98), KeeperReady rộng 10,5%
// (viewBox 64 × 84, găng ở hai bên x = 5 / 59, y = 19); xoay quanh 50% 85% như CSS .pk-keeper. Đơn vị dọc đổi theo tỉ lệ sân 16:10.
const ASPECT = 10 / 16;
const size = (s: DivePose) => { const W = s.lying ? 19 : 10.5; return { W, H: s.lying ? W * 56 / 110 : W * 84 / 64 }; };
// Điểm trong hình thủ môn (lx: ngang so với tâm, ly: cao so với tâm xoay — đơn vị bề ngang sân, hình hướng phải) → điểm trên sân.
function poseToStage(s: DivePose, lx: number, ly: number, side: number): Point {
  const { H } = size(s), r = (s.lying ? s.rotate : 0) * Math.PI / 180;
  const x = (lx * Math.cos(r) + ly * Math.sin(r)) * side, y = -lx * Math.sin(r) + ly * Math.cos(r);
  return { left: s.left + x, top: 100 - (s.bottom + .15 * H / ASPECT + y / ASPECT) };
}
const lyingSide = (s: DivePose, toward?: Point) => s.lying ? (s.side < 0 ? -1 : 1) : (toward && toward.left < s.left ? -1 : 1);
export function glovePoint(s: DivePose, toward?: Point): Point {
  const { W, H } = size(s);
  return s.lying ? poseToStage(s, (98 / 110 - .5) * W, (1 - 19 / 56) * H - .15 * H, lyingSide(s))
    : poseToStage(s, (27 / 64) * W, (1 - 19 / 84) * H - .15 * H, lyingSide(s, toward));
}
// Thân thủ môn như một đoạn thẳng (đổ người: từ bàn chân tới găng; đứng: từ gối lên đầu) — bóng sát đoạn này là trúng người.
function bodySegment(s: DivePose): [Point, Point] {
  const { W, H } = size(s);
  return s.lying ? [poseToStage(s, -.42 * W, (1 - 33 / 56) * H - .15 * H, lyingSide(s)), glovePoint(s)]
    : [poseToStage(s, 0, .05 * H, 1), poseToStage(s, 0, .7 * H, 1)];
}
const BODY_HALF = 2.6, BODY_CLEAR = 4.5;   // nửa bề dày thân; khoảng cách thân ↔ bóng tối thiểu khi bóng vào lưới (đơn vị bề ngang sân)
// Khoảng cách bóng ↔ thân + điểm gần nhất trên thân.
function bodyGap(s: DivePose, ball: Point) {
  const [p, q] = bodySegment(s), vx = q.left - p.left, vy = (q.top - p.top) * ASPECT, wx = ball.left - p.left, wy = (ball.top - p.top) * ASPECT;
  const t = Math.max(0, Math.min(1, (wx * vx + wy * vy) / (vx * vx + vy * vy || 1)));
  return { d: Math.hypot(wx - t * vx, wy - t * vy), at: { left: p.left + t * vx, top: p.top + t * vy / ASPECT } };
}
// Khoảng cách găng ↔ bóng theo đơn vị bề ngang sân.
const gap = (a: Point, b: Point) => Math.hypot(a.left - b.left, (a.top - b.top) * ASPECT);
// Bắt được / chạm tay vẫn vào (contact): bóng trúng thân thì giữ nguyên; không thì kéo thủ môn về phía bóng (tối đa 7% sân) và cho bóng chạm đúng găng.
// Bóng vào lưới / ra ngoài / dội cột: đẩy thủ môn ra để găng cách bóng ≥ 6% sân, thân ≥ 4,5% (không chạm bóng trên hình).
// Bóng yếu (weak = shotWeakness, 2027-01-02): thủ môn kịp với lại nên được kéo xa hơn, bóng không phải bẻ về găng.
export const GLOVE_CLEAR = 6, GLOVE_PULL = 7, GLOVE_PULL_WEAK = 24;
export function fitDive(s: DivePose, ball: Point, contact: boolean, weak = 0): { pose: DivePose; ball: Point } {
  const g = glovePoint(s, ball), d = gap(g, ball);
  const move = (dx: number, dyTop: number) => ({ ...s, left: Math.max(18, Math.min(82, s.left + dx)), bottom: Math.max(38, Math.min(62, s.bottom - dyTop)) });
  if (contact) {
    // Bóng đã trúng thân thủ môn: giữ đúng điểm rơi (thân chắn bóng), không kéo về găng.
    if (bodyGap(s, ball).d <= BODY_HALF) return { pose: s, ball };
    const pull = GLOVE_PULL + (GLOVE_PULL_WEAK - GLOVE_PULL) * Math.min(1, weak * 2), k = d > pull ? pull / d : 1;
    const pose = move((ball.left - g.left) * k, (ball.top - g.top) * k);
    return { pose, ball: glovePoint(pose, ball) };
  }
  // Không chạm: dời thủ môn ít nhất có thể (ngang hoặc dọc, mỗi bước 0,5% sân) tới khi găng cách ≥ GLOVE_CLEAR và thân cách ≥ BODY_CLEAR.
  const clear = (q: DivePose) => gap(glovePoint(q, ball), ball) >= GLOVE_CLEAR && bodyGap(q, ball).d >= BODY_CLEAR;
  let pose = s;
  if (!clear(s)) {
    const dirs: [number, number][] = [[Math.sign(s.left - ball.left) || 1, 0], [-(Math.sign(s.left - ball.left) || 1), 0], [0, -1], [0, 1]];
    search: for (let m = .5; m <= 20; m += .5) for (const [dx, dy] of dirs) {
      const q = { ...s, left: s.left + dx * m, bottom: s.bottom + dy * m / ASPECT };
      if (q.left < 14 || q.left > 86 || q.bottom < 36 || q.bottom > 64) continue;
      if (clear(q)) { pose = q; break search; }
    }
  }
  return { pose, ball };
}
export const BALL_SPOT: Point = { left: 50, top: 87 };
// Điểm bóng "bay thẳng" lúc chưa lộ hướng (vai thủ môn đấu máy: máy chủ chỉ trả cú sút sau khi thủ môn chốt).
export const NEUTRAL_SPOT: Point = { left: 50, top: 74 };
// Hệ số làm chậm khi diễn (bóng thật bay 0,3–0,5 s, quá nhanh để xem).
export const FLIGHT_VISUAL = 1.25;
// Đường bay: bậc hai từ a tới đích; thường vòng cung nhẹ, cứa lòng cong ra rồi cuộn vào (độ xoáy TUNING.FINESSE_CURVE), panenka bổng cao.
export function flightPath(kind: KickKind, to: Point, from: Point = BALL_SPOT) {
  const side = to.left > 50.5 ? 1 : to.left < 49.5 ? -1 : 1;
  const mid = { left: (from.left + to.left) / 2, top: (from.top + to.top) / 2 };
  const top = Math.min(from.top, to.top);
  if (kind === 'finesse') return { left: mid.left - side * TUNING.FINESSE_CURVE * 80, top: top - 10 };
  if (kind === 'panenka') return { left: mid.left, top: top - 30 };
  return { left: mid.left, top: top - 12 };
}
export const bezier = (a: Point, c: Point, b: Point, t: number): Point => ({
  left: (1 - t) ** 2 * a.left + 2 * (1 - t) * t * c.left + t ** 2 * b.left,
  top: (1 - t) ** 2 * a.top + 2 * (1 - t) * t * c.top + t ** 2 * b.top,
});
// Bóng chạm xà (|y − 1| nhỏ) hay chạm cột dọc.
export const hitsBar = (x: number, y: number) => Math.abs(y - 1) <= TUNING.BAR_BAND && Math.abs(x) <= 1 + TUNING.POST_BAND && Math.abs(Math.abs(x) - 1) > TUNING.POST_BAND;
// Sau khi chạm cột / xà: bật ra ngoài (cột) hoặc lên khán đài (xà).
export function reboundFrom(hit: Point, bar: boolean) {
  if (bar) return { left: hit.left + (hit.left - 50) * .3, top: 2 };
  const out = hit.left >= 50 ? 1 : -1;
  return { left: hit.left + out * 13, top: Math.min(70, hit.top + 18) };
}

// Dữ liệu cũ (quả đối kháng đá trước 202612070001: shot {x, y, kind cũ}, dive {x, y}) → kết quả kiểu mới để vẫn diễn được.
export type LooseShot = { kind?: string; power?: number; x?: number; y?: number; fx?: number; fy?: number; res?: string };
export type LooseDive = { pos?: number; dive?: string; dt?: number; x?: number; y?: number };
const OUTCOMES: KickOutcome[] = ['goal', 'deflected', 'saved', 'post', 'miss'];
export function toKickResult(shot: LooseShot, dive: LooseDive, o?: 'goal' | 'save' | 'miss'): KickResult {
  const kind: KickKind = isKickKind(shot.kind) ? shot.kind : shot.kind === 'curl' || shot.kind === 'trivela' ? 'finesse' : 'normal';
  const x = shot.x ?? 0, fx = shot.fx ?? x, fy = shot.fy ?? shot.y ?? .4;
  const outcome: KickOutcome = OUTCOMES.includes(shot.res as KickOutcome) ? shot.res as KickOutcome : o === 'goal' ? 'goal' : o === 'save' ? 'saved' : 'miss';
  const d: Dive = isDive(dive.dive) ? dive.dive : bestDive(dive.x ?? 0, dive.y ?? .3);
  return { outcome, shot: { kind, power: shot.power ?? .7, x, fx, fy }, dive: { pos: dive.pos ?? 0, dive: d, dt: dive.dt ?? 0 } };
}
export { DIVES };
