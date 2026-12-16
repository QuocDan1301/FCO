// Thẻ riêng của sự kiện "Tạo thẻ cầu thủ của bạn" (vé tạo thẻ, src/mycard.ts): thẻ dựng theo ảnh người chơi gửi, admin tặng thẳng vào kho
// người chơi đó (Quản trị → Tạo thẻ riêng → Tặng thẻ). Luật (trang sự kiện): không giao dịch, không ra từ gói, không lên BXH / LIVE,
// BP = 0 ở mọi cấp, vẫn đá GLXH. Máy chủ giữ cùng danh sách ở bảng fco_custom_cards (migration 202612100023_fco_custom_card_nani.sql).
// 2026-12-10: 4836 Nani (mùa EL, RW, OVR 133) — scripts/add-custom-cards.py.
// 2026-12-10: 4837 Bao Bao (MY, CF) + 4838 Dieu Duong (MY, ST), OVR 136, Việt Nam; dữ liệu ở src/customPlayers.ts — migration 202612100029_fco_custom_cards_my.sql.
// 2026-12-10: 4839 Sữa (MY, CB, OVR 135) — migration 202612100030_fco_custom_card_sua.sql. 2026-12-11: giảm còn OVR 134 (chỉ dữ liệu game, admin Đồng bộ dữ liệu).
// 2026-12-10: 4840 Quỷ Vương Faker (NARUTO, ST, OVR 132) — migration 202612100031_fco_custom_card_faker.sql.
// 2026-12-10: 4841 Cristiano Ronaldo (IP, ST, OVR 136, thông tin theo thẻ EL 4085) — migration 202612100032_fco_custom_card_ronaldo_ip.sql.
// 2026-12-13: 4842 P. Evra (mùa EL, LB, OVR 133, CSA vàng Chuyên gia đeo bám) — migration 202612130003_fco_custom_card_evra.sql.
// 2026-12-13: 4843 Cristiano Ronaldo IP (LW — ban đầu LB, sửa ST cùng ngày, LW 2026-12-14; OVR 136, CSA vàng Bậc thầy chạy chỗ) — migration 202612130004_fco_custom_card_ronaldo_ip_lb.sql.
// 2026-12-13: 4844 Tí (mùa MY, RB, OVR 136, CSA vàng Chuyên gia đeo bám) — migration 202612130005_fco_custom_card_ti.sql.
// 2026-12-13: 4845 Văn Nghĩa (mùa MY, ST, OVR 136, CSA vàng Sát thủ băng cắt) — migration 202612130007_fco_custom_card_van_nghia.sql.
// 2026-12-13: 4846 M. Özil (mùa MY, CAM, OVR 136, CSA vàng Ảo thuật gia) — migration 202612130008_fco_custom_card_ozil.sql.
// 2026-12-13: 4847 Mai Chí Nguyên (mùa MY, CM, OVR 136, CSA vàng Dứt điểm 1 chạm) — migration 202612130009_fco_custom_card_mai_chi_nguyen.sql.
// 2026-12-13: 4848 Bao Bao (mùa MY, RW, OVR 136, CSA vàng Siêu Bứt Tốc; thẻ thứ hai cùng tên 4837) — migration 202612130010_fco_custom_card_bao_bao_rw.sql.
// 2026-12-14: 4849 Dâu (mùa MY, RW, OVR 136, CSA vàng Bậc thầy chạy chỗ; mèo) — migration 202612140002_fco_custom_card_dau.sql.
// 2026-12-14: 4850 MinhLve (mùa DB, GK, OVR 136, CSA vàng GK Bắt bài Sút xa; thẻ riêng đầu tiên mùa DB) — migration 202612140004_fco_custom_card_minhlve.sql.
// 2026-12-14: 4851 I. Provedel (mùa IP, GK, OVR 136, CSA vàng GK Bắt bài Sút xa; thẻ nền Buffon IP 327) — migration 202612140005_fco_custom_card_provedel.sql.
// 2026-12-14: 4852 Bao Bao (mùa MY, LW, OVR 136, CSA vàng Siêu Bứt Tốc như 4848; thẻ thứ ba cùng tên sau 4837 CF, 4848 RW) — migration 202612140006_fco_custom_card_bao_bao_lw.sql.
// 2026-12-15: 4853 Cristiano Ronalquang (mùa MY, ST, OVR 136, CSA vàng Sát thủ băng cắt; ảnh quay lưng áo QUANG 27) — migration 202612150001_fco_custom_card_ronalquang.sql.
// 2026-12-15: 4854 Camera (mùa EL, ST, OVR 136, CSA vàng Dứt điểm 1 chạm; ảnh camera an ninh, nền thẻ Eusébio EL 4089 + cờ VN dán đè) — migration 202612150003_fco_custom_card_camera.sql.
// 2026-12-16: Camera đổi sang CM (chữ CM chép từ L. Matthäus EL 4090, ảnh thẻ + lớp el-over -v2) + team color Barcelona (player-club-history.json); CSA vàng giữ Dứt điểm 1 chạm.
// 2026-12-15: 4886 Văn Trọng (mùa MY, ST, OVR 136, CSA vàng Sát thủ băng cắt; ảnh áo VUONG FOOTBALL số 7) — migration 202612150006_fco_custom_card_van_trong.sql.
// 2026-12-15: 4887 Dwang (mùa MY, ST, OVR 136, CSA vàng Ảo thuật gia; selfie che mặt bằng điện thoại) — migration 202612150007_fco_custom_card_dwang.sql.
// 2026-12-15: 4888 Wduck (mùa MY, CDM, OVR 136, CSA vàng Dứt điểm 1 chạm; ảnh cúi đầu tóc che mặt) — migration 202612150008_fco_custom_card_wduck.sql.
// 2026-12-15: 4889 Nani LW (mùa EL, LW, OVR 132, CSA vàng Siêu Bứt Tốc; thẻ thứ hai cùng tên 4836, poster áo MU) — migration 202612150009_fco_custom_card_nani_lw.sql.
// 2026-12-15: 4890 Gullit (mùa MY, ST, OVR 136, CSA vàng Dứt điểm 1 chạm; ảnh bé trai áo Hello) — migration 202612150011_fco_custom_card_gullit.sql.
// 2026-12-16: 4891 Bao Bao ST (mùa MY, ST, OVR 136, CSA vàng Chuyên gia vô lê, team color Real qua lịch sử CLB chung tên Bao Bao; ảnh bé trai áo vàng) — migration 202612160005_fco_custom_card_bao_bao_st.sql.
// 2026-12-16: 4892 Bao Bao CAM (mùa MY, CAM, OVR 136, CSA vàng Dứt điểm 1 chạm, team color Real qua lịch sử CLB chung tên; ảnh áo xanh Spider-Man) — migration 202612160006_fco_custom_card_bao_bao_cam.sql.
// 2026-12-16: 4893 Sicon (mùa EL, ST, OVR 136, CSA vàng Ảo thuật gia, Việt Nam tự chọn; ảnh bé trai trên phao bơi — giữ phao làm nền, crop + feather) — migration 202612160007_fco_custom_card_sicon.sql.
// 2026-12-16: 4894 Filippo Inzaghi (mùa EL, ST, OVR 130, Ý, CSA vàng Sát thủ băng cắt; tên theo người dùng, khác "F. Inzaghi" các mùa khác nên không chung lịch sử CLB / vị trí) — migration 202612160008_fco_custom_card_inzaghi.sql.
// 2026-12-16: 4895 Vũ Mạnh Cường (mùa MY, ST, OVR 130, CSA vàng Sát thủ băng cắt; ảnh cận mặt há miệng hét) — migration 202612160009_fco_custom_card_vu_manh_cuong.sql.
// 2026-12-16: 4896 Tabi (mùa IP, CM, OVR 130, CSA vàng Nhạc trưởng; thẻ nền Park Ji Sung IP 351) — migration 202612160010_fco_custom_card_tabi.sql.
// 2026-12-16: 4897 duyzozo12 (mùa EL, LW, OVR 130, CSA vàng Ảo thuật gia, Việt Nam tự chọn; ảnh selfie gương) — migration 202612160011_fco_custom_card_duyzozo12.sql.
// 2026-12-16: 4898 Nhót (mùa MY, CB, OVR 136, CSA vàng Chặn đà tấn công; ảnh nghiêng áo sơ mi tím) — migration 202612160012_fco_custom_card_nhot.sql.
// 2026-12-16: 4899 N.Khai (mùa MY, CDM, OVR 134, CSA vàng Dứt điểm 1 chạm, team color Bayern; ảnh áo Bayern cầm quân vua) — migration 202612160013_fco_custom_card_n_khai.sql.
export const CUSTOM_CARD_IDS: ReadonlySet<number> = new Set([4836, 4837, 4838, 4839, 4840, 4841, 4842, 4843, 4844, 4845, 4846, 4847, 4848, 4849, 4850, 4851, 4852, 4853, 4854, 4886, 4887, 4888, 4889, 4890, 4891, 4892, 4893, 4894, 4895, 4896, 4897, 4898, 4899]);
export const isCustomCard = (playerId: number) => CUSTOM_CARD_IDS.has(playerId);
