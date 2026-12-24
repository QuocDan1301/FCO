// Thông tin cập nhật (banner ngay dưới băng chuyền sự kiện, trên "Ý nghĩa các mùa thẻ" ở trang chủ, người dùng 2026-12-06). Bản mới nhất đặt ĐẦU mảng.
// Thêm bản mới: chèn { date, items } lên đầu — banner hiện nhãn MỚI cho tới khi người chơi mở xem (nhớ theo date ở localStorage).
// title: chữ thay cho "Cập nhật ngày" ở đầu khối (đợt lớn).
export type UpdateNote = { date: string; title?: string; items: string[] };

export const UPDATE_NOTES: readonly UpdateNote[] = [
  { date: '24/12/2026', title: 'BIG UPDATE', items: [
    'Ra mắt 3 mức cộng Hắc kim: +14, +15, +16',
    'Điều chỉnh toàn bộ giá cầu thủ, BP xuống 100 lần',
    'Limit đa số cầu thủ từ +6 đến +16 (phôi vẫn bán bình thường)',
    'Tăng OVR 1 số mùa cũ',
    'Điều chỉnh cơ chế ghép trận và tính điểm GLXH',
    'Giá cầu thủ sẽ reset sau mỗi 2 giờ',
    'Giới hạn số lần bảo vệ cầu thủ',
    'Điều chỉnh cách chọn chỉ số ẩn vàng',
    'Thêm quà xếp hạng cho GLXH',
    'Thêm chế độ GLXH 2.0',
    'Thêm cảnh mở thẻ mới',
    'Thêm hiệu ứng miniface cho mùa DB và Naruto',
    'Ra mắt đặc quyền Imperial',
    'Ra mắt mùa thẻ độc quyền mới - Blue Lock',
    'Sự kiện tuần mới - Thăng Cấp Đỉnh Cao',
  ] },
  { date: '15/12/2026', items: [
    'Ra mắt mùa độc quyền mới: PHOENIX RISING',
    'Thêm trạng thái khôi phục khi đập thẻ',
    'Cập nhật quà sự kiện đập 8',
    'Thêm vầng sáng cho miniface các mùa cao cấp',
    'Fix 1 vài lỗi',
  ] },
  { date: '10/12/2026', items: [
    'Ra mắt mùa thẻ mới - Dragon Ball',
    'Thay đổi intro, nền mang chủ đề Dragon Ball',
    'Thêm 2 huyền thoại L.Messi và C.Ronaldo mùa ITM',
    'Ra mắt sự kiện G.O.A.T tri ân 2 huyền thoại',
    'Tăng giá mức thẻ +8 tất cả các mùa thẻ',
    'Thay đổi cơ chế áp dụng thuế bán cầu thủ',
    'Thêm đặc quyền Supreme',
    'Yêu cầu mã xác nhận tối đa 3 tài khoản mỗi người chơi',
    'Ra mắt sự kiện tạo thẻ của riêng bạn',
    'Ảnh nền có thể thay đổi ngày/đêm theo thời gian thực',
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
// Dấu "đã xem" = ngày + số dòng: thêm dòng vào đợt cùng ngày (người dùng 2026-12-10 bổ sung 2 dòng vào đợt 10/12) thì nhãn MỚI hiện lại.
export const updateSeenMark = (note: UpdateNote) => `${note.date}#${note.items.length}`;
export function updateUnseen(read: (key: string) => string | null = k => { try { return localStorage.getItem(k); } catch { return null; } }) {
  const latest = latestUpdate();
  return !!latest && read(UPDATE_SEEN_KEY) !== updateSeenMark(latest);
}
export function markUpdateSeen() {
  const latest = latestUpdate();
  if (latest) try { localStorage.setItem(UPDATE_SEEN_KEY, updateSeenMark(latest)); } catch { /* Trình duyệt chặn lưu: lần sau vẫn hiện MỚI. */ }
}
