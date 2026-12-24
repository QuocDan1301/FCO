// SINH TỰ ĐỘNG bởi scripts/build-tcss-packs.py từ danh-sach-qua.md (người dùng 2026-12-18) — đừng sửa tay, chạy lại script.
// Gói cầu thủ đã +2 cấp ("mỗi gói cầu thủ nâng lên thêm 2 mức thẻ"); pack = mã gói trong src/packs.json (scripts/tcss-packs.mts).
// Bỏ qua vì game chưa có: Gói HLV khéo léo (+5~+10), TC ×10.000.
// item: vật phẩm sự kiện — chance = Thẻ cơ hội, luck = Thẻ khí vận, badge = Huy Hiệu Tuyển Chọn Siêu Sao.
export type TcssItem = 'chance' | 'luck' | 'badge';
export type TcssReward = { pack: string } | { bp: number } | { fc: number } | { item: TcssItem };
export type TcssTier = { tier: number; points: number; ped: string; rewards: TcssReward[] };
export type TcssMilestone = { points: number; once?: boolean; options: TcssReward[][] };
export type TcssShopItem = { unlock: number; rewards: TcssReward[] };
export const TCSS_ROUND = 1800;
// Quà 6 bậc trên sân khấu (6 ô quanh mỗi bệ); giải đặc biệt (+100, bệ đỏ) / giải phụ (+50) là quỹ FC.
// BP của 6 bậc đã ×36 so với danh-sach-qua.md (người dùng 2026-12-18, TIER_BP_MULT trong script); mọi BP chia 32 (2026-12-22, BP_DIV).
export const TCSS_TIERS: TcssTier[] = [
  { tier: 3, points: 20, ped: 'yellow', rewards: [{pack: "tc-b3-1"}, {fc: 3000}, {pack: "tc-b3-2"}, {fc: 2000}, {pack: "tc-b3-3"}, {bp: 562500000}] },
  { tier: 4, points: 10, ped: 'green', rewards: [{pack: "tc-b4-1"}, {bp: 337500000}, {pack: "tc-b4-2"}, {bp: 191250000}, {pack: "tc-b4-3"}, {bp: 135000000}] },
  { tier: 5, points: 6, ped: 'blue', rewards: [{pack: "tc-b5-1"}, {fc: 200}, {pack: "tc-b5-2"}, {fc: 100}, {bp: 90000000}, {pack: "tc-b5-3"}] },
  { tier: 6, points: 3, ped: 'orange', rewards: [{bp: 506250000}, {bp: 168750000}, {bp: 101250000}, {bp: 78750000}, {bp: 67500000}, {bp: 56250000}] },
  { tier: 7, points: 2, ped: 'cyan', rewards: [{pack: "tc-b7-1"}, {pack: "tc-b7-2"}, {bp: 50625000}, {pack: "tc-b7-3"}, {bp: 39375000}, {pack: "tc-b7-4"}] },
  { tier: 8, points: 1, ped: 'pink', rewards: [{pack: "tc-b8-1"}, {pack: "tc-b8-2"}, {pack: "tc-b8-3"}, {bp: 33750000}, {pack: "tc-b8-4"}, {bp: 28125000}] },
];
// Quà tích lũy: mốc 1–60 (hàng trên) rồi 80–1.650; mốc vòng 1.800 riêng (TCSS_ROUND_PRIZES).
export const TCSS_MILESTONES: TcssMilestone[] = [
  { points: 1, once: true, options: [[{pack: "tcm-1"}, {pack: "phieu-thue-30"}]] },
  { points: 10, options: [[{pack: "tcm-10"}, {bp: 25000}]] },
  { points: 20, once: true, options: [[{pack: "tcm-20"}, {bp: 312500}]] },
  { points: 40, options: [[{pack: "tcm-40"}, {bp: 375000}]] },
  { points: 60, options: [[{pack: "tcm-60"}, {bp: 468750}]] },
  { points: 80, options: [[{pack: "tcm-80"}, {bp: 625000}]] },
  { points: 100, options: [[{pack: "tcm-100-1"}, {bp: 937500}], [{pack: "tcm-100-2"}, {bp: 937500}], [{pack: "tcm-100-3"}, {bp: 937500}]] },
  { points: 150, options: [[{pack: "tcm-150-1"}, {bp: 1250000}], [{pack: "tcm-150-2"}, {bp: 1250000}], [{pack: "tcm-150-3"}, {bp: 1250000}]] },
  { points: 200, options: [[{pack: "tcm-200-1"}, {bp: 1562500}], [{pack: "tcm-200-2"}, {bp: 1562500}], [{pack: "tcm-200-3"}, {bp: 1562500}]] },
  { points: 250, options: [[{pack: "tcm-250-1"}, {item: "chance"}, {pack: "phieu-thue-30"}, {bp: 1875000}], [{pack: "tcm-250-2"}, {item: "chance"}, {pack: "phieu-thue-30"}, {bp: 1875000}], [{pack: "tcm-250-3"}, {item: "chance"}, {pack: "phieu-thue-30"}, {bp: 1875000}]] },
  { points: 350, options: [[{pack: "tcm-350-1"}, {bp: 2187500}], [{pack: "tcm-350-2"}, {bp: 2187500}], [{pack: "tcm-350-3"}, {bp: 2187500}]] },
  { points: 450, options: [[{pack: "tcm-450-1"}, {bp: 2500000}], [{pack: "tcm-450-2"}, {bp: 2500000}], [{pack: "tcm-450-3"}, {bp: 2500000}]] },
  { points: 550, options: [[{pack: "tcm-550-1"}, {item: "luck"}, {pack: "phieu-thue-30"}, {bp: 2812500}], [{pack: "tcm-550-2"}, {item: "luck"}, {pack: "phieu-thue-30"}, {bp: 2812500}], [{pack: "tcm-550-3"}, {item: "luck"}, {pack: "phieu-thue-30"}, {bp: 2812500}]] },
  { points: 650, options: [[{pack: "tcm-650-1"}, {bp: 3125000}], [{pack: "tcm-650-2"}, {bp: 3125000}], [{pack: "tcm-650-3"}, {bp: 3125000}]] },
  { points: 750, options: [[{pack: "tcm-750-1"}, {bp: 3437500}], [{pack: "tcm-750-2"}, {bp: 3437500}], [{pack: "tcm-750-3"}, {bp: 3437500}]] },
  { points: 850, options: [[{pack: "tcm-850-1"}, {bp: 3750000}], [{pack: "tcm-850-2"}, {bp: 3750000}], [{pack: "tcm-850-3"}, {bp: 3750000}]] },
  { points: 950, options: [[{pack: "tcm-950-1"}, {bp: 4062500}], [{pack: "tcm-950-2"}, {bp: 4062500}], [{pack: "tcm-950-3"}, {bp: 4062500}]] },
  { points: 1050, options: [[{pack: "tcm-1050-1"}, {bp: 4375000}], [{pack: "tcm-1050-2"}, {bp: 4375000}], [{pack: "tcm-1050-3"}, {bp: 4375000}]] },
  { points: 1150, options: [[{pack: "tcm-1150-1"}, {bp: 4687500}], [{pack: "tcm-1150-2"}, {bp: 4687500}], [{pack: "tcm-1150-3"}, {bp: 4687500}]] },
  { points: 1250, options: [[{pack: "tcm-1250-1"}, {bp: 5000000}], [{pack: "tcm-1250-2"}, {bp: 5000000}], [{pack: "tcm-1250-3"}, {bp: 5000000}]] },
  { points: 1350, options: [[{pack: "tcm-1350-1"}, {bp: 5312500}], [{pack: "tcm-1350-2"}, {bp: 5312500}], [{pack: "tcm-1350-3"}, {bp: 5312500}]] },
  { points: 1500, options: [[{pack: "tcm-1500-1"}, {bp: 5625000}], [{pack: "tcm-1500-2"}, {bp: 5625000}], [{pack: "tcm-1500-3"}, {bp: 5625000}]] },
  { points: 1650, options: [[{pack: "tcm-1650-1"}, {bp: 5937500}], [{pack: "tcm-1650-2"}, {bp: 5937500}], [{pack: "tcm-1650-3"}, {bp: 5937500}]] },
];
export const TCSS_ROUND_PRIZES: TcssReward[][] = [[{pack: "tcm-1800-1"}, {pack: "phieu-thue-30"}, {bp: 6250000}], [{pack: "tcm-1800-2"}, {pack: "phieu-thue-30"}, {bp: 6250000}], [{pack: "tcm-1800-3"}, {pack: "phieu-thue-30"}, {bp: 6250000}], [{pack: "tcm-1800-4"}, {pack: "phieu-thue-30"}, {bp: 6250000}]];
// Shop quà tích lũy đặc biệt: mở khoá theo tổng điểm, đổi = trừ 1 lượt chọn quà của mốc 1.800.
export const TCSS_SHOP: TcssShopItem[] = [
  { unlock: 9000, rewards: [{pack: "tcm-s1"}, {pack: "phieu-thue-35"}, {bp: 7187500}] },
  { unlock: 12600, rewards: [{pack: "tcm-s2"}, {pack: "phieu-thue-35"}, {bp: 7812500}] },
  { unlock: 12600, rewards: [{item: "badge"}, {pack: "phieu-thue-35"}, {bp: 7812500}] },
  { unlock: 18000, rewards: [{pack: "tcm-s4"}, {pack: "phieu-thue-40"}, {bp: 8750000}] },
  { unlock: 18000, rewards: [{pack: "tcm-s5"}, {pack: "phieu-thue-40"}, {bp: 8750000}] },
  { unlock: 27000, rewards: [{pack: "tcm-s6"}, {pack: "phieu-thue-40"}, {bp: 9375000}] },
  { unlock: 36000, rewards: [{pack: "tcm-s7"}, {pack: "phieu-thue-40"}, {bp: 10312500}] },
  { unlock: 45000, rewards: [{pack: "tcm-s8"}, {pack: "phieu-thue-40"}, {bp: 10937500}] },
  { unlock: 54000, rewards: [{pack: "tcm-s9"}, {pack: "phieu-thue-40"}, {bp: 11875000}] },
  { unlock: 54000, rewards: [{pack: "tcm-s10"}, {pack: "phieu-thue-40"}, {bp: 11875000}] },
  { unlock: 63000, rewards: [{pack: "tcm-s11"}, {pack: "phieu-thue-40"}, {bp: 12500000}] },
  { unlock: 63000, rewards: [{pack: "tcm-s12"}, {pack: "phieu-thue-40"}, {bp: 12500000}] },
];
// Hộp quà (mở ở lượt 1 / 5 / 11).
export const TCSS_GIFTS: TcssReward[] = [{pack: "tc-gift-1"}, {pack: "tc-gift-2"}, {pack: "tc-gift-3"}, {pack: "tc-gift-4"}, {pack: "tc-gift-5"}, {fc: 20}, {pack: "tc-gift-6"}, {pack: "tc-gift-7"}, {pack: "tc-gift-8"}, {pack: "tc-gift-9"}];
