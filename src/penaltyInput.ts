// Tầng điều khiển Penalty dùng chung cho BÀN PHÍM và CẢM ỨNG (người dùng 2026-12-07). Trang chỉ đọc trạng thái thống nhất qua read()
// và nghe sự kiện đổ người qua onDive(); không cần biết người chơi đang dùng thiết bị nào.
//   Bàn phím — người sút: giữ D (sút thường), Z + D (cứa lòng), Q + D (panenka) để lên lực, thả để chạy đà; ← / → chỉnh hướng.
//              (Space = D cho ai quen phím cũ.)
//   Bàn phím — thủ môn: ← / → bước ngang trên vạch vôi; D + mũi tên đổ người (←, →, ↑, ↓ = đứng bắt, chéo ← + ↑ …) — người dùng
//              2026-12-07 đổi từ Shift sang D, bỏ hẳn Shift.
//   Cảm ứng — gọi setTouchAim / setTouchCharge / setTouchStep / dive từ các nút ảo (src/penaltyUI.tsx).
import type { Dive, KickKind } from './penaltyEngine';

export type PenaltyControls = {
  aimAxis: number;            // −1…1: hướng sút (bàn phím −1 / 0 / 1, joystick theo biên độ nghiêng)
  charge: KickKind | null;    // đang giữ nút sút kiểu nào (null = không giữ)
  stepAxis: number;           // −1…1: thủ môn bước ngang
};

// Chờ thêm chút sau phím mũi tên đầu tiên (khi giữ D) để kịp nhận tổ hợp chéo ← + ↑ bấm gần như cùng lúc.
export const DIAGONAL_MS = 60;
// Vuốt ngắn hơn ngưỡng này (px) không tính là vuốt.
export const SWIPE_MIN_PX = 28;

const ARROWS = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'] as const;
// Hướng đổ người từ các mũi tên đang giữ (D + mũi tên). Chỉ ↓ (hoặc không rõ hướng) = đứng im bắt giữa thấp.
export function diveFromArrows(left: boolean, right: boolean, up: boolean, down: boolean): Dive {
  const side = left && !right ? 'left' : right && !left ? 'right' : '';
  if (!side) return up && !down ? 'up' : 'stay';
  if (up && !down) return `up_${side}` as Dive;
  if (down && !up) return `down_${side}` as Dive;
  return side as Dive;
}
// Vuốt (dx, dy theo px, dy dương = xuống) → 7 hướng đổ người: trái / phải × cao / trung / thấp + vuốt lên. Vuốt xuống thẳng = đứng bắt.
export function classifySwipe(dx: number, dy: number): Dive | null {
  if (Math.hypot(dx, dy) < SWIPE_MIN_PX) return null;
  const deg = Math.atan2(-dy, Math.abs(dx)) * 180 / Math.PI;   // 90 = thẳng lên, 0 = ngang, −90 = thẳng xuống
  if (Math.abs(dx) < Math.abs(dy) * .45) return dy < 0 ? 'up' : 'stay';
  const side = dx < 0 ? 'left' : 'right';
  if (deg > 22) return `up_${side}` as Dive;
  if (deg < -22) return `down_${side}` as Dive;
  return side as Dive;
}

export class PenaltyInput {
  private keys = new Set<string>();
  private kbCharge: KickKind | null = null;
  private touchAim = 0;
  private touchCharge: KickKind | null = null;
  private touchStep = 0;
  private diveTimer: ReturnType<typeof setTimeout> | null = null;
  private listeners = new Set<(d: Dive) => void>();
  enabled = true;

  read(): PenaltyControls {
    const has = (k: string) => this.keys.has(k);
    // Lên lực bằng bàn phím: kiểu theo phím bổ trợ đang giữ; bấm thêm Z / Q giữa chừng thì nâng thành kiểu đặc biệt.
    if (has('KeyD') || has('Space')) {
      const now: KickKind = has('KeyQ') ? 'panenka' : has('KeyZ') ? 'finesse' : 'normal';
      if (!this.kbCharge || now !== 'normal') this.kbCharge = now;
    } else this.kbCharge = null;
    const arrows = (has('ArrowRight') ? 1 : 0) - (has('ArrowLeft') ? 1 : 0);
    const diveKey = has('KeyD');
    const clamp = (v: number) => Math.max(-1, Math.min(1, v));
    return {
      aimAxis: clamp(arrows + this.touchAim),
      charge: this.touchCharge ?? this.kbCharge,
      stepAxis: clamp((diveKey ? 0 : arrows) + this.touchStep),
    };
  }
  onDive(cb: (d: Dive) => void) { this.listeners.add(cb); return () => { this.listeners.delete(cb); }; }
  dive(d: Dive) { if (this.enabled) this.listeners.forEach(l => l(d)); }

  // ----- Cảm ứng -----
  setTouchAim(v: number) { this.touchAim = Math.max(-1, Math.min(1, v)); }
  setTouchCharge(kind: KickKind | null) { this.touchCharge = kind; }
  setTouchStep(v: number) { this.touchStep = Math.max(-1, Math.min(1, v)); }

  // ----- Bàn phím -----
  // Gắn vào cửa sổ; trả hàm gỡ. Bỏ qua khi đang gõ trong ô nhập. Rời tab / mất focus thì nhả hết phím (tránh kẹt lực).
  attach(target: Window = window) {
    const down = (e: KeyboardEvent) => {
      if (!this.enabled || (e.target as HTMLElement | null)?.closest?.('input, textarea, select')) return;
      const code = e.code || e.key;
      const used = ARROWS.includes(code as typeof ARROWS[number]) || ['KeyD', 'KeyZ', 'KeyQ', 'Space'].includes(code);
      if (!used) return;
      if (code === 'Space' || ARROWS.includes(code as typeof ARROWS[number])) e.preventDefault();
      if (e.repeat && this.keys.has(code)) return;
      this.keys.add(code);
      // Thủ môn: giữ D + mũi tên, bấm theo thứ tự nào cũng được. Vai sút không nghe onDive nên D vẫn là phím sút.
      const trigger = ARROWS.includes(code as typeof ARROWS[number]) || code === 'KeyD';
      if (this.keys.has('KeyD') && trigger && ARROWS.some(a => this.keys.has(a))) this.queueDive();
    };
    const up = (e: KeyboardEvent) => { this.keys.delete(e.code || e.key); };
    const reset = () => { this.keys.clear(); this.kbCharge = null; };
    target.addEventListener('keydown', down);
    target.addEventListener('keyup', up);
    target.addEventListener('blur', reset);
    return () => { target.removeEventListener('keydown', down); target.removeEventListener('keyup', up); target.removeEventListener('blur', reset); this.clear(); };
  }
  private queueDive() {
    if (this.diveTimer) return;
    this.diveTimer = setTimeout(() => {
      this.diveTimer = null;
      const k = this.keys;
      this.dive(diveFromArrows(k.has('ArrowLeft'), k.has('ArrowRight'), k.has('ArrowUp'), k.has('ArrowDown')));
    }, DIAGONAL_MS);
  }
  // Nhả mọi điều khiển (sang lượt mới, đổi vai).
  clear() {
    this.keys.clear(); this.kbCharge = null; this.touchAim = 0; this.touchCharge = null; this.touchStep = 0;
    if (this.diveTimer) { clearTimeout(this.diveTimer); this.diveTimer = null; }
  }
}
