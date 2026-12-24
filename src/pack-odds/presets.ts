import type { BandRow, LevelRow, SeasonGroup } from './engine';

// Mẫu tỷ lệ gợi ý cho trang quản trị; bấm là chép vào bảng, sửa được mọi dòng. Không tự áp cho gói nào.
export const ALPHAS: { value: number; label: string }[] = [
  { value: 0, label: 'Đồng đều' }, { value: .3, label: 'Nhẹ' }, { value: .5, label: 'Vừa' }, { value: .65, label: 'Khuyên dùng' }, { value: .8, label: 'Mạnh' }, { value: 1, label: 'Nghịch đảo giá' }, { value: 1.5, label: 'Rất mạnh' },
];
export const TOPS = [10, 20, 30, 50, 100, 150, 200, 300, 500];
// Chỉ dùng cho TOP 100: các khoảng bám theo đúng 100 hạng. TOP khác dùng scaleBands (co giãn theo số hạng) rồi admin chỉnh lại.
export const TOP100: BandRow[] = [
  { from: 1, to: 1, pct: .05 }, { from: 2, to: 5, pct: .45 }, { from: 6, to: 10, pct: 1.5 }, { from: 11, to: 20, pct: 5 },
  { from: 21, to: 40, pct: 13 }, { from: 41, to: 60, pct: 25 }, { from: 61, to: 100, pct: 55 },
];
/** Chia lại các khoảng cho TOP n (n ≥ 7): giữ tỷ lệ nhóm của mẫu TOP 100, ranh giới hạng co theo n. Chỉ là gợi ý ban đầu. */
export function scaleBands(n: number): BandRow[] {
  let from = 1;
  return TOP100.map((row, i) => {
    const rest = TOP100.length - 1 - i, to = i === TOP100.length - 1 ? n : Math.min(n - rest, Math.max(from, Math.round(row.to! * n / 100)));
    const out = { ...row, from, to }; from = to + 1; return out;
  });
}
export const OVR110: BandRow[] = [
  { from: 110, to: 112, pct: 40 }, { from: 113, to: 115, pct: 28 }, { from: 116, to: 118, pct: 17 }, { from: 119, to: 121, pct: 9 },
  { from: 122, to: 124, pct: 4 }, { from: 125, to: 127, pct: 1.5 }, { from: 128, to: 130, pct: .45 }, { from: 131, to: null, pct: .05 },
];
export const LEVEL_5_10: LevelRow[] = [{ level: 5, pct: 55 }, { level: 6, pct: 27 }, { level: 7, pct: 12 }, { level: 8, pct: 5 }, { level: 9, pct: .9 }, { level: 10, pct: .1 }];
// Mã mùa thật trong game: prime = INFINITE PRIME (IP), el, naruto, db, my. "Mùa cao cấp khác" / "Mùa phổ thông" là lựa chọn mẫu.
export const SEASON_MIX: SeasonGroup[] = [
  { name: 'Mùa phổ thông', seasons: ['uc', 'wg', 'ut', 'cu', 'gru', 'rtn', 'dc', 'cc'], pct: 50 },
  { name: 'Mùa cao cấp khác', seasons: ['stellar', 'eternal', 'prm', 'ts25'], pct: 25 },
  { name: 'IP', seasons: ['prime'], pct: 12 }, { name: 'EL', seasons: ['el'], pct: 7 }, { name: 'NARUTO', seasons: ['naruto'], pct: 3 },
  { name: 'Dragon Ball', seasons: ['db'], pct: 2 }, { name: 'MYTHIC', seasons: ['my'], pct: 1 },
];
