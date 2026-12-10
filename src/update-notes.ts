// Thông tin cập nhật (banner ngay dưới băng chuyền sự kiện, trên "Ý nghĩa các mùa thẻ" ở trang chủ, người dùng 2026-12-06). Bản mới nhất đặt ĐẦU mảng.
// Thêm bản mới: chèn { date, items } lên đầu — banner hiện nhãn MỚI cho tới khi người chơi mở xem (nhớ theo date ở localStorage).
export type UpdateNote = { date: string; items: string[] };

export const UPDATE_NOTES: readonly UpdateNote[] = [
  { date: '10/12/2026', items: [
    'Ra mắt mùa thẻ mới - Dragon Ball',
    'Thay đổi intro, nền mang chủ đề Dragon Ball',
    'Thêm 2 huyền thoại L.Messi và C.Ronaldo mùa ITM',
    'Ra mắt sự kiện G.O.A.T tri ân 2 huyền thoại',
    'Tăng giá mức thẻ +8 tất cả các mùa thẻ',
    'Thay đổi cơ chế áp dụng thuế bán cầu thủ',
    'Thêm đặc quyền Supreme',
    'Fix 1 số lỗi',
  ] },
  { date: '06/12/2026', items: [
    'Thêm mùa Mythic (MY) độc quyền TFC VIP',
    'Thêm intro và mật khẩu cấp 2',
    'Thay đổi giao diện trang chủ với chủ đề Naruto',
    'Khởi động chặng đua Đặc huấn tháng 12',
    'Thêm trang Ý nghĩa các mùa thẻ',
    'Sửa một vài lỗi',
  ] },
];

export const UPDATE_SEEN_KEY = 'fco-update-seen';
export const latestUpdate = (): UpdateNote | null => UPDATE_NOTES[0] ?? null;
export function updateUnseen(read: (key: string) => string | null = k => { try { return localStorage.getItem(k); } catch { return null; } }) {
  const latest = latestUpdate();
  return !!latest && read(UPDATE_SEEN_KEY) !== latest.date;
}
export function markUpdateSeen() {
  const latest = latestUpdate();
  if (latest) try { localStorage.setItem(UPDATE_SEEN_KEY, latest.date); } catch { /* Trình duyệt chặn lưu: lần sau vẫn hiện MỚI. */ }
}
