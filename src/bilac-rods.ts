// Dùng chung cho trang sự kiện (BilacPage) và banner trang chủ (HomeEventBanners): banner vẽ quân cờ lên cùng ảnh bàn trống table-3.webp
// (người dùng 2026-12-12: "banner sự kiện không có các quân cờ trên bàn bi lắc").
// Cầu thủ trên 4 thanh của ảnh bàn (đo trên table-3.webp 1546×938, % theo bàn): y = tâm thanh, l/r = hai đầu thanh trong sân,
// h = chiều cao hình (cqw); men = [vị trí trên thanh, màu áo]. Thanh đi sau lưng cầu thủ, ngang eo (mép dưới áo ≈ giữa hình).
export const RODS = [
  { y: 29.4, l: 33.8, r: 66.3, h: 6.6, men: [[.23, 'brown'], [.48, 'blue'], [.74, 'brown']] },
  { y: 37.1, l: 30.7, r: 69.5, h: 7.8, men: [[.16, 'yellow'], [.39, 'yellow'], [.61, 'yellow'], [.83, 'yellow']] },
  { y: 46.9, l: 27.0, r: 73.2, h: 9.3, men: [[.17, 'brown'], [.38, 'brown'], [.6, 'brown'], [.81, 'brown']] },
  { y: 58.0, l: 22.3, r: 77.6, h: 11.1, men: [[.31, 'yellow'], [.5, 'green'], [.69, 'yellow']] },
] as const;
