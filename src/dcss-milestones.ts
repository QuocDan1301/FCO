// Quà mốc sự kiện Đường chuyền siêu sao — SINH TỰ ĐỘNG bởi scripts/build-dcss-milestones.py từ Tài liệu/quamocdcss.xlsx. Không sửa tay: sửa Excel rồi chạy lại.
// pack = gói dcssm-* trong src/packs.json (scripts/dcss-milestone-packs.mts); player = gói 1 cầu thủ mùa EL (id cầu thủ, level = cấp thẻ);
// card = Thẻ Cơ Hội (chance) / Thẻ Khí Vận (luck); item: badge = Huy Hiệu Đường Chuyền Siêu Sao. "Gói HLV kỹ năng khéo léo" (mốc 100) và "TC x 10000" (4 ô Shop đầu) trong Excel BỎ theo người dùng (2026-12-04).
// So với Excel: mọi gói +2 cấp thẻ (trần +13; gói 1 cầu thủ EL giữ +1), BP × 2 — theo người dùng 2026-12-04 (LEVEL_BONUS / BP_MULT trong script).
// Máy chủ: 5 mốc nhanh (≤ 75 điểm) TỰ NHẬN — 202612040009_fco_dcss_quick_ms_auto.sql; mốc chọn 1 trong 3, mốc 750 / 1.500 và Shop nhận qua 202612040016_fco_dcss_milestones.sql (fco_dcss_ms_rules — tests/dcss.test.ts so khớp).
export type DcssReward = { pack: string } | { bp: number } | { voucher: number } | { card: 'chance' | 'luck' } | { player: number; name: string; level: number } | { item: 'badge'; count: number };

// 5 mốc nhanh: điểm → các món nhận cùng lúc.
export const DCSS_MS_QUICK_REWARDS: Readonly<Record<number, readonly DcssReward[]>> = {
  1: [{ pack: 'dcssm-1' }, { voucher: 30 }],
  10: [{ pack: 'dcssm-10' }, { bp: 1_600_000 }],
  25: [{ pack: 'dcssm-25' }, { bp: 2_000_000 }],
  50: [{ pack: 'dcssm-50' }, { bp: 4_000_000 }],
  75: [{ pack: 'dcssm-75' }, { bp: 6_000_000 }],
};

// 18 mốc "chọn 1 trong 3": điểm → 3 lựa chọn, mỗi lựa chọn là các món nhận cùng lúc.
export const DCSS_MS_PICK_REWARDS: Readonly<Record<number, readonly (readonly DcssReward[])[]>> = {
  100: [[{ pack: 'dcssm-100-1' }, { bp: 8_000_000 }], [{ pack: 'dcssm-100-2' }, { bp: 8_000_000 }], [{ pack: 'dcssm-100-3' }, { bp: 8_000_000 }]],
  150: [[{ pack: 'dcssm-150-1' }, { bp: 10_000_000 }], [{ pack: 'dcssm-150-2' }, { bp: 10_000_000 }], [{ pack: 'dcssm-150-3' }, { bp: 10_000_000 }]],
  200: [[{ pack: 'dcssm-200-1' }, { card: 'chance' }, { voucher: 30 }, { bp: 12_000_000 }], [{ pack: 'dcssm-200-2' }, { card: 'chance' }, { voucher: 30 }, { bp: 12_000_000 }], [{ pack: 'dcssm-200-3' }, { card: 'chance' }, { voucher: 30 }, { bp: 12_000_000 }]],
  250: [[{ pack: 'dcssm-250-1' }, { bp: 16_000_000 }], [{ pack: 'dcssm-250-2' }, { bp: 16_000_000 }], [{ pack: 'dcssm-250-3' }, { bp: 16_000_000 }]],
  300: [[{ pack: 'dcssm-300-1' }, { bp: 20_000_000 }], [{ pack: 'dcssm-300-2' }, { bp: 20_000_000 }], [{ pack: 'dcssm-300-3' }, { bp: 20_000_000 }]],
  350: [[{ pack: 'dcssm-350-1' }, { bp: 24_000_000 }], [{ pack: 'dcssm-350-2' }, { bp: 24_000_000 }], [{ pack: 'dcssm-350-3' }, { bp: 24_000_000 }]],
  400: [[{ pack: 'dcssm-400-1' }, { bp: 28_000_000 }], [{ pack: 'dcssm-400-2' }, { bp: 28_000_000 }], [{ pack: 'dcssm-400-3' }, { bp: 28_000_000 }]],
  450: [[{ pack: 'dcssm-450-1' }, { bp: 32_000_000 }], [{ pack: 'dcssm-450-2' }, { bp: 32_000_000 }], [{ pack: 'dcssm-450-3' }, { bp: 32_000_000 }]],
  500: [[{ pack: 'dcssm-500-1' }, { card: 'luck' }, { voucher: 30 }, { bp: 40_000_000 }], [{ pack: 'dcssm-500-2' }, { card: 'luck' }, { voucher: 30 }, { bp: 40_000_000 }], [{ pack: 'dcssm-500-3' }, { card: 'luck' }, { voucher: 30 }, { bp: 40_000_000 }]],
  600: [[{ pack: 'dcssm-600-1' }, { bp: 60_000_000 }], [{ pack: 'dcssm-600-2' }, { bp: 60_000_000 }], [{ pack: 'dcssm-600-3' }, { bp: 60_000_000 }]],
  700: [[{ pack: 'dcssm-700-1' }, { bp: 80_000_000 }], [{ pack: 'dcssm-700-2' }, { bp: 80_000_000 }], [{ pack: 'dcssm-700-3' }, { bp: 80_000_000 }]],
  800: [[{ pack: 'dcssm-800-1' }, { bp: 120_000_000 }], [{ pack: 'dcssm-800-2' }, { bp: 120_000_000 }], [{ pack: 'dcssm-800-3' }, { bp: 120_000_000 }]],
  850: [[{ pack: 'dcssm-850-1' }, { bp: 160_000_000 }], [{ pack: 'dcssm-850-2' }, { bp: 160_000_000 }], [{ pack: 'dcssm-850-3' }, { bp: 160_000_000 }]],
  900: [[{ pack: 'dcssm-900-1' }, { bp: 200_000_000 }], [{ pack: 'dcssm-900-2' }, { bp: 200_000_000 }], [{ pack: 'dcssm-900-3' }, { bp: 200_000_000 }]],
  950: [[{ pack: 'dcssm-950-1' }, { bp: 220_000_000 }], [{ pack: 'dcssm-950-2' }, { bp: 220_000_000 }], [{ pack: 'dcssm-950-3' }, { bp: 220_000_000 }]],
  1000: [[{ pack: 'dcssm-1000-1' }, { bp: 240_000_000 }], [{ pack: 'dcssm-1000-2' }, { bp: 240_000_000 }], [{ pack: 'dcssm-1000-3' }, { bp: 240_000_000 }]],
  1100: [[{ pack: 'dcssm-1100-1' }, { bp: 260_000_000 }], [{ pack: 'dcssm-1100-2' }, { bp: 260_000_000 }], [{ pack: 'dcssm-1100-3' }, { bp: 260_000_000 }]],
  1350: [[{ pack: 'dcssm-1350-1' }, { bp: 320_000_000 }], [{ pack: 'dcssm-1350-2' }, { bp: 320_000_000 }], [{ pack: 'dcssm-1350-3' }, { bp: 320_000_000 }]],
};

