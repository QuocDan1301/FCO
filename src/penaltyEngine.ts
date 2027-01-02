// Bộ máy Penalty kiểu FC Online (người dùng 2026-12-07): máy trạng thái lượt sút, điểm rơi, vòng sai số, hitbox thủ môn, phân xử kết quả.
// File THUẦN (không React, không DOM) để game, test và bản SQL trên máy chủ dùng cùng công thức.
// Kết quả thật do MÁY CHỦ tính bằng bản SQL giống hệt (supabase/migrations/202612070001_fco_penalty_fco.sql, 202612070002, 202701020004; các hàm fco_pk_*):
// game gửi thao tác (kiểu sút, lực, hướng đã khoá / vị trí + hướng đổ người + thời điểm), máy chủ tung sai số + thủ môn / người sút máy
// rồi phân xử. Đổi bất kỳ hằng số nào trong TUNING / HITBOXES phải sửa cả hàm SQL tương ứng (tests/penalty-engine.test.ts +
// supabase/tests/fco-penalty-fco.pglite.mjs so khớp hai bên).
//
// Hệ toạ độ khung thành chuẩn hoá (nhìn từ sau lưng người sút):
//   X: −1 (cột trái) … +1 (cột phải); |X| > 1 là ra ngoài.   Y: 0 (mặt cỏ) … 1 (xà ngang); Y > 1 là vọt xà.

export type KickKind = 'normal' | 'finesse' | 'panenka';
// 8 trạng thái thủ môn: đứng im (bắt giữa thấp) + 7 hướng đổ người.
export type Dive = 'stay' | 'up' | 'left' | 'right' | 'up_left' | 'up_right' | 'down_left' | 'down_right';
// post: chạm cột dọc / xà ngang; deflected: chạm tay thủ môn nhưng vẫn vào (tính là bàn thắng).
export type KickOutcome = 'goal' | 'deflected' | 'saved' | 'post' | 'miss';
export type ShooterStats = { penalties: number; composure: number };
export type KeeperStats = { diving: number; reflexes: number; height: number };
export type Box = { x0: number; x1: number; y0: number; y1: number };

export const KICK_KINDS: KickKind[] = ['normal', 'finesse', 'panenka'];
export const DIVES: Dive[] = ['stay', 'up', 'left', 'right', 'up_left', 'up_right', 'down_left', 'down_right'];
export const isKickKind = (v: unknown): v is KickKind => KICK_KINDS.includes(v as KickKind);
export const isDive = (v: unknown): v is Dive => DIVES.includes(v as Dive);
export const isGoal = (o: KickOutcome) => o === 'goal' || o === 'deflected';

// Chỉ số mặc định (thang 1–130) khi chưa gắn thẻ cầu thủ thật: cả người chơi lẫn đối kháng đều dùng bộ này.
export const DEFAULT_SHOOTER: ShooterStats = { penalties: 100, composure: 100 };
export const DEFAULT_KEEPER: KeeperStats = { diving: 100, reflexes: 100, height: 188 };

