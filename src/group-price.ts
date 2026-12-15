// Giá chuẩn theo Giacauthu.xlsx: chỉ phụ thuộc nhóm (phanloai.xlsx) và OVR của thẻ.
// OVR 99 có giá gốc của nhóm, mỗi OVR tăng thêm thì giá nhân 1,5.
export type PriceGroup = 1 | 2 | 3;
export const PRICE_BASE_OVR = 99;
export const PRICE_OVR_STEP = 1.5;
export const GROUP_BASE_PRICE: Record<PriceGroup, number> = { 1: 2000, 2: 4000, 3: 6000 };
// Giacauthu.xlsx sửa 2026-11-15: từ OVR 125 trở lên (bước 124→125 trở đi) mỗi OVR nhân hệ số riêng của nhóm thay cho ×1,5.
// Nhóm 2 / 3 trong file chỉ sửa ô đầu (AB3, AB4); người dùng chốt ×1,49 cho mọi bước từ 125 như Nhóm 1.
export const HIGH_OVR_FROM = 125;
export const HIGH_OVR_STEP: Record<PriceGroup, number> = { 1: 1.42, 2: 1.49, 3: 1.49 };

// Thẻ dưới OVR 99 đồng giá, không phân nhóm và không dao động theo kỳ (market.ts).
export const FLAT_PRICE = 1000;

// Mùa LIVE có công thức riêng, không theo nhóm và OVR: +1 là 1.000 BP, mỗi cấp nhân 2; giá cố định, không dao động theo kỳ.
export const LIVE_BASE_PRICE = 1000;
export const LIVE_LEVEL_STEP = 2;
export const livePrice = (level: number) => LIVE_BASE_PRICE * LIVE_LEVEL_STEP ** (level - 1);

export function groupPrice(group: PriceGroup, ovr: number) {
  if (!Number.isInteger(ovr) || ovr < 1) throw new Error(`OVR ${ovr} nằm ngoài bảng giá.`);
  if (ovr < PRICE_BASE_OVR) return FLAT_PRICE;
  const low = Math.min(ovr, HIGH_OVR_FROM - 1) - PRICE_BASE_OVR, high = Math.max(0, ovr - (HIGH_OVR_FROM - 1));
  return Math.round(GROUP_BASE_PRICE[group] * PRICE_OVR_STEP ** low * HIGH_OVR_STEP[group] ** high);
}

// Hệ số giá riêng theo mùa (người dùng chốt 2026-11-09): INFINITE PRIME và PRIME ×1,5, ICON TM (ITM) ×2.
// ETERNAL LEGENDS (el) ×1,5 từ 2026-12-01 (người dùng: "Tăng giá cầu thủ mùa EL lên gấp 1.5 lần").
// MYTHICAL LEGEND (ml, G. Bale 4684) ×10 từ 2026-12-04 (người dùng: "Tăng giá thẻ G.Bale này lên gấp 10 lần và hệ thống không bán").
// MYTHIC (my, 2026-12-06) ×1,5 như EL (mùa đặt trên EL +1 OVR; mình tự chọn, người dùng chưa nói giá).
export const SEASON_PRICE_FACTOR: Readonly<Record<string, number>> = { prime: 1.5, prm: 1.5, eternal: 2, el: 1.5, ml: 10, my: 1.5, db: 1.5, pxr: 1.5 };

// Giá chuẩn của một thẻ (chưa tính hệ số cấp): LIVE theo công thức riêng, các mùa khác theo nhóm + OVR rồi nhân hệ số mùa.
export function seasonPrice(tier: string, group: PriceGroup, ovr: number, level: number) {
  if (tier === 'live') return livePrice(level);
  const price = groupPrice(group, ovr), factor = SEASON_PRICE_FACTOR[tier];
  return factor && price !== FLAT_PRICE ? Math.round(price * factor) : price;
}

// Hệ số giá theo cấp, áp cho MỌI thẻ (kể cả LIVE, thẻ đồng giá): người dùng 2026-12-08 "Nâng giá tất cả các cầu thủ +8 lên 1.5 lần,
// +9 trở lên ko đổi, kiểm tra nếu +8 cao tiền hơn +9 thì nâng +9 lên 1 tí để luôn mức thẻ thấp ko cao tiền hơn mức thẻ cao".
export const LEVEL_PRICE_FACTOR: Readonly<Record<number, number>> = { 8: 1.5 };
// Từ cấp được nhân trở lên, mỗi cấp phải đắt hơn cấp ngay dưới ít nhất 3% (đủ chừa dao động 1% hai phía + làm tròn 3 chữ số);
// thiếu thì nâng cấp đó lên đúng mức này. Bảng hiện tại (+9 ≥ 1,33 × +8 mới) chưa thẻ nào phải nâng.
export const LEVEL_PRICE_GAP = 0.03;

// Giá chuẩn +1 … +maxLevel của một thẻ: giá theo mùa × hệ số cấp, rồi giữ cấp cao luôn đắt hơn cấp thấp.
export function seasonPriceTable(tier: string, group: PriceGroup, ovrAt: (level: number) => number, maxLevel: number) {
  const out = Array.from({ length: maxLevel }, (_, i) => {
    const level = i + 1, price = seasonPrice(tier, group, ovrAt(level), level), factor = LEVEL_PRICE_FACTOR[level];
    return factor ? Math.round(price * factor) : price;
  });
  const from = Math.min(...Object.keys(LEVEL_PRICE_FACTOR).map(Number));
  for (let i = from; i < out.length; i++) {
    const floor = Math.ceil(out[i - 1] * (1 + LEVEL_PRICE_GAP));
    if (out[i] < floor) out[i] = floor;
  }
  return out;
}
