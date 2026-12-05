// Trang Quản trị tách khỏi game (người dùng 2026-12-05: "tách toàn bộ trang quản trị ra 1 trang riêng"): quan-tri.html cùng bản build
// với game (cùng tên miền, cùng mã dữ liệu kho thẻ để Đồng bộ đúng). Game chỉ còn nút mở trang này ở tab riêng (luôn cùng một tab).
import type { AdminTab } from './AdminPanel';

export const ADMIN_PAGE = 'quan-tri.html';
export const ADMIN_WINDOW = 'tfc-admin';
export const adminPageUrl = (tab?: AdminTab) => `${import.meta.env.BASE_URL}${ADMIN_PAGE}${tab ? `#${tab}` : ''}`;
export function openAdminPage(tab?: AdminTab) {
  const win = window.open(adminPageUrl(tab), ADMIN_WINDOW);
  win?.focus();
}