// ===================== HẰNG SỐ TINH CHỈNH (cân bằng game ở đây) =====================
export const TUNING = {
  // --- Điều khiển người sút ---
  POWER_FILL_S: 1.0,        // giây giữ nút để thanh lực đi từ 0 lên đầy (1,0)
  AIM_SPEED: 1.5,           // tốc độ chỉnh hướng: đơn vị X mỗi giây khi giữ ← / → (joystick nghiêng hết cỡ cũng vậy)
  AIM_REACH: .86,           // hướng ±1 (giữ hết cỡ) ngắm tới X = ±0,86 — sát cột, sai số dễ đưa bóng ra ngoài / dội cột
  RUNUP_S: 1.1,             // thời gian chạy đà (progress 0 → 1)
  LOCK_AT: .75,             // progress khoá hướng sút; trước mốc này được đổi hướng (fake)
  // --- Độ cao bóng theo kiểu sút ---
  NORMAL_Y: 1.18,           // sút thường: targetY = lực × 1,18 (lực > ~85% dễ vọt xà)
  FINESSE_Y: 1.02,          // cứa lòng: targetY = lực × 1,02
  PANENKA_Y0: .45, PANENKA_Y: .35,   // panenka: targetY = 0,45 + lực × 0,35
  PANENKA_X: .3,            // panenka: thu hướng ngang còn 30%
  // --- Tốc độ bóng (hệ số so với sút thường) + thời gian bay ---
  SPEED: { normal: 1, finesse: .82, panenka: .4 } as Record<KickKind, number>,
  FLIGHT_BASE_S: .62, FLIGHT_POWER_S: .28,   // sút thường: bay (0,62 − 0,28 × lực) giây; chia hệ số tốc độ của kiểu sút
  FINESSE_CURVE: .22,       // độ xoáy (chỉ để vẽ đường cong cứa lòng)
  // --- Vòng tròn sai số (bán kính theo đơn vị khung thành) ---
  ERROR_BASE: .14,          // bán kính gốc ở lực tối ưu (chỉ số 100 → ~0,11 đơn vị khung)
  POWER_SWEET_LO: .6, POWER_SWEET_HI: .8,   // lực tối ưu: sai số nhỏ nhất
  WEAK_ERROR: .6,           // lực < 0,6: +60% sai số cho mỗi 1,0 lực thiếu (tuyến tính)
  OVER_ERROR: 2.2,          // lực > 0,8: × (1 + 2,2 × ((lực − 0,8) / 0,2)²) — đầy lực thì sai số ×3,2
  ERROR_Y: .75,             // sai số theo chiều dọc bằng 75% chiều ngang
  PEN_A: 1.45, PEN_B: .9,   // hệ số chỉ số Sút phạt: 1,45 − 0,9 × penalties / 130 (100 → 0,76; 130 → 0,55)
  STAT_MAX: 130,
  PRESSURE_REF: 110, PRESSURE_K: .6,   // áp lực (lượt 4, 5, sudden death): × (1 + 0,6 × (110 − bản lĩnh) / 110) khi bản lĩnh < 110
  FINESSE_ERROR: .7,        // cứa lòng: giảm 30% bán kính sai số
  // --- Khung thành ---
  POST_BAND: .06,           // |X| cách cột ≤ 0,06 (cột + bán kính bóng) là chạm cột
  BAR_BAND: .05,            // Y cách xà ≤ 0,05 là chạm xà
  // --- Thủ môn ---
  GK_STEP_SPEED: .9,        // tốc độ bước ngang trên vạch vôi (đơn vị X / giây)
  GK_STEP_MAX: .35,         // bước ngang tối đa mỗi bên
  DIVE_WINDOW_MS: 250,      // còn được đổ người tới 250 ms sau khi bóng rời chân (sau đó coi như đứng im)
  REACT_MS: 220,            // đổ người trễ hơn 220 ms sau khi bóng rời chân thì bị phạt phản xạ (2026-12-07: nới từ 150)
  REACT_REFLEX_MS: 1.5,     // mỗi điểm Phản xạ trên 100 nới thêm 1,5 ms
  SHRINK_MIN: .15, SHRINK_MAX: .2, SHRINK_SPAN_MS: 250,   // phạt phản xạ: thu tầm với X 15% → 20% (trễ thêm 250 ms thì tối đa; 2026-12-07: giảm từ 25–40%)
  REACH_DIVING: 250,        // tầm với X × (1 + (Đổ người − 100) / 250)
  HEIGHT_REF: 188, HEIGHT_DIV: 250,   // chiều cao (cm): mép trên hitbox + (cao − 188) / 250
  // Chạm tay vẫn vào (deflected) — 2026-12-07 giảm tần suất: lõi 92% hitbox luôn bắt; chỉ 8% viền ngoài cùng + lực ≥ 0,85
  // + không phải panenka mới bật qua tay vào lưới (cứa lòng lực thấp bị loại nhờ ngưỡng lực).
  CORE: .92,
  DEFLECT_POWER: .85,
  // Bóng yếu (người dùng 2027-01-02: "dùng lực nhẹ đá vòng giữa có tỉ lệ thắng rất cao" — trước đó mọi hướng đổ người đều hở dải giữa khung nên chạm
  // nhẹ vào giữa gần như luôn vào): lực < 0,55 thì bóng đi chậm, thủ môn đã đổ người vẫn kịp với lại — tầm với phía trong nới qua giữa khung, mép dưới hạ xuống.
  WEAK_FROM: .55, WEAK_FULL: .25,   // lực 0,55 chưa yếu → ≤ 0,25 yếu hoàn toàn (không tính panenka)
  WEAK_REACH: .42,          // nới mép trong của các hướng đổ hai bên: −0,12 → tới +0,30 khi yếu hoàn toàn
  WEAK_LOW: 1, WEAK_LOW_UP: .85,    // hạ mép dưới hitbox: đổ ngang về sát cỏ; bật / đổ chéo lên hạ 85%
  // --- Máy (PvE) ---
  AI_GUESS: .45,            // thủ môn máy đoán đúng hướng (trái / giữa / phải) ~45%; máy chủ cộng thêm theo chuỗi (xem SQL)
} as const;

