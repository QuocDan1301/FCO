import { seasons } from './game';
import type { Tier } from './game';
import { seasonFullName } from './season-names';
import { clubFullName } from './club-names';

// Nhãn hiển thị của mẫu thông tin Tạo thẻ, dùng ở trang sự kiện và trang Quản trị.
export const mycardSeasonLabel = (tier: string) => { const short = seasons[tier as Tier] ?? tier, full = seasonFullName(tier as Tier); return full && full.toLowerCase() !== short.toLowerCase() ? `${short} · ${full}` : short; };
export const mycardTeamColor = (r: { club?: string; nation?: string }) => [r.club ? clubFullName(r.club) : '', r.nation ?? ''].filter(Boolean).join(' · ');
