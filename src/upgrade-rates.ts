// Tỷ lệ đập thẻ từ +14 trở lên do admin chỉnh trên máy chủ (202612220005_fco_upgrade_rates.sql). Khoá = cấp đạt được khi thành công.
// Để riêng khỏi UPGRADE_LEVELS: bộ dữ liệu đồng bộ (inventory-catalog.ts) luôn gửi tỷ lệ GỐC, nên mã phiên bản không đổi khi admin chỉnh.
export const RATE_EDIT_MIN_LEVEL = 14;
let overrides: Readonly<Record<number, number>> = {};

export function parseUpgradeRates(data: unknown): Record<number, number> {
  const out: Record<number, number> = {};
  if (data && typeof data === 'object') for (const [key, value] of Object.entries(data)) {
    const level = Number(key);
    if (Number.isInteger(level) && level >= RATE_EDIT_MIN_LEVEL && typeof value === 'number' && value >= 0 && value <= 100) out[level] = value;
  }
  return out;
}
export const setUpgradeRates = (rates: Record<number, number>) => { overrides = rates; };
export const upgradeRateFor = (level: number, base: number) => overrides[level] ?? base;

// Ô nhập của admin: "1,5" / "1.5"; null = không hợp lệ (0–100, tối đa 2 số lẻ).
export function parseRateInput(text: string): number | null {
  const t = text.trim().replace(',', '.');
  if (!/^\d{1,3}(\.\d{1,2})?$/.test(t)) return null;
  const n = Number(t);
  return n <= 100 ? n : null;
}
