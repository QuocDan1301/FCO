// Thẻ riêng của sự kiện "Tạo thẻ cầu thủ của bạn" (vé tạo thẻ, src/mycard.ts): thẻ dựng theo ảnh người chơi gửi, admin tặng thẳng vào kho
// người chơi đó (Quản trị → Tạo thẻ riêng → Tặng thẻ). Luật (trang sự kiện): không giao dịch, không ra từ gói, không lên BXH / LIVE,
// BP = 0 ở mọi cấp, vẫn đá GLXH. Máy chủ giữ cùng danh sách ở bảng fco_custom_cards (migration 202612100023_fco_custom_card_nani.sql).
// 2026-12-10: 4836 Nani (mùa EL, RW, OVR 133) — scripts/add-custom-cards.py.
// 2026-12-10: 4837 Bao Bao (MY, CF) + 4838 Dieu Duong (MY, ST), OVR 136, Việt Nam; dữ liệu ở src/customPlayers.ts — migration 202612100029_fco_custom_cards_my.sql.
// 2026-12-10: 4839 Sữa (MY, CB, OVR 135) — migration 202612100030_fco_custom_card_sua.sql. 2026-12-11: giảm còn OVR 134 (chỉ dữ liệu game, admin Đồng bộ dữ liệu).
// 2026-12-10: 4840 Quỷ Vương Faker (NARUTO, ST, OVR 132) — migration 202612100031_fco_custom_card_faker.sql.
// 2026-12-10: 4841 Cristiano Ronaldo (IP, ST, OVR 136, thông tin theo thẻ EL 4085) — migration 202612100032_fco_custom_card_ronaldo_ip.sql.
export const CUSTOM_CARD_IDS: ReadonlySet<number> = new Set([4836, 4837, 4838, 4839, 4840, 4841]);
export const isCustomCard = (playerId: number) => CUSTOM_CARD_IDS.has(playerId);
