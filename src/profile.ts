import { dayKey } from './game';
import type { Profile } from './game';

// Phần thuần của Thông tin HLV (src/ProfileCard.tsx), dùng chung cho test.
export const GENDERS: { id: NonNullable<Profile['gender']>; label: string }[] = [
  { id: 'male', label: 'Nam' },
  { id: 'female', label: 'Nữ' },
  { id: 'other', label: 'Khác' },
];
// Số ngày tối đa của từng tháng (không có năm nên tháng 2 nhận tới 29).
export const MONTH_DAYS = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
export const isBirthday = (value: unknown): value is string => {
  if (typeof value !== 'string' || !/^\d{2}-\d{2}$/.test(value)) return false;
  const [day, month] = value.split('-').map(Number);
  return month >= 1 && month <= 12 && day >= 1 && day <= MONTH_DAYS[month - 1];
};
export const pad = (n: number) => String(n).padStart(2, '0');
// Số ngày đã chơi tính theo lịch giờ Việt Nam, kể cả ngày bắt đầu: tạo tài khoản hôm nay = 1 ngày.
export function playedDays(joined: number, now = Date.now()) {
  const start = Date.parse(dayKey(new Date(joined))), today = Date.parse(dayKey(new Date(now)));
  return Math.max(1, Math.round((today - start) / 86_400_000) + 1);
}
// Loại tài khoản (máy chủ quyết, fco_account_tier): Premium / Luxury admin đặt (fco_wallets.account_tier, 202611110003) HOẶC tự lên khi tổng nạp ≥ 10.000 / 50.000 FC
// (202612100028_fco_premium_luxury_topup.sql); không phải gói thành viên trong Shop.
export type AccountTier = 'classic' | 'premium' | 'luxury' | 'royal' | 'supreme' | 'imperial';
export const ACCOUNT_TIERS: Record<AccountTier, string> = { classic: 'Classic', premium: 'Premium', luxury: 'Luxury', royal: 'Royal', supreme: 'Supreme', imperial: 'Imperial' };
export const accountTierOf = (tier: unknown): AccountTier => tier === 'premium' || tier === 'luxury' || tier === 'royal' || tier === 'supreme' || tier === 'imperial' ? tier : 'classic';
// Hạng trả phí (Premium / Luxury, migration 202611120011): dùng được hiệu ứng tên; Luxury thêm hiệu ứng riêng.
// Royal (tự lên khi nạp đủ 100.000 FC, vĩnh viễn; migration 202611240003): đứng trên Luxury, thêm 6 hiệu ứng độc quyền.
// Supreme (tự lên khi nạp đủ 200.000 FC, vĩnh viễn; migration 202612100017_fco_supreme.sql): đứng trên Royal, thêm 4 hiệu ứng khung cánh độc quyền.
// Imperial (tự lên khi nạp đủ 500.000 FC, vĩnh viễn; migration 202612230004_fco_imperial.sql): hạng cao nhất, thêm 4 hiệu ứng khung rồng,
// giảm 95% thuế bán và +10 lượt bảo vệ nâng cấp bằng BP mỗi ngày.
// Premium / Luxury tự gia hạn khi tổng FC nạp trong kỳ vừa qua đủ mốc (migration 202611240005_fco_tier_auto_renew.sql, fco_tier_renew_rules): khớp máy chủ.
// Từ 202612100018_fco_tier_permanent.sql Premium / Luxury vĩnh viễn nên không còn tự gia hạn; giữ mốc cũ để đối chiếu migration 202611240005.
// TIER_FOREVER: hạn "vĩnh viễn" trong bản lưu (máy chủ gửi tierUntil null) = mốc ngày lớn nhất của Date, vẫn là số nguyên an toàn.
export const TIER_FOREVER = 8_640_000_000_000_000;
export const TIER_RENEW = { premium: { fc: 10_000, days: 7 }, luxury: { fc: 50_000, days: 30 } } as const;
export const paidTier = (tier: unknown) => tier === 'premium' || tier === 'luxury' || tier === 'royal' || tier === 'supreme' || tier === 'imperial';
