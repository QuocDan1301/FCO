// Giá chuẩn theo Giacauthu.xlsx: chỉ phụ thuộc nhóm (phanloai.xlsx) và OVR của thẻ.
// OVR 99 có giá gốc của nhóm, mỗi OVR tăng thêm thì giá nhân 1,5.
export type PriceGroup = 1 | 2 | 3;
export const PRICE_BASE_OVR = 99;
export const PRICE_OVR_STEP = 1.5;
// Giacauthu.xlsx bản 2026-12-22 (giá hạ ~33 lần): gốc OVR 99 là 63 / 125 / 187 BP. Ô C4 (nhóm 3, OVR 100) file ghi ×1,3,
// người dùng chốt lại ×1,5 như mọi ô khác (giống lần 2026-11-15).
// 2026-12-24 người dùng: "thay đổi giảm 32 lần lên giảm 100 lần … giảm mọi thứ trừ bp trong sự kiện" → 2.000 / 4.000 / 6.000 ban đầu ÷ 100 = 20 / 40 / 60
// (máy chủ: 202612240015_fco_bp_div100.sql).
export const GROUP_BASE_PRICE: Record<PriceGroup, number> = { 1: 20, 2: 40, 3: 60 };
// Bước 124→125 (cột AB) có hệ số riêng: nhóm 1 ×1,22, nhóm 2–3 ×1,29; từ OVR 126 trở đi nhóm 1 ×1,42, nhóm 2–3 ×1,5.
export const HIGH_OVR_FROM = 125;
export const HIGH_OVR_FIRST_STEP: Record<PriceGroup, number> = { 1: 1.22, 2: 1.29, 3: 1.29 };
export const HIGH_OVR_STEP: Record<PriceGroup, number> = { 1: 1.42, 2: 1.5, 3: 1.5 };

// Thẻ dưới OVR 99 (người dùng 2026-12-22: "đồng giá với 99"): tính như OVR 99 của nhóm, dao động như thẻ thường.
// Không còn giá đồng riêng: FLAT_PRICE = 0 trùng mốc "không dao động" sẵn có (base 0) ở market.ts và máy chủ (catalog flatPrice).
export const FLAT_PRICE = 0;

// Mùa LIVE có công thức riêng, không theo nhóm và OVR: +1 là 320 BP (1.000 trước 2026-12-24, hạ cùng tỉ lệ 32 → 100), mỗi cấp nhân 2; giá cố định, không dao động theo kỳ.
export const LIVE_BASE_PRICE = 320;
export const LIVE_LEVEL_STEP = 2;
export const livePrice = (level: number) => LIVE_BASE_PRICE * LIVE_LEVEL_STEP ** (level - 1);

export function groupPrice(group: PriceGroup, ovr: number) {
  if (!Number.isInteger(ovr) || ovr < 1) throw new Error(`OVR ${ovr} nằm ngoài bảng giá.`);
  const at = Math.max(ovr, PRICE_BASE_OVR);
  const low = Math.min(at, HIGH_OVR_FROM - 1) - PRICE_BASE_OVR, high = Math.max(0, at - HIGH_OVR_FROM);
  const first = at >= HIGH_OVR_FROM ? HIGH_OVR_FIRST_STEP[group] : 1;
  return Math.round(GROUP_BASE_PRICE[group] * PRICE_OVR_STEP ** low * first * HIGH_OVR_STEP[group] ** high);
}

// Hệ số giá riêng theo mùa (người dùng chốt 2026-11-09): INFINITE PRIME và PRIME ×1,5, ICON TM (ITM) ×2.
// ETERNAL LEGENDS (el) ×1,5 từ 2026-12-01 (người dùng: "Tăng giá cầu thủ mùa EL lên gấp 1.5 lần").
// MYTHICAL LEGEND (ml, G. Bale 4684) ×10 từ 2026-12-04 (người dùng: "Tăng giá thẻ G.Bale này lên gấp 10 lần và hệ thống không bán").
// MYTHIC (my, 2026-12-06) ×1,5 như EL (mùa đặt trên EL +1 OVR; mình tự chọn, người dùng chưa nói giá).
export const SEASON_PRICE_FACTOR: Readonly<Record<string, number>> = { prime: 1.5, prm: 1.5, eternal: 2, el: 1.5, ml: 10, my: 1.5, db: 1.5, pxr: 1.5, bluelock: 1.5 };

// Giá chuẩn của một thẻ (chưa tính hệ số cấp): LIVE theo công thức riêng, các mùa khác theo nhóm + OVR rồi nhân hệ số mùa.
export function seasonPrice(tier: string, group: PriceGroup, ovr: number, level: number) {
  if (tier === 'live') return livePrice(level);
  const price = groupPrice(group, ovr), factor = SEASON_PRICE_FACTOR[tier];
  return factor ? Math.round(price * factor) : price;
}

// Hệ số giá theo cấp, áp cho MỌI thẻ (kể cả LIVE, thẻ đồng giá): người dùng 2026-12-08 "Nâng giá tất cả các cầu thủ +8 lên 1.5 lần,
// +9 trở lên ko đổi, kiểm tra nếu +8 cao tiền hơn +9 thì nâng +9 lên 1 tí để luôn mức thẻ thấp ko cao tiền hơn mức thẻ cao".
export const LEVEL_PRICE_FACTOR: Readonly<Record<number, number>> = { 8: 1.5 };
// Từ cấp được nhân trở lên, mỗi cấp phải đắt hơn cấp ngay dưới ít nhất 3% (đủ chừa dao động 1% hai phía + làm tròn 3 chữ số);
// thiếu thì nâng cấp đó lên đúng mức này. Bảng hiện tại (+9 ≥ 1,33 × +8 mới) chưa thẻ nào phải nâng.
export const LEVEL_PRICE_GAP = 0.03;
// Cấp +14 … +16 (người dùng 2026-12-22: thêm 3 cấp, mỗi cấp +2 OVR, "giá mỗi cấp ×1,5"): KHÔNG tính theo OVR (+6 OVR ≈ ×10–13 giá, 195 thẻ vượt
// Number.MAX_SAFE_INTEGER) mà lấy giá cấp ngay dưới × 1,5, chặn ở PRICE_CAP. Trần 2,56 triệu tỷ (8 triệu tỷ × 32 / 100): số an toàn JS là 9,007e15.
export const OVR_PRICED_LEVELS = 13;
export const EXTRA_LEVEL_STEP = 1.5;
export const PRICE_CAP = 2_560_000_000_000_000;

// Giá chuẩn +1 … +maxLevel của một thẻ: giá theo mùa × hệ số cấp, rồi giữ cấp cao luôn đắt hơn cấp thấp.
export function seasonPriceTable(tier: string, group: PriceGroup, ovrAt: (level: number) => number, maxLevel: number) {
  const out = Array.from({ length: Math.min(maxLevel, OVR_PRICED_LEVELS) }, (_, i) => {
    const level = i + 1, price = seasonPrice(tier, group, ovrAt(level), level), factor = LEVEL_PRICE_FACTOR[level];
    return factor ? Math.round(price * factor) : price;
  });
  const from = Math.min(...Object.keys(LEVEL_PRICE_FACTOR).map(Number));
  for (let i = from; i < out.length; i++) {
    const floor = Math.ceil(out[i - 1] * (1 + LEVEL_PRICE_GAP));
    if (out[i] < floor) out[i] = floor;
  }
  while (out.length < maxLevel) out.push(Math.min(PRICE_CAP, Math.round(out[out.length - 1] * EXTRA_LEVEL_STEP)));
  return out;
}
