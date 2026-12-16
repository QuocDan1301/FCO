// Sự kiện "Tạo thẻ cầu thủ của bạn" (người dùng 2026-12-10; máy chủ: supabase/migrations/202612100021_fco_mycard.sql).
// Nạp tích luỹ trong đợt 10.000 FC → vé tạo thẻ OVR (+1) tối đa 130; mỗi 10.000 FC thêm +2 OVR, tối đa 136. Luxury trở lên có thêm vé vạn năng.
export const MYCARD_STEP_FC = 10_000;
export const MYCARD_BASE_OVR = 130;
export const MYCARD_MAX_OVR = 136;
export const MYCARD_OVR_STEP = 2;
// Các mốc trên thanh tích luỹ: 10k → 130, 20k → 132, 30k → 134, 40k → 136.
export const MYCARD_MILESTONES = Array.from({ length: (MYCARD_MAX_OVR - MYCARD_BASE_OVR) / MYCARD_OVR_STEP + 1 }, (_, i) => ({ fc: (i + 1) * MYCARD_STEP_FC, ovr: MYCARD_BASE_OVR + i * MYCARD_OVR_STEP }));
export const MYCARD_GOAL_FC = MYCARD_MILESTONES[MYCARD_MILESTONES.length - 1].fc;

export type MycardUse = { ovr: number | null; at: number } | null;
// resetAt (202612160014): lúc admin bấm "Đã tạo thẻ" gần nhất — thanh tích luỹ tính nạp lại từ đó (null = chưa tạo thẻ nào).
export type MycardState = {
  fc: number; maxOvr: number | null; tier: string; universal: boolean;
  normalUsed: MycardUse; universalUsed: MycardUse; startsAt: number; endsAt: number | null; resetAt?: number | null;
};

// Giống fco_mycard_max_ovr phía máy chủ.
export const mycardMaxOvr = (fc: number) => fc < MYCARD_STEP_FC ? null : Math.min(MYCARD_MAX_OVR, MYCARD_BASE_OVR + MYCARD_OVR_STEP * (Math.floor(fc / MYCARD_STEP_FC) - 1));
// Mốc kế tiếp chưa đạt (null = đã tối đa).
export const mycardNext = (fc: number) => MYCARD_MILESTONES.find(m => fc < m.fc) ?? null;
// Phần thanh tô màu (0–1): các mốc cách đều nhau.
export const mycardProgress = (fc: number) => Math.max(0, Math.min(1, fc / MYCARD_GOAL_FC));
