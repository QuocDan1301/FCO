import type { DcssReward } from './dcss-milestones';

// Quà BXH NGÀY sự kiện Đường chuyền siêu sao — theo bảng người dùng gửi 2026-12-04 (bảng 2: mỗi hạng 4 quà; phần tử thứ n = hạng n + 1, mỗi hạng [quà 1, quà 2, quà 3, quà 4]).
//   Quà 1: top 1 → 6 Gói EL 135+ / 134+ / 133+ / 132+ / 131+ / 130+, top 7 Gói EL All, top 8 Gói IP 135+ (+7), top 9 – 10 Gói IP 134+ (+7).
//   Quà 2 (người dùng gửi lại đủ cột): Gói TKL Chỉ định 1 / 2 / 3 / 4 / 5 (+13) cho top 1 → 5 (top 5 đổi từ Chỉ định 1 sang Chỉ định 5 theo người dùng 2026-12-04,
//   máy chủ 202612040021_fco_dcss_rank_tkl_c5.sql), Gói TKL All (+13) cho top 6 → 10.
//   Quà 3: Gói 26TY Chỉ định 5 / 10 / 15 / 20 (+12) cho top 1 → 4, top 5 Gói 26TY All (+12), top 6 Gói 26TY Chỉ định 4 (+11)
//   (người dùng 2026-12-04 đổi từ Chỉ định 25 / 30 (+12); máy chủ 202612040022_fco_dcss_rank_ty26.sql), Chỉ định 5 / 10 / 15 / 20 (+11) cho top 7 → 10.
//   Quà 4: BP — bảng ghi 1000B … 100B, hiểu B = tỷ (1.000 tỷ … 100 tỷ BP).
// Gói dcsst-* tạo bằng scripts/dcss-rank-packs.mts. Máy chủ chốt hạng / phát quà: 202612040019_fco_dcss_rank.sql (bảng fco_dcss_rank_rewards).
const B = 1_000_000_000;
const row = (first: string, tkl: string, draft: string, bp: number): readonly (DcssReward | null)[] => [{ pack: `dcsst-${first}` }, { pack: `dcsst-tkl-${tkl}-13` }, { pack: `dcsst-ty26-${draft}` }, { bp: bp * B }];
export const DCSS_DAY_TOP_PRIZES: readonly (readonly (DcssReward | null)[])[] = [
  row('el135', 'c1', 'c5-12', 1000),
  row('el134', 'c2', 'c10-12', 900),
  row('el133', 'c3', 'c15-12', 800),
  row('el132', 'c4', 'c20-12', 700),
  row('el131', 'c5', 'all-12', 600),
  row('el130', 'all', 'c4-11', 500),
  row('el-all', 'all', 'c5-11', 400),
  row('ip135-7', 'all', 'c10-11', 300),
  row('ip134-7', 'all', 'c15-11', 200),
  row('ip134-7', 'all', 'c20-11', 100),
];

// Quà BXH TỔNG — theo bảng người dùng gửi 2026-12-04, top n (n = 1 … 10) nhận:
//   Quà 1: Gói EL Chỉ định n · Quà 2: Gói Naruto Chỉ định n (+8) · Quà 3: Gói TSUBASA Chỉ định n (+11) · Quà 4: BP 10000B … 1000B (B = tỷ: 10.000 tỷ giảm 1.000 tỷ mỗi hạng).
// "Chỉ định n" = tự chọn 1 trong n cầu thủ giá cao nhất của mùa (chỉ định 1 = nhận thẳng thẻ đắt nhất).
export const DCSS_ALL_TOP_PRIZES: readonly (readonly (DcssReward | null)[])[] = Array.from({ length: 10 }, (_, i) => i + 1).map(n => [
  { pack: `dcsst-el-c${n}` }, { pack: `dcsst-naruto-c${n}-8` }, { pack: `dcsst-tsu-c${n}-11` }, { bp: (11 - n) * 1000 * B },
]);
