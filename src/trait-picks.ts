import { asset } from './asset';

// ===== Chỉ số ẩn tự chọn (người dùng 2026-12-21) =====
// Dòng "Chỉ số ẩn mới" trong Thông tin cầu thủ có 3 ô: xám đậm (chỉ số ẩn thường), bạc, vàng.
// - Cầu thủ ở TTCN (chưa sở hữu): luôn khóa cả 3 ô.
// - Thẻ của mình: từ +5 mở ô xám (chọn 1 chỉ số ẩn thường), từ +8 mở ô bạc (chọn 1 chỉ số ẩn bạc),
//   từ +11 mở ô vàng (CSA vàng thêm ô "11", src/gold-traits.ts — mùa có ô +5 / +7 / +10 vàng riêng vẫn mở sớm hơn như trước).
// Lưu trên thẻ: card.pick = { n?: mã chỉ số ẩn thường, s?: mã chỉ số ẩn bạc }; đổi miễn phí, thẻ tụt dưới mốc thì mất ô đó.
// Máy chủ giữ cùng luật: supabase/migrations/202612210001_fco_trait_picks.sql (fco_pick_card, fco_inv_pick). Đổi danh sách ở đây thì sửa cả migration mới.
// Chỉ để hiển thị (chưa có hiệu ứng trong GLXH). File này không import game.ts / player-extra.ts để game.ts dùng được dropClosedPicks.
export type PickSlot = 'n' | 's';
export type TraitPicks = Partial<Record<PickSlot, number>>;
export const PICK_SLOTS: PickSlot[] = ['n', 's'];
export const PICK_LEVEL: Record<PickSlot, number> = { n: 5, s: 8 };
export const GOLD_PICK_LEVEL = 11;

// Chỉ số ẩn thường chọn được: mọi mã trong player-extra.json trừ 3 chỉ số xấu (3 Ăn vạ, 4 Dễ chấn thương, 11 Tranh cãi).
// Chỉ số của thủ môn (TM…, Thủ môn quét) chỉ GK chọn; cầu thủ khác chỉ chọn chỉ số còn lại.
export const NORMAL_PICKS = [1, 2, 5, 6, 7, 8, 9, 10, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 25, 27, 28, 29, 40, 41, 42, 43, 45, 46, 47, 48, 49] as const;
export const NORMAL_GK = [19, 20, 21, 23, 43, 48, 49] as const;

// Chỉ số ẩn bạc: 20 biểu tượng bạc của game (public/assets/training-traits/s-NNN.png, mã = NNN).
// TÊN TẠM đặt theo hình biểu tượng (2026-12-21) — chờ người dùng gửi tên chính thức.
export const SILVER_TRAITS: Record<number, [string, string]> = {
  2: ['Phát bóng xa', 'Thủ môn phát bóng và ném bóng đi rất xa'],
  3: ['Tháp không chiến', 'Chiếm ưu thế trong các pha tranh chấp bóng bổng'],
  5: ['Khóa khung thành', 'Thủ môn chọn vị trí chuẩn, khép kín góc sút'],
  6: ['Sút cứa lòng', 'Cú cứa lòng đưa bóng vào góc xa khung thành'],
  7: ['Phản xạ thần tốc', 'Thủ môn phản xạ cực nhanh với cú sút cận thành'],
  13: ['Rình bóng cắt', 'Đọc đường chuyền và lao ra cắt bóng'],
  20: ['Tạt bóng xoáy', 'Đường tạt cong, xoáy vào vùng nguy hiểm'],
  21: ['Lốp bóng', 'Lốp bóng qua đầu thủ môn chính xác'],
  28: ['Pressing tầm cao', 'Gây áp lực liên tục ngay khi đối thủ có bóng'],
  29: ['Chạy chỗ thông minh', 'Di chuyển không bóng vào khoảng trống'],
  30: ['Sút sấm sét', 'Cú sút căng, uy lực'],
  33: ['Bứt tốc', 'Tăng tốc cực nhanh trong vài bước đầu'],
  38: ['Phối hợp nhỏ', 'Chuyền ngắn một chạm nhịp nhàng với đồng đội'],
  41: ['Bình tĩnh', 'Giữ bình tĩnh trong các tình huống áp lực'],
  42: ['Bật cao', 'Bật nhảy cao trong tranh chấp trên không'],
  44: ['Bền bỉ', 'Giữ thể lực tốt đến cuối trận'],
  46: ['Kèm người', 'Bám sát đối thủ được giao kèm'],
  49: ['Cắt bóng', 'Thoát pressing bằng cú chạm đổi hướng sắc gọn'],
  50: ['Che chắn bóng', 'Dùng thân người che bóng trước đối thủ'],
  51: ['Tì đè', 'Tì đè mạnh mẽ trong tranh chấp tay đôi'],
};
export const SILVER_PICKS = Object.keys(SILVER_TRAITS).map(Number);
export const SILVER_GK = [2, 5, 7] as const;
export const silverTraitName = (id: number) => SILVER_TRAITS[id]?.[0] ?? '';
export const silverTraitDesc = (id: number) => SILVER_TRAITS[id]?.[1] ?? '';
export const silverTraitIcon = (id: number) => asset(`/assets/training-traits/s-${String(id).padStart(3, '0')}.png`);

const gkOnly = (slot: PickSlot, id: number) => ((slot === 'n' ? NORMAL_GK : SILVER_GK) as readonly number[]).includes(id);
const pool = (slot: PickSlot) => (slot === 'n' ? NORMAL_PICKS : SILVER_PICKS) as readonly number[];
export const pickOpen = (level: number, slot: PickSlot) => level >= PICK_LEVEL[slot];
/** Danh sách chọn của ô theo vị trí (GK chỉ chỉ số thủ môn, cầu thủ khác không có chỉ số thủ môn). */
export const pickChoices = (slot: PickSlot, pos: string) => pool(slot).filter(id => gkOnly(slot, id) === (pos === 'GK'));
/** Ô còn hợp lệ không (đủ cấp, đúng danh sách, đúng nhóm GK) — cùng luật với fco_pick_card trên máy chủ. */
export const pickValid = (slot: PickSlot, id: number, level: number, pos: string) => pickOpen(level, slot) && pickChoices(slot, pos).includes(id);
/** Bỏ ô không còn đủ cấp (thẻ tụt dưới mốc); không còn ô nào thì bỏ hẳn trường pick. */
export function dropClosedPicks<T extends { level: number; pick?: TraitPicks | null }>(card: T): T {
  if (!card.pick) return card;
  const kept = Object.fromEntries(PICK_SLOTS.filter(s => card.pick![s] != null && pickOpen(card.level, s)).map(s => [s, card.pick![s]!]));
  if (Object.keys(kept).length === Object.keys(card.pick).length) return card;
  const { pick: _drop, ...rest } = card;
  return (Object.keys(kept).length ? { ...rest, pick: kept } : rest) as T;
}
