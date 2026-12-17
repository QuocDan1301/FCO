// Vòng quay quà GLXH (người dùng 2026-12-17, migration 202612170002_fco_glxh_wheel.sql): mỗi trận GLXH thắng +1 lượt quay,
// mỗi ngày nhận tối đa 30 lượt (202612170006_fco_glxh_wheel_cap30.sql, trước 50), lượt chưa quay cộng dồn. Máy chủ chọn ô + cộng quà; ở đây chỉ để vẽ vòng quay và hiện tỉ lệ.
// PHẢI khớp fco_glxh_wheel_rules() bản mới nhất — 202612170006_fco_glxh_wheel_cap30.sql (tests/glxh-wheel.test.ts kiểm tra).
import { money } from './game';
import { findPack } from './event';
import type { ServerRecord } from './inventory-sync';

const B = 1e9;
export type WheelPrize = { bp: number } | { pack: string; count: number };
// Thứ tự ô theo chiều kim đồng hồ từ đỉnh vòng quay — ô BP xen kẽ gói thẻ (người dùng 2026-12-17: "các gói bp xen lẫn các gói thẻ").
export const WHEEL_PRIZES: readonly WheelPrize[] = [
  { bp: 100 * B }, { pack: 'vqgl-el132', count: 1 }, { bp: 150 * B }, { pack: 'vqgl-my132', count: 1 },
  { bp: 250 * B }, { pack: 'vqgl-pxr-all', count: 1 }, { bp: 1000 * B }, { pack: 'vqgl-ip-all-8', count: 1 },
];
// Trọng số (202612170005) — người dùng: 100B 50%, 150B 15%, 1000B 2%, EL 132+ 5%, MY 132+ 5%, PXR All 1%, 250B 10%, IP All +8 3%.
// Tổng 91 (không phải 100) nên tỉ lệ thật = trọng số / 91 (100B ≈ 54,9%, 1000B ≈ 2,2%…); bảng tỉ lệ trong game hiện số thật này.
// Trước đó: 202612170003 — 40 · 10 · 19 · 10 · 10 · 1 · 3 · 5 (tổng 98); 202612170002 — 100B 40 · 200B 19 · 1000B 5 · EL 10 · MY 10 · PXR 1 · 500B 10 · IP 5.
export const WHEEL_WEIGHTS: readonly number[] = [50, 5, 15, 5, 10, 1, 2, 3];
export const WHEEL_DAILY_CAP = 30;
// Quay tối đa mỗi lần bấm (máy chủ cũng chặn).
export const WHEEL_MAX_SPIN = 50;

export type WheelState = { spins: number; earnedToday: number; used: number; cap: number };
// save = kho máy chủ sau khi cộng quà (null nếu kho chưa lên máy chủ → game tự cộng).
export type WheelSpinResult = { cells: number[]; rewards: WheelPrize[]; save?: ServerRecord | null; state: WheelState };
// Lịch sử đã nhận (202612170004_fco_glxh_wheel_history.sql): mỗi lần bấm quay 1 dòng, quà đúng lúc quay; 100 dòng gần nhất, mới nhất trước.
export type WheelHistRow = { at: string; count: number; cells: number[]; rewards: WheelPrize[] };

export const wheelOdds = (weights: readonly number[] = WHEEL_WEIGHTS) => {
  const total = weights.reduce((s, w) => s + Math.max(w, 0), 0);
  return weights.map(w => (total ? Math.max(w, 0) / total : 0));
};
export const wheelLabel = (prize: WheelPrize) => 'bp' in prize ? `${money(prize.bp / B)}B BP` : findPack(prize.pack)?.name ?? prize.pack;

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