// Hitbox 8 trạng thái, tính tương đối theo vị trí thủ môn trên vạch vôi (gkPosX), chỉ số 100, đổ người đúng lúc.
export const HITBOXES: Record<Dive, Box> = {
  stay:       { x0: -.30, x1: .30, y0: 0, y1: .62 },    // đứng im: bắt bóng giữa, thấp
  up:         { x0: -.32, x1: .32, y0: .45, y1: 1.05 }, // bật lên: bóng giữa, cao
  left:       { x0: -.88, x1: -.12, y0: .18, y1: .7 },  // đổ ngang trái: tầm trung
  right:      { x0: .12, x1: .88, y0: .18, y1: .7 },
  up_left:    { x0: -.92, x1: -.15, y0: .52, y1: 1.05 }, // đổ chéo lên trái: góc chữ A
  up_right:   { x0: .15, x1: .92, y0: .52, y1: 1.05 },
  down_left:  { x0: -.9, x1: -.12, y0: 0, y1: .36 },    // đổ chéo xuống trái: bóng sệt
  down_right: { x0: .12, x1: .9, y0: 0, y1: .36 },
};
export const DIVE_LABEL: Record<Dive, string> = {
  stay: 'Đứng im', up: 'Bật lên', left: 'Đổ trái', right: 'Đổ phải', up_left: 'Trái cao', up_right: 'Phải cao', down_left: 'Trái thấp', down_right: 'Phải thấp',
};
export const KIND_LABEL: Record<KickKind, string> = { normal: 'Sút thường', finesse: 'Cứa lòng', panenka: 'Panenka' };

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const clamp01 = (v: number) => clamp(v, 0, 1);
const stat = (v: number) => clamp(v, 1, TUNING.STAT_MAX);

// ===================== NGƯỜI SÚT =====================
// Điểm ngắm theo kiểu sút + lực + hướng (aim −1…1 đã khoá).
export function shotTarget(kind: KickKind, power: number, aim: number) {
  const p = clamp01(power), x = clamp(aim, -1, 1) * TUNING.AIM_REACH;
  if (kind === 'finesse') return { x, y: p * TUNING.FINESSE_Y };
  if (kind === 'panenka') return { x: x * TUNING.PANENKA_X, y: TUNING.PANENKA_Y0 + p * TUNING.PANENKA_Y };
  return { x, y: p * TUNING.NORMAL_Y };
}
// Hệ số sai số theo lực: 0,6–0,8 tối ưu, yếu hơn tăng tuyến tính, mạnh hơn tăng theo bình phương.
export function powerErrorFactor(power: number) {
  const p = clamp01(power);
  if (p < TUNING.POWER_SWEET_LO) return 1 + (TUNING.POWER_SWEET_LO - p) * TUNING.WEAK_ERROR;
  if (p > TUNING.POWER_SWEET_HI) return 1 + ((p - TUNING.POWER_SWEET_HI) / (1 - TUNING.POWER_SWEET_HI)) ** 2 * TUNING.OVER_ERROR;
  return 1;
}
// Bán kính vòng sai số. pressure: lượt 4, 5 hoặc sudden death — bản lĩnh thấp thì sai số tăng.
export function errorRadius(kind: KickKind, power: number, s: ShooterStats = DEFAULT_SHOOTER, pressure = false) {
  const statF = TUNING.PEN_A - TUNING.PEN_B * stat(s.penalties) / TUNING.STAT_MAX;
  const pressF = pressure ? 1 + TUNING.PRESSURE_K * Math.max(0, TUNING.PRESSURE_REF - stat(s.composure)) / TUNING.PRESSURE_REF : 1;
  const kindF = kind === 'finesse' ? TUNING.FINESSE_ERROR : 1;
  return TUNING.ERROR_BASE * powerErrorFactor(power) * statF * pressF * kindF;
}
// Điểm rơi cuối: điểm ngắm + một điểm ngẫu nhiên đều trong vòng sai số (u1, u2 ∈ [0, 1) do máy chủ tung). Bóng không xuống dưới mặt cỏ.
export function applyError(target: { x: number; y: number }, radius: number, u1: number, u2: number) {
  const a = 2 * Math.PI * u1, d = radius * Math.sqrt(u2);
  return { x: target.x + d * Math.cos(a), y: Math.max(0, target.y + d * Math.sin(a) * TUNING.ERROR_Y) };
}
// Thời gian bóng bay (giây).
export const flightSeconds = (kind: KickKind, power: number) => (TUNING.FLIGHT_BASE_S - TUNING.FLIGHT_POWER_S * clamp01(power)) / TUNING.SPEED[kind];

