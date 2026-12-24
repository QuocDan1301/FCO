import { TCDC_ROUND } from './tcdc-prizes';
import type { TcdcState } from './wallet-state';

/** Mốc đã nhận ở vòng hiện tại (hiện huy hiệu "Đã nhận"). Mốc 1 điểm chỉ nhận 1 lần nên giữ mãi; mốc khác mỗi vòng 1.300 điểm nhận lại, sang vòng mới thì
 *  huy hiệu mất cho tới khi nhận tiếp: số lần đã nhận phải đủ cho cả vòng đang chơi (người dùng 2026-12-24). */
export const tcdcMsDone = (st: Pick<TcdcState, 'points' | 'ms'>, points: number) => (st.ms[points] ?? 0) >= (points === 1 ? 1 : Math.floor(st.points / TCDC_ROUND) + 1);
