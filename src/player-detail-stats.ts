import type { Player } from './game';
import { allStats } from './player-stats';

// Bảng chỉ số đầy đủ của màn Thông tin cầu thủ (29 chỉ số cầu thủ + 5 chỉ số thủ môn, như FC Online).
// Từ 2026-12-23 cả 34 chỉ số là chỉ số thật của thẻ (player-stats.ts, nguồn fcoplayers.com) + phần tăng theo cấp thẻ; trước đó 8 chỉ số
// thiếu được suy ra từ các chỉ số liên quan. Thứ tự hiển thị giữ như cũ: thủ môn xem chỉ số thủ môn trước.
const OUTFIELD = ['Tốc độ', 'Tăng tốc', 'Dứt điểm', 'Lực sút', 'Sút xa', 'Chọn vị trí', 'Vô-lê', 'Penalty', 'Chuyền ngắn', 'Tầm nhìn', 'Tạt bóng', 'Chuyền dài', 'Đá phạt', 'Sút xoáy', 'Rê bóng', 'Giữ bóng', 'Khéo léo', 'Thăng bằng', 'Phản ứng', 'Bình tĩnh', 'Kèm người', 'Lấy bóng', 'Cắt bóng', 'Xoạc bóng', 'Sức mạnh', 'Thể lực', 'Quyết đoán', 'Đánh đầu', 'Nhảy'];
const KEEPER = ['Đổ người', 'Bắt bóng', 'Phát bóng', 'Phản xạ', 'Chọn vị trí TM'];
export function playerDetailStats(player: Pick<Player, 'id' | 'pos'>, overall: number): { name: string; value: number | null }[] {
  const all = new Map(allStats(player, overall).map(s => [s.name, s.value]));
  return (player.pos === 'GK' ? [...KEEPER, ...OUTFIELD] : [...OUTFIELD, ...KEEPER]).map(name => ({ name, value: all.get(name) ?? null }));
}

// Position tabs select the components relevant to that role. They do not
// recalculate a player's attributes using the positional OVR.
const POSITION_STATS: Record<string, readonly string[]> = {
  CF: ['Tăng tốc', 'Tốc độ', 'Rê bóng', 'Giữ bóng', 'Chuyền ngắn', 'Dứt điểm', 'Lực sút', 'Đánh đầu', 'Sút xa', 'Chọn vị trí', 'Tầm nhìn', 'Phản ứng'],
  ST: ['Tăng tốc', 'Tốc độ', 'Dứt điểm', 'Lực sút', 'Chọn vị trí', 'Đánh đầu', 'Phản ứng', 'Vô-lê', 'Giữ bóng', 'Rê bóng', 'Sức mạnh', 'Sút xa'],
  LW: ['Tăng tốc', 'Tốc độ', 'Rê bóng', 'Giữ bóng', 'Tạt bóng', 'Chuyền ngắn', 'Dứt điểm', 'Chọn vị trí', 'Khéo léo', 'Tầm nhìn', 'Phản ứng', 'Thể lực'],
  LM: ['Tăng tốc', 'Tốc độ', 'Rê bóng', 'Giữ bóng', 'Tạt bóng', 'Chuyền ngắn', 'Chuyền dài', 'Tầm nhìn', 'Thể lực', 'Chọn vị trí', 'Phản ứng', 'Sút xa'],
  CAM: ['Chuyền ngắn', 'Tầm nhìn', 'Giữ bóng', 'Rê bóng', 'Chọn vị trí', 'Dứt điểm', 'Sút xa', 'Phản ứng', 'Tăng tốc', 'Chuyền dài', 'Khéo léo', 'Lực sút'],
  CM: ['Chuyền ngắn', 'Chuyền dài', 'Tầm nhìn', 'Giữ bóng', 'Rê bóng', 'Phản ứng', 'Thể lực', 'Cắt bóng', 'Lấy bóng', 'Sút xa', 'Chọn vị trí', 'Sức mạnh'],
  CDM: ['Cắt bóng', 'Lấy bóng', 'Kèm người', 'Chuyền ngắn', 'Chuyền dài', 'Phản ứng', 'Sức mạnh', 'Thể lực', 'Quyết đoán', 'Đánh đầu', 'Giữ bóng', 'Xoạc bóng'],
  CB: ['Kèm người', 'Lấy bóng', 'Cắt bóng', 'Đánh đầu', 'Sức mạnh', 'Phản ứng', 'Quyết đoán', 'Xoạc bóng', 'Nhảy', 'Tốc độ', 'Tăng tốc', 'Chuyền ngắn'],
  SW: ['Cắt bóng', 'Kèm người', 'Lấy bóng', 'Phản ứng', 'Chuyền ngắn', 'Chuyền dài', 'Giữ bóng', 'Sức mạnh', 'Đánh đầu', 'Tốc độ', 'Xoạc bóng', 'Quyết đoán'],
  LB: ['Tốc độ', 'Tăng tốc', 'Lấy bóng', 'Kèm người', 'Cắt bóng', 'Xoạc bóng', 'Thể lực', 'Tạt bóng', 'Chuyền ngắn', 'Phản ứng', 'Rê bóng', 'Sức mạnh'],
  LWB: ['Tốc độ', 'Tăng tốc', 'Thể lực', 'Tạt bóng', 'Rê bóng', 'Chuyền ngắn', 'Giữ bóng', 'Lấy bóng', 'Cắt bóng', 'Kèm người', 'Phản ứng', 'Xoạc bóng'],
  GK: ['Đổ người', 'Bắt bóng', 'Phát bóng', 'Phản xạ', 'Chọn vị trí TM', 'Phản ứng', 'Nhảy', 'Sức mạnh', 'Tăng tốc', 'Tốc độ', 'Chuyền ngắn', 'Chuyền dài'],
};
const POSITION_ALIAS: Record<string, string> = { LS: 'ST', RS: 'ST', LF: 'CF', RF: 'CF', RW: 'LW', RM: 'LM', LCM: 'CM', RCM: 'CM', LDM: 'CDM', RDM: 'CDM', LCB: 'CB', RCB: 'CB', RB: 'LB', RWB: 'LWB' };
export function positionDetailStats(player: Pick<Player, 'id' | 'pos'>, overall: number, position: string) {
  const names = POSITION_STATS[POSITION_ALIAS[position] ?? position];
  if (!names) return [];
  const all = new Map(playerDetailStats(player, overall).map(s => [s.name, s.value]));
  return names.map(name => ({ name, value: all.get(name) ?? null }));
}
