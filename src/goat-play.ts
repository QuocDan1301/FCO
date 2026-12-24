// Lượt quay bảng G.O.A.T (2026-12-09, người dùng: "quay vào ô nào thì lần sau sẽ không quay vào ô đó nữa … quay trúng hết 10 ô thì số fc phải tốn là 10k fc").
// Giá lượt quay — PHẢI khớp fco_goat_rules().prices trong supabase/migrations/202612100013_fco_goat_bp_15b.sql; máy chủ mới là nơi trừ FC.
// Từ 2026-12-10 ("1 lần quay 200FC") mọi lượt 200 FC; vẫn giữ mảng 10 phần tử theo chu kỳ 10 lượt như máy chủ.
// Giá tăng dần do Claude tự chọn (người dùng chỉ chốt tổng 10.000 FC), đổi được: sửa cả hai nơi, tổng vẫn phải 10.000.
import { money } from './game';
import { findPack } from './event';
import type { GoatPrize } from './wallet-state';
export const GOAT_PRICES = [200, 200, 200, 200, 200, 200, 200, 200, 200, 200] as const;
// Quà BP từng ô (người dùng 2026-12-09: "ô số 2 là 50B, ô số 3 là 150B, ô số 4 là 200B, ô số 5 là 150B, ô số 7 là 50B, ô số 8 là 150B, ô số 9 là 250B, ô số 10 là 1000B").
// Ô 1 / ô 6 (người dùng 2026-12-09: "Gói cầu thủ C.Ronaldo ITM ở ô số 1 và Gói cầu thủ L.Messi ở ô số 6"): gói goat-itm-ronaldo / goat-itm-messi (src/packs.json, 1 thẻ ICON TM +1).
// Chỉ số 0 … 9 = ô 1 … 10 trên bảng. PHẢI khớp fco_goat_rules() trong 202612100013_fco_goat_bp_15b.sql; máy chủ mới là nơi cộng quà.
// 2026-12-22 chia mọi BP cho 32 (src/bp-scale.ts, máy chủ 202612220002_fco_bp_div32.sql): ô 2/3/5/7 = 15B → 468,75M, ô 10 = 1000B → 31,25B.
export type GoatPrizeDef = { bp: number } | { pack: string; count: number };
export const GOAT_PRIZES: readonly (GoatPrizeDef | null)[] = [{ pack: 'goat-itm-ronaldo', count: 1 }, { bp: 468_750_000 }, { bp: 468_750_000 }, { pack: 'goat-prm-all-8', count: 1 }, { bp: 468_750_000 },
  { pack: 'goat-itm-messi', count: 1 }, { bp: 468_750_000 }, { pack: 'goat-itm-all-7-8', count: 1 }, { pack: 'goat-db-all', count: 1 }, { bp: 31_250_000_000 }];
