// Vòng Quay Đặc Biệt (sự kiện Đường chuyền siêu sao) — SINH BỞI scripts/dcss-wheel-packs.mts, đừng sửa tay.
// 10 ô theo bảng quà người dùng gửi 2026-12-04 (thứ tự ô trên vòng quay theo chiều kim đồng hồ từ kim chỉ). weight = phần vạn — TÔI ĐẶT (bảng không ghi tỷ lệ).
// Máy chủ: bảng public.fco_dcss_wheel (202612040006_fco_dcss_wheel.sql) ghi cùng số — tests/dcss.test.ts so khớp.
export type DcssWheelReward = { pack: string } | { fc: number };
export const DCSS_WHEEL: readonly { reward: DcssWheelReward; weight: number }[] = [
  { reward: { pack: 'dcssw-lwbb-114-8' }, weight: 139 },
  { reward: { pack: 'dcssw-cc-all-11' }, weight: 3394 },
  { reward: { pack: 'dcssw-gce-111-9' }, weight: 196 },
  { reward: { pack: 'dcssw-usp-122-5' }, weight: 165 },
  { reward: { pack: 'dcssw-uu-117-6' }, weight: 285 },
  { reward: { fc: 20 }, weight: 845 },
  { reward: { pack: 'dcssw-bbgc-110-8' }, weight: 474 },
  { reward: { pack: 'dcssw-wbbhg-109-78' }, weight: 2520 },
  { reward: { pack: 'dcssw-bbgc-107-8' }, weight: 1623 },
  { reward: { pack: 'dcssw-uu-118-5' }, weight: 359 },
];
// Luật nhận lượt quay (bảng "Quy đổi lượt quay" người dùng gửi): mỗi 5 lượt chơi trả FC mở 1 mốc (5 … 50), mốc 50 tặng thêm 1 lượt → tối đa 11 lượt cả sự kiện.
export const DCSS_WHEEL_RULES = { step: 5, goals: [5, 10, 15, 20, 25, 30, 35, 40, 45, 50], bonusAt: 50, counts: [1, 5, 11] } as const;
export const dcssWheelTickets = (goal: number) => goal === DCSS_WHEEL_RULES.bonusAt ? 2 : 1;
