// Vòng quay quà GLXH (người dùng 2026-12-17, migration 202612170002_fco_glxh_wheel.sql): mỗi trận GLXH thắng +1 lượt quay,
// mỗi ngày nhận tối đa 30 lượt (202612170006_fco_glxh_wheel_cap30.sql, trước 50), lượt chưa quay cộng dồn. Máy chủ chọn ô + cộng quà; ở đây chỉ để vẽ vòng quay và hiện tỉ lệ.
// PHẢI khớp fco_glxh_wheel_rules() bản mới nhất — 202612180001_fco_glxh_wheel_ip_1pct.sql (IP +8 còn 1%; tests/glxh-wheel.test.ts kiểm tra).
import { money } from './game';
import { findPack } from './event';
import type { ServerRecord } from './inventory-sync';

export type WheelPrize = { bp: number } | { pack: string; count: number };
// Thứ tự ô theo chiều kim đồng hồ từ đỉnh vòng quay — ô BP xen kẽ gói thẻ (người dùng 2026-12-17: "các gói bp xen lẫn các gói thẻ").
// 2026-12-24 BP chia 100 so với ban đầu (trước chia 32; src/bp-scale.ts, máy chủ 202612240015_fco_bp_div100.sql): 100B / 150B / 250B / 1000B → 1B / 1,5B / 2,5B / 10B.
export const WHEEL_PRIZES: readonly WheelPrize[] = [
  { bp: 1_000_000_000 }, { pack: 'vqgl-el132', count: 1 }, { bp: 1_500_000_000 }, { pack: 'vqgl-my132', count: 1 },
  { bp: 2_500_000_000 }, { pack: 'vqgl-pxr-all', count: 1 }, { bp: 10_000_000_000 }, { pack: 'vqgl-ip-all-8', count: 1 },
];
// Tỉ lệ từng ô CHỈ nằm trên máy chủ (fco_glxh_wheel_rules, 202612170005_fco_glxh_wheel_odds.sql): người dùng 2026-12-17 "ẩn tỉ lệ" —
// game không hiện, không giữ trọng số trong mã gửi cho người chơi, máy chủ cũng không gửi (202612170007_fco_glxh_wheel_hide_odds.sql).
export const WHEEL_DAILY_CAP = 30;
// Quay tối đa mỗi lần bấm (máy chủ cũng chặn).
export const WHEEL_MAX_SPIN = 50;

export type WheelState = { spins: number; earnedToday: number; used: number; cap: number };
// save = kho máy chủ sau khi cộng quà (null nếu kho chưa lên máy chủ → game tự cộng).
export type WheelSpinResult = { cells: number[]; rewards: WheelPrize[]; save?: ServerRecord | null; state: WheelState };
// Lịch sử đã nhận (202612170004_fco_glxh_wheel_history.sql): mỗi lần bấm quay 1 dòng, quà đúng lúc quay; 100 dòng gần nhất, mới nhất trước.
export type WheelHistRow = { at: string; count: number; cells: number[]; rewards: WheelPrize[] };

export const wheelLabel = (prize: WheelPrize) => 'bp' in prize ? `${money(prize.bp)} BP` : findPack(prize.pack)?.name ?? prize.pack;

// Góc quay để ô `cell` dừng dưới kim (đỉnh vòng): quay thêm ít nhất `laps` vòng theo chiều kim đồng hồ từ góc hiện tại.
// Ô i chiếm [i·s, (i+1)·s) tính từ đỉnh theo chiều kim đồng hồ (s = 360 / n); dừng ở giữa ô, lệch ngẫu nhiên tối đa ±jitter·s.
export function wheelTurn(current: number, cell: number, n = WHEEL_PRIZES.length, laps = 5, jitter = 0): number {
  const s = 360 / n;
  const stop = (360 - (cell * s + s / 2 + jitter * s)) % 360;  // góc vòng (mod 360) để giữa ô nằm dưới kim
  const base = current + laps * 360;
  return base + (((stop - base) % 360) + 360) % 360;
}
// Ô đang nằm dưới kim khi vòng quay ở góc `angle`.
export const wheelCellAt = (angle: number, n = WHEEL_PRIZES.length) => {
  const s = 360 / n;
  return Math.floor((((360 - angle) % 360) + 360) % 360 / s) % n;
};

// Gộp quà nhiều lượt: gói cùng loại "x n", BP cộng dồn.
export function wheelSummary(rewards: readonly WheelPrize[]) {
  const packs = new Map<string, number>(); let bp = 0;
  for (const r of rewards) { if ('bp' in r) bp += r.bp; else packs.set(r.pack, (packs.get(r.pack) ?? 0) + r.count); }
  return [...[...packs].map(([id, n]) => ({ key: id, kind: 'pack' as const, text: `${findPack(id)?.name ?? id}${n > 1 ? ` x${n}` : ''}` })),
    ...(bp ? [{ key: 'bp', kind: 'bp' as const, text: `${money(bp)} BP` }] : [])];
}
