import type { DupMode } from './engine';

const short = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 2 });
const UNITS: [number, string][] = [[1e15, 'triệu tỷ'], [1e12, 'nghìn tỷ'], [1e9, 'tỷ'], [1e6, 'triệu'], [1e3, 'nghìn']];
/** 1.234.000.000 → "1,23 tỷ". */
export const bpText = (n: number) => { const u = UNITS.find(([v]) => Math.abs(n) >= v); return u ? `${short.format(n / u[0])} ${u[1]}` : short.format(n); };
export const count = (n: number) => n.toLocaleString('vi-VN');
export const when = (ms: number) => new Date(ms).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', hour12: false });
export const MODE_NAMES: Record<DupMode, string> = {
  INDEPENDENT_RANDOM: 'Rút độc lập', SOFT_ANTI_DUPLICATE: 'Giảm trùng mềm', BATCH_UNIQUE: 'Không trùng trong loạt', GUARANTEED_UNIQUE: 'Cam kết không trùng',
};
export const MODE_HINTS: Record<DupMode, string> = {
  INDEPENDENT_RANDOM: 'Mỗi lượt mở không phụ thuộc các lượt trước, nên có thể ra lại cùng một thẻ.',
  SOFT_ANTI_DUPLICATE: 'Thẻ vừa mở khó ra lại hơn trong những lượt kế tiếp, nhưng vẫn có thể ra.',
  BATCH_UNIQUE: 'Trong cùng một loạt không ra lại đúng thẻ và cấp đã có, trừ khi nhóm đã ra hết thẻ.',
  GUARANTEED_UNIQUE: 'Không ra lại đúng thẻ và cấp đã nhận cho tới khi nhận đủ mọi thẻ của gói, sau đó bắt đầu vòng mới.',
};