// ===================== THỦ MÔN =====================
// Độ yếu của cú sút 0…1 (0 = đủ lực). Panenka là kiểu lốp nhẹ có luật riêng nên không tính.
export const shotWeakness = (kind: KickKind, power: number) => kind === 'panenka' ? 0 : clamp01((TUNING.WEAK_FROM - clamp01(power)) / (TUNING.WEAK_FROM - TUNING.WEAK_FULL));
// Hitbox tuyệt đối của thủ môn: vị trí trên vạch vôi + chỉ số (Đổ người nới tầm với X, chiều cao nới mép trên) + phạt phản xạ khi đổ người trễ.
// weak: độ yếu của cú sút (shotWeakness) — bóng chậm thì thủ môn đã đổ người vẫn với lại được phía giữa.
// dtMs: thời điểm đổ người so với lúc bóng rời chân (âm = đổ trước). slow: bóng chậm (panenka) — đứng im kịp bật lên bắt tới xà.
export function keeperBox(dive: Dive, pos: number, k: KeeperStats = DEFAULT_KEEPER, dtMs = 0, slow = false, weak = 0): Box {
  const b = HITBOXES[dive];
  const reach = 1 + (stat(k.diving) - 100) / TUNING.REACH_DIVING;
  let x0 = b.x0 * reach, x1 = b.x1 * reach;
  let y1 = b.y1 + (k.height - TUNING.HEIGHT_REF) / TUNING.HEIGHT_DIV;
  if (slow && dive === 'stay') y1 = Math.max(y1, 1);
  const late = TUNING.REACT_MS + (stat(k.reflexes) - 100) * TUNING.REACT_REFLEX_MS;
  if (dtMs > late) {
    const shrink = TUNING.SHRINK_MIN + (TUNING.SHRINK_MAX - TUNING.SHRINK_MIN) * Math.min(1, (dtMs - late) / TUNING.SHRINK_SPAN_MS);
    x0 *= 1 - shrink; x1 *= 1 - shrink;
  }
  const side = diveSide(dive);
  if (side < 0) x1 += TUNING.WEAK_REACH * weak; else if (side > 0) x0 -= TUNING.WEAK_REACH * weak;
  const y0 = b.y0 * (1 - weak * (dive.startsWith('up') ? TUNING.WEAK_LOW_UP : TUNING.WEAK_LOW));
  return { x0: pos + x0, x1: pos + x1, y0, y1 };
}
// Phân xử theo thứ tự: cột dọc / xà ngang → hitbox thủ môn (lõi 92% bắt được; viền 8% + lực ≥ 0,85 + không phải panenka + bóng hướng vào
// khung = chạm tay vẫn vào) → trong khung (vào) → ngoài khung (ra ngoài / vọt xà).
export function resolveKick(fx: number, fy: number, power: number, box: Box, kind: KickKind = 'normal'): KickOutcome {
  const ax = Math.abs(fx);
  if ((Math.abs(ax - 1) <= TUNING.POST_BAND && fy <= 1 + TUNING.BAR_BAND) || (Math.abs(fy - 1) <= TUNING.BAR_BAND && ax <= 1 + TUNING.POST_BAND)) return 'post';
  if (fx >= box.x0 && fx <= box.x1 && fy >= box.y0 && fy <= box.y1) {
    const cx = (box.x0 + box.x1) / 2, cy = (box.y0 + box.y1) / 2;
    const core = Math.abs(fx - cx) <= (box.x1 - box.x0) / 2 * TUNING.CORE && Math.abs(fy - cy) <= (box.y1 - box.y0) / 2 * TUNING.CORE;
    if (!core && power >= TUNING.DEFLECT_POWER && kind !== 'panenka' && ax < 1 && fy < 1) return 'deflected';
    return 'saved';
  }
  return ax < 1 && fy < 1 ? 'goal' : 'miss';
}
// Hướng đổ người "đúng" cho một điểm rơi (thủ môn máy dùng khi đoán trúng; người chơi dùng để gợi ý).
export function bestDive(x: number, y: number): Dive {
  if (x < -.3) return y < .33 ? 'down_left' : y < .66 ? 'left' : 'up_left';
  if (x > .3) return y < .33 ? 'down_right' : y < .66 ? 'right' : 'up_right';
  return y < .5 ? 'stay' : 'up';
}
// Phía của một hướng đổ người: −1 trái, 0 giữa, 1 phải.
export const diveSide = (d: Dive) => d.endsWith('left') ? -1 : d.endsWith('right') ? 1 : 0;
// Áp lực: lượt sút thứ 4, 5 của người đó hoặc sudden death (từ lượt 6).
export const isPressureKick = (n: number) => n >= 4;

