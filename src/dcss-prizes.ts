// Sinh bởi scripts/build-dcss-prizes.py từ Tài liệu/quaracdcss.xlsx — quà trên bảng MATCH LIVE của Đường chuyền siêu sao: 8 xu × 6 mức điểm.
// Mỗi dòng theo cột B..G của Excel = DCSS_PRIZE_POINTS (1, 2, 3, 5, 10, 20 điểm); bảng trong game vẽ ngược lại (20 → 1 từ trái sang).
// So với Excel: mọi gói +2 cấp thẻ (trần +13), BP × 9 (× 2 rồi × 4,5 — người dùng 2026-12-04 muốn ~300 tỷ BP / vòng), FC giữ nguyên (LEVEL_BONUS / BP_MULT trong script).
// Quà thật khi trúng do máy chủ quyết định (bảng fco_dcss_discs: 202612040002_fco_dcss.sql, BP mới ở 202612040008_fco_dcss_bp_x45.sql) — đổi quà thì chạy lại script và làm migration mới.
export type DcssPrize = { bp: number } | { fc: number } | { pack: string };
export type DcssDiscId = 'cyan' | 'red' | 'yellow' | 'violet' | 'orange' | 'pink' | 'green' | 'blue';
export const DCSS_PRIZE_POINTS = [1, 2, 3, 5, 10, 20] as const;
export const DCSS_PRIZES: Record<DcssDiscId, DcssPrize[]> = {
  cyan: [{ bp: 1800000000 }, { pack: 'dcss-top80-lwb-8' }, { bp: 2700000000 }, { pack: 'dcss-114-n7le-8' }, { fc: 1500 }, { pack: 'dcss-n7-all-8' }],
  red: [{ bp: 810000000 }, { pack: 'dcss-top200-chr-11' }, { bp: 1350000000 }, { pack: 'dcss-top100-lwbbgc-8' }, { fc: 1300 }, { pack: 'dcss-le50-8' }],
  yellow: [{ bp: 630000000 }, { pack: 'dcss-122-usp-56' }, { bp: 1080000000 }, { pack: 'dcss-109-n7lw-8' }, { fc: 1100 }, { pack: 'dcss-wb30-8' }],
  violet: [{ bp: 585000000 }, { pack: 'dcss-top200-lwbbgc-8' }, { bp: 900000000 }, { pack: 'dcss-top125-lwb-8' }, { fc: 900 }, { pack: 'dcss-112-bgc-9' }],
  orange: [{ bp: 405000000 }, { pack: 'dcss-top325-lwbb-8' }, { bp: 540000000 }, { pack: 'dcss-107-n7lw-8' }, { fc: 700 }, { pack: 'dcss-bdo20-8' }],
  pink: [{ bp: 288000000 }, { pack: 'dcss-105-mix-78' }, { bp: 360000000 }, { pack: 'dcss-107-mix-78' }, { fc: 500 }, { pack: 'dcss-bld20-9' }],
  green: [{ bp: 252000000 }, { pack: 'dcss-118-dus-5' }, { bp: 315000000 }, { pack: 'dcss-108-lwb-8' }, { fc: 300 }, { pack: 'dcss-gru30-9' }],
  blue: [{ bp: 225000000 }, { pack: 'dcss-117-dus-5' }, { bp: 270000000 }, { pack: 'dcss-108-lwbbgc-8' }, { fc: 100 }, { pack: 'dcss-icontm-all' }],
};
