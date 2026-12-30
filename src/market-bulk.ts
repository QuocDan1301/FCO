import { INVENTORY_CARD_CAP } from './game';

// Mua nhiều cầu thủ một lần (người dùng 2026-12-30: "bỏ giới hạn mua nhanh nhiều cầu thủ", trước 10 ở bảng Mua cầu thủ, 100 ở màn đập thẻ).
// Số lượng chỉ còn theo chỗ trống của kho; máy chủ nhận tối đa SERVER_BULK thẻ mỗi lệnh (202611280002_fco_mkt_bulk_buy_100.sql) nên chia thành nhiều lệnh.
export const SERVER_BULK = 100;
// Lệnh mua treo tối đa của một người: maxOpenBuy trong fco_mkt_rules().
export const MAX_OPEN_BUY = 50;
const PENDING_FLOOR = 10;

// direct: thẻ vào thẳng kho (máy chủ từ chối cả lệnh nếu vượt kho). Còn lại thẻ chờ ở Lịch sử chuyển nhượng và phải nhận hết một lần,
// nên trừ luôn số đang chờ để không mua quá mức nhận được; kho đầy vẫn mua được PENDING_FLOOR thẻ như trước.
export function buyLimit(room: number, pending: number, direct: boolean): number {
  return Math.min(INVENTORY_CARD_CAP, direct ? Math.max(1, room) : Math.max(PENDING_FLOOR, room - pending));
}

export type BulkResult = { bought: number; spent: number; error: string };
// Gửi lần lượt từng lệnh ≤ SERVER_BULK; dừng khi máy chủ mua thiếu (hết người bán / hết BP) hoặc báo lỗi. Phần đã mua luôn được trả về.
export async function buyInChunks(count: number, send: (n: number) => Promise<{ bought: number; spent: number }>): Promise<BulkResult> {
  let bought = 0, spent = 0;
  while (bought < count) {
    const n = Math.min(SERVER_BULK, count - bought);
    try {
      const r = await send(n);
      bought += r.bought; spent += r.spent;
      if (r.bought < n) break;
    } catch (e) { return { bought, spent, error: (e as Error).message }; }
  }
  return { bought, spent, error: '' };
}