// ===================== MÁY TRẠNG THÁI LƯỢT SÚT =====================
// AIMING → RUN_UP → LOCK_AND_KICK → FLIGHT → RESOLVE. Máy chỉ giữ số liệu; trang vẽ theo phase / progress và gọi máy chủ ở các sự kiện.
export type ShooterPhase = 'AIMING' | 'RUN_UP' | 'LOCK_AND_KICK' | 'FLIGHT' | 'RESOLVE';
export type ShooterEvent = 'charge' | 'release' | 'lock' | 'kick';
export type ShooterInput = { aimAxis: number; charge: KickKind | null };
export class ShooterMachine {
  phase: ShooterPhase = 'AIMING';
  power = 0;                      // 0…1, lên khi đang giữ nút sút
  charging: KickKind | null = null;
  kind: KickKind = 'normal';
  aim = 0;                        // −1…1, khoá ở LOCK_AT
  progress = 0;                   // 0…1 chạy đà
  // Đã khoá (LOCK_AND_KICK trở đi): thông số gửi máy chủ.
  get shot() { return { kind: this.kind, power: Math.round(this.power * 1000) / 1000, x: Math.round(this.aim * 1000) / 1000 }; }
  step(dt: number, input: ShooterInput): ShooterEvent[] {
    const ev: ShooterEvent[] = [];
    const steer = () => { this.aim = clamp(this.aim + clamp(input.aimAxis, -1, 1) * TUNING.AIM_SPEED * dt, -1, 1); };
    if (this.phase === 'AIMING') {
      steer();
      if (input.charge) {
        // Giữ nút: lên lực. Đổi sang kiểu đặc biệt giữa chừng (bấm thêm Z / Q) thì nhận kiểu đặc biệt.
        if (!this.charging) { this.charging = input.charge; this.power = 0; ev.push('charge'); }
        else if (input.charge !== 'normal') this.charging = input.charge;
        this.power = Math.min(1, this.power + dt / TUNING.POWER_FILL_S);
      } else if (this.charging) {
        // Thả nút: chạy đà.
        this.kind = this.charging; this.charging = null; this.phase = 'RUN_UP'; this.progress = 0; ev.push('release');
      }
    } else if (this.phase === 'RUN_UP') {
      this.progress = Math.min(1, this.progress + dt / TUNING.RUNUP_S);
      if (this.progress < TUNING.LOCK_AT) steer();
      else { this.phase = 'LOCK_AND_KICK'; ev.push('lock'); if (this.progress >= 1) ev.push('kick'); }
    } else if (this.phase === 'LOCK_AND_KICK' && this.progress < 1) {
      this.progress = Math.min(1, this.progress + dt / TUNING.RUNUP_S);
      if (this.progress >= 1) ev.push('kick');
    }
    return ev;
  }
  flight() { this.phase = 'FLIGHT'; }
  resolve() { this.phase = 'RESOLVE'; }
}
// Thủ môn: bước ngang trên vạch vôi tới khi đổ người; thời điểm đổ người tính so với lúc bóng rời chân.
export class KeeperMachine {
  pos = 0;
  dive: Dive | null = null;
  dt = 0;
  step(dt: number, stepAxis: number) { if (!this.dive) this.pos = clamp(this.pos + clamp(stepAxis, -1, 1) * TUNING.GK_STEP_SPEED * dt, -TUNING.GK_STEP_MAX, TUNING.GK_STEP_MAX); }
  // msFromKick: thời điểm bấm so với lúc bóng rời chân (âm = trước). Quá DIVE_WINDOW_MS thì không nhận (đã coi như đứng im).
  commit(dive: Dive, msFromKick: number) {
    if (this.dive || msFromKick > TUNING.DIVE_WINDOW_MS) return false;
    this.dive = dive; this.dt = Math.round(msFromKick); return true;
  }
  get pick() { return { pos: Math.round(this.pos * 1000) / 1000, dive: this.dive ?? 'stay' as Dive, dt: this.dive ? this.dt : 0 }; }   // không đổ người = đứng im tại chỗ, không bị phạt phản xạ
}