// Ô 8 (người dùng 2026-12-10: "Thay ô số 8 thành gói ITM All (7~8)"): gói goat-itm-all-7-8 (1 thẻ ICON TM bất kỳ +7 / +8), thay 150B BP.
// Ô 3 / ô 5 ("các ô 3, 5 giảm xuống 50B") = 50B thay 150B — 202612100008.
// Ô 2 / 3 / 5 / 7 ("giảm các ô bp xuống 30 BP", chốt giữ ô 10 = 1000B) = 30B — 202612100009.
// Rồi "Giảm số bp xuống 20BP" → cùng 4 ô = 20B (ô 10 vẫn 1000B) — 202612100010.
// Rồi "Giải các ô bp xuống 15bp" → cùng 4 ô = 15B (ô 10 vẫn 1000B) — 202612100013.
// Ô 4 ("Ô số 4 thay thành Gói PRIME All (+8)") = goat-prm-all-8 thay 200B; ô 9 ("Ô số 9 thay thành Gói DB All") = goat-db-all (+1) thay 250B — 202612100002.
// Ảnh gói trong ô (người dùng 2026-12-10: "ảnh trong ô lấy trực tiếp từ ảnh trong tạo gói"): vẽ PackImage của chính gói đó
// (ảnh gói ở trang Tạo gói / Shop + huy hiệu cấp) — đổi ảnh gói trong Quản trị gói thì ô đổi theo, không giữ ảnh riêng.
// Tỉ lệ quay trúng ô 1 … 10 (người dùng 2026-12-10: "10%, 50%, 15%, 15%, 20%, 15%, 50%, 15%, 5%, 0.1%"): tổng 195,1 nên là TRỌNG SỐ —
// từ 202612100004 ("Từ giờ quay các ô không loại bỏ nữa") máy chủ chọn trong CẢ 10 ô mỗi lượt: P(ô i) = GOAT_WEIGHTS[i] / tổng trọng số. Chỉ để đối chiếu / hiển thị.
// Rồi "nâng tỉ lệ ô số 10 lên 1%" (202612100011): ô 10 = 1 → tổng 196, ô 10 ≈ 0,51% mỗi lượt.
export const GOAT_WEIGHTS: readonly number[] = [10, 50, 15, 15, 20, 15, 50, 15, 5, 1];
// Ô chỉ trúng 1 lần (người dùng 2026-12-10: "khi quay trúng thẻ cầu thủ Messi và Ronaldo thì không quay trúng nữa"): ô 1 (C.Ronaldo), ô 6 (L.Messi).
// Trúng rồi thì máy chủ (202612100006) loại ô đó mãi cho tài khoản; tỉ lệ các ô còn lại chia lại theo trọng số.
export const GOAT_ONCE: readonly number[] = [0, 5];
export const goatOdds = (weights: readonly number[] = GOAT_WEIGHTS, claimed: readonly number[] = []) => {
  const live = (i: number) => !claimed.includes(i);
  const total = weights.reduce((s, w, i) => s + (live(i) ? Math.max(w, 0) : 0), 0);
  return weights.map((w, i) => (live(i) && total ? Math.max(w, 0) / total : 0));
};
export const GOAT_ROUND_COST = GOAT_PRICES.reduce((a, b) => a + b, 0);
export const goatNextPrice = (hits: number, prices: readonly number[] = GOAT_PRICES) => prices[Math.min(Math.max(hits, 0), prices.length - 1)] ?? 0;
export const goatSpentInRound = (hits: number, prices: readonly number[] = GOAT_PRICES) => prices.slice(0, hits).reduce((a, b) => a + b, 0);

// Đường chạy của hiệu ứng quay: đèn đi vòng theo chiều kim đồng hồ qua các ô CHƯA trúng (laps vòng) rồi dừng đúng ô máy chủ trả về.
export function goatSpinPath(remaining: readonly number[], target: number, laps = 2): number[] {
  const order = [...remaining].sort((a, b) => a - b);
  if (!order.includes(target)) return [target];
  const path: number[] = [];
  for (let l = 0; l < laps; l++) path.push(...order);
  path.push(...order.slice(0, order.indexOf(target) + 1));
  return path;
}
// Khoảng nghỉ giữa hai bước đèn: nhanh lúc đầu, chậm dần về cuối (ms).
export const goatStepDelay = (step: number, total: number) => Math.round(55 + 260 * Math.pow(step / Math.max(total - 1, 1), 3));

// Gộp quà một dòng lịch sử (GoatPage, 202612100016_fco_goat_history.sql): gói cùng loại "x n", BP cộng dồn.
export function goatHistPrizes(rewards: readonly GoatPrize[]) {
  const packs = new Map<string, number>(); let bp = 0;
  for (const r of rewards) { if (!r) continue; if ('bp' in r) bp += r.bp; else packs.set(r.pack, (packs.get(r.pack) ?? 0) + r.count); }
  return [...[...packs].map(([id, n]) => ({ key: id, kind: 'pack' as const, text: `${findPack(id)?.name ?? id}${n > 1 ? ` x${n}` : ''}` })),
    ...(bp ? [{ key: 'bp', kind: 'bp' as const, text: `${money(bp)} BP` }] : [])];
}