// Mốc 750: quay trúng "Nhận ngẫu nhiên 1 trong 3" (3 gói cầu thủ EL), không trúng thì chọn 1 trong 3 quà mốc.
export const DCSS_MID_RANDOM: readonly DcssReward[] = [{ player: 4107, name: 'L. Suárez', level: 1 }, { player: 4095, name: 'K. Rummenigge', level: 1 }, { player: 4093, name: 'Ronaldinho', level: 1 }];
export const DCSS_MID_PICK: readonly (readonly DcssReward[])[] = [[{ pack: 'dcssm-750-1' }, { bp: 100_000_000 }], [{ pack: 'dcssm-750-2' }, { bp: 100_000_000 }], [{ pack: 'dcssm-750-3' }, { bp: 100_000_000 }]];

// Mốc 1.500 ("Tỷ lệ 1%"): nhận 1 trong 4 gói cầu thủ EL.
export const DCSS_END_RANDOM: readonly DcssReward[] = [{ player: 4085, name: 'C. Ronaldo', level: 1 }, { player: 4086, name: 'L. Messi', level: 1 }, { player: 4127, name: 'S. Gerrard', level: 1 }, { player: 4139, name: 'E. Hazard', level: 1 }];

// Shop quà tích lũy đặc biệt: 16 ô theo thứ tự Excel, goal = số điểm cho mỗi lần đổi.
export const DCSS_SHOP_REWARDS: readonly { goal: number; rewards: readonly DcssReward[] }[] = [
  { goal: 1_500, rewards: [{ pack: 'dcssm-s1500-1' }, { voucher: 30 }, { bp: 360_000_000 }] },
  { goal: 1_500, rewards: [{ pack: 'dcssm-s1500-2' }, { voucher: 30 }, { bp: 360_000_000 }] },
  { goal: 1_500, rewards: [{ pack: 'dcssm-s1500-3' }, { voucher: 30 }, { bp: 360_000_000 }] },
  { goal: 1_500, rewards: [{ pack: 'dcssm-s1500-4' }, { voucher: 30 }, { bp: 360_000_000 }] },
  { goal: 7_500, rewards: [{ pack: 'dcssm-s7500-1' }, { voucher: 35 }, { bp: 400_000_000 }] },
  { goal: 10_500, rewards: [{ pack: 'dcssm-s10500-1' }, { voucher: 35 }, { bp: 440_000_000 }] },
  { goal: 10_500, rewards: [{ item: 'badge', count: 1 }, { voucher: 35 }, { bp: 440_000_000 }] },
  { goal: 15_000, rewards: [{ pack: 'dcssm-s15000-1' }, { voucher: 40 }, { bp: 520_000_000 }] },
  { goal: 15_000, rewards: [{ pack: 'dcssm-s15000-2' }, { voucher: 40 }, { bp: 520_000_000 }] },
  { goal: 22_500, rewards: [{ pack: 'dcssm-s22500-1' }, { voucher: 40 }, { bp: 560_000_000 }] },
  { goal: 30_000, rewards: [{ pack: 'dcssm-s30000-1' }, { voucher: 40 }, { bp: 600_000_000 }] },
  { goal: 37_500, rewards: [{ pack: 'dcssm-s37500-1' }, { voucher: 40 }, { bp: 620_000_000 }] },
  { goal: 45_000, rewards: [{ pack: 'dcssm-s45000-1' }, { voucher: 40 }, { bp: 640_000_000 }] },
  { goal: 45_000, rewards: [{ pack: 'dcssm-s45000-2' }, { voucher: 40 }, { bp: 640_000_000 }] },
  { goal: 52_500, rewards: [{ pack: 'dcssm-s52500-1' }, { voucher: 40 }, { bp: 700_000_000 }] },
  { goal: 52_500, rewards: [{ pack: 'dcssm-s52500-2' }, { voucher: 40 }, { bp: 700_000_000 }] },
];
