import { MAX_LEVEL, PROTECT_MIN_LEVEL, getPlayer, ovr, players } from './game';
import { isCustomCard } from './custom-cards';
import { seasonPriceTable } from './group-price';
import type { PriceGroup } from './group-price';

// Giá THAM CHIẾU để thu phí Bảo vệ nâng cấp của thẻ riêng (custom-cards.ts). Người dùng 2026-12-24: "thu phí bảo vệ cho thẻ đặc biệt" — trước đó
// thẻ riêng có giá 0 BP nên bảo vệ 100% miễn phí, đập phôi rác mãi mà không mất cấp.
// 2026-12-27 người dùng cho MIỄN PHÍ trở lại (202612270008_fco_custom_protect_free.sql): CUSTOM_PROTECT_FREE = true → giá tham chiếu và phí = 0.
// Muốn thu lại phí thì đổi về false, chạy lại 202612240010 rồi Đồng bộ dữ liệu; khi đó:
// Giá = thẻ thường cùng mùa, cùng OVR ở nhóm giá 3 (hầu hết thẻ thường ngang OVR thẻ riêng thuộc nhóm này), không dao động theo giờ.
// CHỈ dùng cho phí bảo vệ: giá trị thẻ, giá trị đội hình, chợ của thẻ riêng vẫn là 0 BP. Thẻ riêng thêm sau này tự có giá tham chiếu.
// Máy chủ đọc rules.protectPrices của bộ dữ liệu (202612240010_fco_custom_protect_fee.sql) → đổi thì phải Đồng bộ dữ liệu.
export const CUSTOM_PROTECT_FREE = true;
export const CUSTOM_PROTECT_GROUP: PriceGroup = 3;
const tables = new Map<number, number[]>();
export function customProtectPrice(playerId: number, level: number): number | null {
  if (!isCustomCard(playerId)) return null;
  if (CUSTOM_PROTECT_FREE) return 0;
  let table = tables.get(playerId);
  if (!table) tables.set(playerId, table = seasonPriceTable(getPlayer({ playerId }).tier, CUSTOM_PROTECT_GROUP, at => ovr({ playerId, level: at }), MAX_LEVEL));
  return table[level - 1] ?? null;
}
// { mã thẻ: giá tham chiếu +1 … +16 }; cấp chưa dùng được bảo vệ ghi 0 cho gọn.
export const customProtectPrices = (): Record<string, number[]> => Object.fromEntries(players.filter(p => isCustomCard(p.id)).map(p =>
  [String(p.id), Array.from({ length: MAX_LEVEL }, (_, i) => i + 1 >= PROTECT_MIN_LEVEL && i + 1 < MAX_LEVEL ? customProtectPrice(p.id, i + 1)! : 0)]));
