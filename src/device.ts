// Điện thoại và máy bảng vẽ bố cục PC rồi thu nhỏ cho vừa màn (script screen-fit trong index.html), nên bề ngang CSS không còn cho biết đang ở máy nào.

// Điện thoại cảm ứng, xác định theo cạnh ngắn của màn thật.
export const isTouchPhone = () => matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) <= 600;

// Máy đủ sức phát video hoạt cảnh mở thẻ (bản "Đầy đủ"): máy tính / máy bảng trên 2 nhân và trên 2 GB; điện thoại phải trên 4 nhân và trên 4 GB
// (Chrome Android báo 8 khi máy có từ 8 GB). Người dùng 2026-12-23 (thử khung responsive 567×255, đã chọn bản đẹp nhất mà vẫn ra đường hầm cũ):
// trước đó mọi điện thoại đều bị ép về cảnh cũ. iPhone báo tối đa 4 nhân nên vẫn dùng cảnh cũ — an toàn với lỗi văng trang do thiếu bộ nhớ.
export const videoCapable = () => {
  const cores = navigator.hardwareConcurrency || 4, memory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 8;
  return isTouchPhone() ? cores > 4 && memory > 4 : cores > 2 && memory > 2;
};

// Tỉ lệ thu nhỏ đang áp dụng (1 = không thu). Canvas nhân thêm số này để không vẽ nhiều điểm ảnh hơn màn hình hiển thị được.
export const fitScale = () => (window as Window & { __FCO_FIT_SCALE?: number }).__FCO_FIT_SCALE ?? 1;
