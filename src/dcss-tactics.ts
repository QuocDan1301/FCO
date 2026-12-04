// Danh sách chiến thuật của sự kiện Đường chuyền siêu sao (người dùng 2026-12-04: ảnh bảng "DANH SÁCH CHIẾN THUẬT" + 18 ảnh thẻ).
// 3 mức × 6 loại thẻ; ảnh thẻ (đã in sẵn tên + mô tả) ở public/assets/dcss/tac/<mức>-<loại>.webp, 210 × 336, nền trong suốt.
// name / text CHÉP TỪ CHỮ IN TRÊN ẢNH THẺ — dùng làm chữ thay thế cho ảnh (trình đọc màn hình) và để tra cứu; đổi nội dung thẻ thì phải đổi cả ảnh.
// Luật rút / hiệu lực thẻ chạy trên máy chủ từ 202612040004_fco_dcss_tactics.sql (hằng số ở DCSS_TACTIC_RULES, src/dcss-play.ts); gói Thẻ nhiệm vụ = dcssq-* (scripts/dcss-mission-packs.mts).
// Thẻ Cơ hội / Khí vận mới cộng số thẻ — cách dùng chưa có.
export type DcssTacticKind = 'item' | 'turns' | 'coupon' | 'x2' | 'gift' | 'mission';
export type DcssTacticCard = { kind: DcssTacticKind; name: string; text: string };
export type DcssTacticTier = { id: 'legend' | 'world' | 'pro'; name: string; cards: readonly DcssTacticCard[] };

const COUPON = (pct: number): DcssTacticCard => ({ kind: 'coupon', name: `Thẻ giảm giá ${pct}%`, text: `Giảm ${pct}% cho 1 lần mua lượt chơi (1, 10, 50 hoặc 100 lần). Không dùng cùng thẻ Khí vận, thẻ Cơ hội.` });
const TURNS = (n: number): DcssTacticCard => ({ kind: 'turns', name: 'Thẻ tặng lượt', text: `Nhận ngay ${n} lượt chơi đặc biệt.` });
const X2 = (n: number): DcssTacticCard => ({ kind: 'x2', name: 'Thẻ x2 quà', text: `Nhân đôi quà và điểm tích lũy trong ${n} lượt chơi kế tiếp.` });
const GIFT = (colors: string): DcssTacticCard => ({ kind: 'gift', name: 'Thẻ quà tặng', text: `Nhận ngay 2 quà ngẫu nhiên từ bảng quà màu ${colors}.` });
const MISSION = (n: number, prize: string): DcssTacticCard => ({ kind: 'mission', name: 'Thẻ nhiệm vụ', text: `Chơi thêm ${n} lượt để nhận ${prize}. Vui lòng hoàn thành nhiệm vụ trước khi sự kiện kết thúc để nhận quà.` });

export const DCSS_TACTIC_TIERS: readonly DcssTacticTier[] = [
  { id: 'legend', name: 'Mức Huyền Thoại', cards: [
    { kind: 'item', name: 'Khí vận + Cơ hội', text: 'Nhận 1 thẻ Khí vận và 1 thẻ Cơ hội.' },
    TURNS(15), COUPON(35), X2(15), GIFT('vàng và tím'), MISSION(30, 'Gói E. Hazard các mùa & Gói S. Gerrard các mùa'),
  ] },
  { id: 'world', name: 'Mức Thế Giới', cards: [
    { kind: 'item', name: 'Thẻ Khí vận', text: 'Nhận 1 thẻ Khí vận.' },
    TURNS(8), COUPON(25), X2(7), GIFT('cam và hồng'), MISSION(25, 'Gói CU, UT 109+ (+10)'),
  ] },
  { id: 'pro', name: 'Mức Chuyên Nghiệp', cards: [
    { kind: 'item', name: 'Thẻ Cơ hội', text: 'Nhận 1 thẻ Cơ hội.' },
    TURNS(3), COUPON(15), X2(3), GIFT('xanh lá'), MISSION(15, 'Gói CU, UT All (+10)'),
  ] },
];
export const dcssTacticImage = (tier: DcssTacticTier['id'], kind: DcssTacticKind) => `/assets/dcss/tac/${tier}-${kind}.webp`;
