// Nhảy bậc khi đập thẻ (người dùng 2026-12-23: "tỉ lệ nhảy bậc cố định 5%, cấp +5 là cấp tối đa áp dụng để nhảy lên tối đa +7,
// không hiện công khai tỉ lệ cho người chơi"). Lượt đập THÀNH CÔNG ở +1…+5 có 5% lên 2 cấp; từ +6 không nhảy bậc.
// Điều kiện cần (người dùng 2026-12-23: "trong 5 phôi phải có 1 phôi là chính cầu thủ đó ở bất kì mức thẻ nào"): trong phôi có ít nhất
// 1 thẻ cùng mã cầu thủ với thẻ chính (bản sao: cùng cầu thủ, cùng mùa), cấp nào cũng được; tỉ lệ 5% là điều kiện đủ.
// Máy chủ: public.fco_upgrade_leap (202612230008_fco_upgrade_leap.sql, điều kiện phôi ở 202612230009_fco_upgrade_leap_clone.sql) — đổi số ở đây thì đổi cả ở đó. KHÔNG hiển thị các số này trong giao diện.
export const LEAP_RATE = 5;        // % trên các lượt đập đã thành công
export const LEAP_MAX_FROM = 5;    // cấp cao nhất còn nhảy bậc được (+5 → +7)

/** Số cấp cộng cho một lượt đập đã thành công ở cấp `level`; hasClone = trong phôi có thẻ cùng mã cầu thủ; roll = số ngẫu nhiên 0…1. */
export function leapGain(level: number, roll: number, hasClone: boolean) {
  return hasClone && level >= 1 && level <= LEAP_MAX_FROM && roll * 100 < LEAP_RATE ? 2 : 1;
}
