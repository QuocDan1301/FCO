// Góp ý của người chơi (202612260002_fco_feedback.sql): nút cạnh hộp quà trên thanh trên cùng, admin đọc ở Quản trị → Góp ý.
export type FeedbackKind = 'idea' | 'bug';
export type FeedbackItem = { id: number; kind: FeedbackKind; body: string; at: number; seen: boolean };
export type FeedbackState = { left: number; items: FeedbackItem[] };
export type FeedbackAdminRow = FeedbackItem & { page: string | null; user: string; coach: string | null; login: string; email: string | null };
export type FeedbackAdminState = { new: number; total: number; matched: number; rows: FeedbackAdminRow[] };

export const FEEDBACK_MIN = 10;
export const FEEDBACK_MAX = 1000;
export const FEEDBACK_KINDS: Record<FeedbackKind, { label: string; placeholder: string }> = {
  idea: { label: 'Góp ý', placeholder: 'Bạn muốn game thêm hoặc sửa điều gì?' },
  bug: { label: 'Báo lỗi', placeholder: 'Lỗi xảy ra ở đâu, lúc bạn đang làm gì?' },
};
/** Màn hình người chơi đang mở lúc gửi, để admin biết góp ý nói về phần nào. */
const PAGES: Record<string, string> = { packs: 'Trang chủ', collection: 'Quản lý cầu thủ', lineup: 'Đội hình', market: 'Chuyển nhượng', upgrade: 'Nâng cấp thẻ', inventory: 'Vật phẩm', shop: 'Shop', locker: 'Phòng thay đồ', history: 'Lịch sử', missions: 'Nhiệm vụ', ranked: 'Giả lập xếp hạng', penalty: 'Penalty', ranks: 'Bảng xếp hạng', 'upgrade-ranks': 'BXH Đập thẻ', plus8: 'BXH Đập +8', pvp: 'GLXH 2.0', mycard: 'Tạo thẻ' };
export const feedbackPage = (page: string | null) => page ? PAGES[page] ?? page : '';

export const feedbackClean = (value: string) => value.normalize('NFC').replace(/\r\n/g, '\n').replace(/\n\s*\n\s*/g, '\n\n').trim();
/** Lỗi của nội dung đang nhập (máy chủ kiểm tra lại y như vậy); '' = gửi được. */
export function feedbackError(value: string) {
  const size = [...feedbackClean(value)].length;
  if (size < FEEDBACK_MIN) return `Viết rõ hơn một chút, ít nhất ${FEEDBACK_MIN} ký tự.`;
  if (size > FEEDBACK_MAX) return `Nội dung tối đa ${FEEDBACK_MAX.toLocaleString('vi-VN')} ký tự.`;
  return '';
}
