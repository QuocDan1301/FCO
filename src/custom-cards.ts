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
// 2026-12-19: 4900 Khoi Nguyen (mùa ITM, LW, OVR 130, CSA vàng Bậc thầy chạy chỗ, team color Barça, Việt Nam tự chọn; ảnh ngồi xe máy chuyển tông nâu ITM, scripts/add-itm-cards.py --id 4900) — migration 202612190008_fco_custom_card_khoi_nguyen.sql.
// 2026-12-19: 4901 Sully (mùa IP, ST, OVR 136, CSA vàng Ảo thuật gia, Việt Nam tự chọn; mèo trắng đốm xám; nền M. van Basten IP 378, cờ VN Đỗ Hùng Dũng IP 323) — migration 202612190009_fco_custom_card_sully.sql.
// 2026-12-19: 4902 Triệu Vân (mùa EL, ST, OVR 132 — nâng từ 130 cùng ngày, lương in sẵn giữ 33, Trung Quốc, CSA vàng Bậc thầy chạy chỗ, team color Juventus; nền + ST + lương 33 Zamorano 4163, cờ CN dán đè) — migration 202612190010_fco_custom_card_trieu_van.sql.
// 2026-12-19: 4903 Hndzai (mùa MY, CM — đổi từ CB, OVR 136, CSA vàng Chặn đà tấn công, Việt Nam tự chọn; ảnh selfie hiệu ứng tai chuột / răng thỏ, như Nhót 4898) — migration 202612190011_fco_custom_card_hndzai.sql.
// 2026-12-19: 4904 Miu (mùa IP, RW, OVR 136, CSA vàng Ảo thuật gia, Việt Nam tự chọn; mèo trắng cận mặt, mờ mép trái / trên / phải; nền + RW + lương 37 G. Best IP 362, cờ VN Đỗ Hùng Dũng IP 323) — migration 202612190012_fco_custom_card_miu.sql.
// 2026-12-19: 4905 Kem (mùa EL, ST, OVR 131, CSA vàng Bậc thầy chạy chỗ, Việt Nam tự chọn, team color Chelsea; chó vàng đeo kính; nền + ST + lương 35 D. Forlán 4154, cờ VN dán đè) — migration 202612190013_fco_custom_card_kem.sql.
// 2026-12-19: 4906 An (mùa MY, CB, OVR 130, CSA vàng Cao thủ tắc bóng, Việt Nam tự chọn; ảnh áo sơ mi trắng tay chống cằm, lương 32 như MY OVR 130) — migration 202612190014_fco_custom_card_an.sql.
// 2026-12-19: 4907 Waguri (mùa MY, LW, OVR 130, CSA vàng Bậc thầy chạy chỗ, Việt Nam tự chọn, team color AC Milan ('Milano'); tranh anime tóc tím cầm lá phong, nền đen → cut='person') — migration 202612190015_fco_custom_card_waguri.sql.
// 2026-12-19: 4908 Bao Bao CM (mùa MY, CM, OVR 136, CSA vàng Dứt điểm 1 chạm, Việt Nam; thẻ thứ sáu tên Bao Bao, áo vàng lè lưỡi, team color Real nhờ lịch sử CLB "Bao Bao") — migration 202612190016_fco_custom_card_bao_bao_cm.sql.
// 2026-12-19: 4909 Bao Bao CM thứ hai (mùa MY, CM, OVR 136, CSA vàng Dứt điểm 1 chạm, Việt Nam; thẻ thứ bảy tên Bao Bao, mũ jean ôm thỏ bông, team color Real nhờ lịch sử CLB "Bao Bao") — migration 202612190017_fco_custom_card_bao_bao_cm2.sql.
// 2026-12-19: 4910 Bao Bao CB (mùa MY, CB, OVR 136, CSA vàng Chặn đà tấn công, Việt Nam; thẻ thứ tám tên Bao Bao, cùng ảnh 4909, team color Real nhờ lịch sử CLB "Bao Bao") — migration 202612190018_fco_custom_card_bao_bao_cb.sql.
// 2026-12-19: 4911 Bao Bao CAM thứ hai (mùa MY, CAM, OVR 136, Việt Nam; người dùng ghi "Thánh chuyền bóng" = chỉ số ẩn thường 27 → thêm vào chỉ số ẩn + CSA vàng Nhạc trưởng 59; thẻ thứ chín tên Bao Bao, áo vàng vẫy tay, team color Real) — migration 202612190019_fco_custom_card_bao_bao_cam2.sql.
// 2026-12-19: 4912 Bao Bao GK (mùa MY, GK, OVR 136, CSA vàng GK Bắt bài Sút xa, Việt Nam; thẻ thứ mười tên Bao Bao, áo vàng dang hai tay — lấy đầu tới bụng, mờ hai mép, team color Real) — migration 202612190020_fco_custom_card_bao_bao_gk.sql.
// 2026-12-19: 4913 ATHU (mùa MY, ST, OVR 132, CSA vàng Bậc thầy chạy chỗ, Việt Nam tự chọn, team color Real (Madrid); selfie mũ bảo hiểm tai gấu, lương 34 như MY OVR 132) — migration 202612190021_fco_custom_card_athu.sql.
// 2026-12-20: 4914 Cu Emm (mùa MY, ST, OVR 136, CSA vàng Bậc thầy chạy chỗ, Việt Nam tự chọn, team color Real (Madrid); áo sơ mi trắng, lương 36 như MY OVR 136) — migration 202612200004_fco_custom_card_cu_emm.sql.
// 2026-12-20: 4915 Alessandro Costacurta (mùa EL, CB, OVR 136, Ý, CSA vàng Siêu đánh chặn, team color Real; áo AC Milan giơ ngón cái; nền + cờ Ý + CB của A. Nesta 4114, lương 37 của F. Beckenbauer 4091) — migration 202612200005_fco_custom_card_costacurta.sql.
// 2026-12-20: 4916 Doraemon (mùa MY, RB, OVR 132, Việt Nam, CSA vàng Chặn đà tấn công, team color MU; chỉ số ẩn Siêu cản phá / Nỗ lực đến cùng / Đánh đầu mạnh / Lãnh đạo / Xoạc bóng) — migration 202612200006_fco_custom_card_doraemon.sql.
// 2026-12-20: 4917 Phan Đình Tùng (mùa MY, LW, OVR 136, Việt Nam tự chọn, CSA vàng Bậc thầy chạy chỗ; tranh anime cầm kiếm) — migration 202612200007_fco_custom_card_phan_dinh_tung.sql.
// 2026-12-20: 4918 Candy (mùa MY, ST, OVR 136, Việt Nam tự chọn, CSA vàng Sát thủ băng cắt; áo len đỏ cười nhắm mắt) — migration 202612200008_fco_custom_card_candy.sql.
// 2026-12-20: 4919 N.Tungr (mùa DB, ST, OVR 130, Việt Nam tự chọn, CSA vàng Sát thủ băng cắt; thẻ riêng thứ hai của DB) — migration 202612200009_fco_custom_card_n_tungr.sql.
// 2026-12-20: 4920 Chip (mùa MY, RB, OVR 136, Việt Nam tự chọn, CSA vàng Chuyên gia đeo bám; selfie nghiêng đầu đeo kính, áo sơ mi trắng; lương 36 như MY OVR 136; hồ sơ phụ chép 4914 (đổi CSA)) — migration 202612200010_fco_custom_card_chip.sql.
// 2026-12-20: 4921 Thànhh (mùa EL, ST, OVR 130, Việt Nam tự chọn, CSA vàng Ảo thuật gia; selfie gương cầm điện thoại che mặt; nền + ST + lương 33 Zamorano 4163, cờ VN dán đè; hồ sơ phụ chép 4914 (đổi CSA)) — migration 202612200011_fco_custom_card_thanhh.sql.
// 2026-12-21: 4921 Thànhh thêm team color Real ("Madrid" trong player-club-history.json).
// 2026-12-21: 4906 An thêm team color Paris (khoá "An|Việt Nam" trong player-club-history.json — tên ngắn, tránh dính thẻ An khác).
// 2026-12-21: 4917 Phan Đình Tùng thêm team color MU ("Manchester Đỏ" trong player-club-history.json); 2026-12-26 thêm Real ("Madrid").
// 2026-12-27: 4903 Hndzai thêm team color Real ("Madrid" trong player-club-history.json).
// 2026-12-21: 4919 N.Tungr thêm team color Barça ("Barcelona" trong player-club-history.json).
// 2026-12-20: 4922 Trường con (mùa JUVENTUS, CB, OVR 135, Việt Nam tự chọn, CSA vàng Chặn đà tấn công; thẻ riêng đầu tiên mùa JUVENTUS, ảnh mũ lưỡi trai trắng; club Juventus → team color Juventus; nền + CB của J. Kohler 3731, lương 36 vẽ lại; hồ sơ phụ chép 4914 (đổi CSA)) — migration 202612200012_fco_custom_card_truong_con.sql.
// 2026-12-20: 4923 Nha Vy (mùa EL, CAM, OVR 130, Việt Nam tự chọn, CSA vàng Ảo thuật gia; selfie hiệu ứng râu + mèo trên đầu; nền + CAM Sneijder 4156, lương 33 Zamorano 4163, cờ VN dán đè; hồ sơ phụ chép 4914 (đổi CSA)) — migration 202612200013_fco_custom_card_nha_vy.sql.
// 2026-12-26: 5655 Florentino Pérez (mùa PXR, ST, OVR 136, Tây Ban Nha, club Madrid → team color Real, CSA vàng Bậc thầy chạy chỗ; thẻ riêng đầu tiên mùa PXR; cao 1m80, To, 5/5, đá mọi vị trí AF + MF) — migration 202612260008_fco_custom_card_florentino_perez.sql.
// 2026-12-26: 5656 Bánh bao (mùa PXR, RW, OVR 136, Việt Nam, club Madrid → team color Real, CSA vàng Bậc thầy chạy chỗ; ảnh cầm kem ốc quế; cao 1m88, 5/5) — migration 202612260009_fco_custom_card_banh_bao.sql.
// 2026-12-26: 5657 R. Gullit (mùa MY, ST, OVR 136, Hà Lan, club Chelsea, CSA vàng Sát thủ băng cắt; tranh áo Chelsea) — migration 202612260010_fco_custom_card_r_gullit.sql.
// 2026-12-26: 5658 Hoàng Bảo (mùa MY, ST, OVR 136 (trước 132, nâng 2026-12-30), Việt Nam, club Madrid → team color Real, CSA vàng Bậc thầy chạy chỗ; selfie gương; cao 1m85, 78 kg, 5/5) — migration 202612260011_fco_custom_card_hoang_bao.sql.
// 2026-12-26: 5659 Patrick (mùa PXR, GK, OVR 136, Tây Ban Nha, club Barcelona + team color Real qua lịch sử CLB "Patrick|Tây Ban Nha", CSA vàng GK Bắt bài Sút xa; 1m88, 102 kg, To, trái 5 / phải 4) — migration 202612260012_fco_custom_card_patrick.sql.
// 2026-12-26: 5660 Mohamed ThanhKha (mùa PXR, ST, OVR 130, Ả Rập Xê Út, club Al Fayha, CSA vàng Bậc thầy chạy chỗ; ảnh icon ghép lấy người áo đỏ) — migration 202612260013_fco_custom_card_mohamed_thanhkha.sql.
// 2026-12-26: 5661 Gwen (mùa EL, CAM, OVR 136, Việt Nam, club Madrid → team color Real, CSA vàng Nhạc trưởng; vé vạn năng, tranh Gwen tách viền vẽ tay) — migration 202612260014_fco_custom_card_gwen.sql.
// 2026-12-26: 5662 Ahri (mùa EL, RB, OVR 136, Việt Nam, club Madrid → team color Real, CSA vàng Siêu Bứt Tốc; tranh Ahri tách viền vẽ tay, chữ RB ghép) — migration 202612260015_fco_custom_card_ahri.sql.
// 2026-12-26: 5663 Lưu Quốc Anh (mùa MY, ST, OVR 136, Việt Nam, club Manchester Đỏ → team color MU, CSA vàng Sát thủ băng cắt; selfie kính râm áo đen; chân 5/5) — migration 202612260016_fco_custom_card_luu_quoc_anh.sql.
// 2026-12-26: 5664 Đức Cris (mùa MY, ST, OVR 136, Việt Nam, club Madrid → team color Real, CSA vàng Bậc thầy chạy chỗ; poster nền đỏ; 1m87, chân 5/5, chỉ số như C. Ronaldo 4711) — migration 202612260018_fco_custom_card_duc_cris.sql.
// 2026-12-26: 5665 Trần Bình Prime (mùa PXR, LW, OVR 132, Việt Nam, club Barcelona, CSA vàng Ảo thuật gia; tóc vàng đeo khẩu trang; 1m78, chân 4/5) — migration 202612260019_fco_custom_card_tran_binh_prime.sql.
// 2026-12-26: 5666 MCK (mùa ITM, GK, OVR 132, Việt Nam, club Madrid → team color Real, CSA vàng Phản ứng nhanh (GK); selfie gương đeo kính) — migration 202612260020_fco_custom_card_mck.sql.
// 2026-12-26: 5667 Lelouch -Vi Britannia (mùa PXR, CAM, OVR 132, Đức, club Nhật Bản, CSA vàng Ảo thuật gia; tranh anime; 1m78, chân 5/5, chỉ số Thủ = 0) — migration 202612260021_fco_custom_card_lelouch.sql.
// 2026-12-26: 5668 Dyadia (mùa MY, ST, OVR 136, Việt Nam, club Milano → team color AC Milan, CSA vàng Bậc thầy chạy chỗ; tranh anime tai cáo) — migration 202612260022_fco_custom_card_dyadia.sql.
// 2026-12-27: 5669 Phùng Khánh Linh (mùa MY, CM, OVR 136, Việt Nam, club Barcelona, CSA vàng Dứt điểm 1 chạm; ảnh sân khấu cầm micro; 2m50, chân 5/5) — migration 202612270001_fco_custom_card_phung_khanh_linh.sql.
// 2026-12-27: 5670 Keria (mùa PXR, CM, OVR 132, Hàn Quốc, CSA vàng Chặn đà tấn công, club Tottenham) — migration 202612270002_fco_custom_card_keria.sql.
// 2026-12-27: 5671 Văn Trọng (mùa PXR, LW, OVR 125, Việt Nam, CSA vàng Siêu Bứt Tốc, club Madrid) — migration 202612270003_fco_custom_card_van_trong_lw.sql.
// 2026-12-27: 5672 sư tử nhà (mùa PXR, GK, OVR 136, Việt Nam, CSA vàng Phản ứng nhanh (GK), club Madrid) — migration 202612270004_fco_custom_card_su_tu_nha.sql (nhãn tên cũ "sử tử nhà"), đổi tên: 202612270005_fco_custom_card_su_tu_nha_name.sql.
// 2026-12-27: 5673 G. Müller (mùa PXR, ST, OVR 130, Đức, CSA vàng Sát thủ băng cắt, club Bayern) — migration 202612270010_fco_custom_card_g_muller.sql.
// 2026-12-27: 5674 Michu (mùa PXR, LW, OVR 136, Tây Ban Nha, CSA vàng Bậc thầy chạy chỗ, club Barcelona) — migration 202612270014_fco_custom_card_michu.sql.
// 2026-12-27: 5675 Trần Hà Linh (mùa PXR, RB, OVR 136, Việt Nam, CSA vàng Chuyên gia đeo bám, club Manchester Đỏ) — migration 202612270015_fco_custom_card_tran_ha_linh.sql.
// 2026-12-27: 5676 P.Cam (mùa DB, CB, OVR 130, Việt Nam, CSA vàng Siêu đánh chặn, club Milano) — migration 202612270016_fco_custom_card_p_cam.sql.
// 2026-12-27: 5677 NOBITA (mùa PXR, CM, OVR 136, Việt Nam, CSA vàng Siêu đánh chặn, club Manchester Đỏ) — migration 202612270017_fco_custom_card_nobita.sql.
// 2026-12-27: 5678 Cha Già (mùa PXR, ST, OVR 136, Hàn Quốc, CSA vàng Sát thủ băng cắt, club Tottenham) — migration 202612270018_fco_custom_card_cha_gia.sql.
// 2026-12-27: 5679 E. Cambiasso (mùa PXR, CDM, OVR 136, Việt Nam, CSA vàng Dứt điểm 1 chạm, club Madrid) — migration 202612270019_fco_custom_card_e_cambiasso.sql.
// 2026-12-27: 5680 Gia Cát Lượng (mùa TKL, CAM, OVR 130, Trung Quốc, CSA vàng Bậc thầy chạy chỗ, club Chelsea) — migration 202612270020_fco_custom_card_gia_cat_luong.sql.
// 2026-12-27: 5681 Acheron (mùa PXR, ST, OVR 136, Việt Nam, CSA vàng Sát thủ băng cắt, club Madrid) — migration 202612270021_fco_custom_card_acheron.sql.
// 2026-12-28: 4847 Mai Chí Nguyên thêm team color MU ("Manchester Đỏ") + Arsenal, cạnh AC Milan ("Milano"), trong player-club-history.json.
// 2026-12-29: 5682 A. Garnacho (mùa NARUTO, CAM, OVR 132, Argentina, CSA vàng Bậc thầy chạy chỗ, club Madrid) — migration 202612290004_fco_custom_card_garnacho.sql.
// 2026-12-29: 5683 Trúc Linh (mùa PXR, LW, OVR 134, Việt Nam, CSA vàng Siêu Bứt Tốc, club Milano) — migration 202612290005_fco_custom_card_truc_linh.sql.
// 2026-12-29: 5684 Tlinh (mùa PXR, RW, OVR 136, Việt Nam, CSA vàng Siêu Bứt Tốc, club Madrid) — migration 202612290006_fco_custom_card_tlinh.sql.
// 2026-12-29: 5685 WXRDIE (mùa EL, CDM, OVR 136 (làm 130, người dùng nâng 2026-12-31), Việt Nam, CSA vàng Siêu Bứt Tốc, club Madrid) — migration 202612290007_fco_custom_card_wxrdie.sql.
// 2026-12-29: 5686 Khai (mùa PXR, RW, OVR 134, Pháp, CSA vàng Bậc thầy chạy chỗ, club Chelsea) — migration 202612290008_fco_custom_card_khai.sql.
// 2026-12-29: 5687 A. Lunin (mùa PXR, GK, OVR 136, Ukraine, CSA vàng GK áp đảo không chiến, club Madrid) — migration 202612290009_fco_custom_card_lunin.sql.
// 2026-12-29: 5688 Quốc Dịu (mùa PXR, RW, OVR 130, Việt Nam, CSA vàng Chuyên gia vô lê, club Manchester Đỏ) — migration 202612290010_fco_custom_card_quoc_diu.sql.
// 2026-12-29: 5689 X Đạo (mùa MY, CB, OVR 136, Việt Nam, CSA vàng Chủ Động Cản Phá, club Madrid) — migration 202612290011_fco_custom_card_x_dao.sql.
// 2026-12-29: 5690 Chàng béo quê miền Tây (mùa PXR, ST, OVR 136, Việt Nam, CSA vàng Bậc thầy chạy chỗ, club Madrid) — migration 202612290012_fco_custom_card_chang_beo_mien_tay.sql.
// 2026-12-29: 5691 A Long (mùa PXR, CM, OVR 136, Việt Nam, CSA vàng Dứt điểm 1 chạm, club Madrid) — migration 202612290013_fco_custom_card_a_long.sql.
// 2026-12-29: 5692 Giang Cà Thọt (mùa PXR, CM, OVR 136, Việt Nam, CSA vàng Siêu Bứt Tốc, club Madrid) — migration 202612290014_fco_custom_card_giang_ca_thot.sql.
// 2026-12-30: 5693 R. James (mùa PXR, RB, OVR 134, Anh, CSA vàng Chuyên gia đeo bám, club Chelsea) — migration 202612300018_fco_custom_card_r_james.sql.
// 2026-12-30: 5694 Chipp Yeuu (mùa MY, LW, OVR 136, Việt Nam, CSA vàng Bậc thầy chạy chỗ, club Madrid) — migration 202612300020_fco_custom_cards_bay_the.sql.
// 2026-12-30: 5695 Lê Minh Quang (mùa MY, ST, OVR 132, Việt Nam, CSA vàng Sát thủ băng cắt, club Madrid) — migration 202612300020_fco_custom_cards_bay_the.sql.
// 2026-12-30: 5696 Cristiano Đức (mùa PXR, ST, OVR 136, Việt Nam, CSA vàng Bậc thầy chạy chỗ, club Madrid) — migration 202612300020_fco_custom_cards_bay_the.sql.
// 2026-12-30: 5697 P. Evra (mùa PXR, LB, OVR 130, Senegal, CSA vàng Chuyên gia đeo bám, club Manchester Đỏ) — migration 202612300020_fco_custom_cards_bay_the.sql.
// 2026-12-30: 5698 Phan Nam (mùa PXR, CDM, OVR 125, Việt Nam, CSA vàng Nhạc trưởng, club Madrid) — migration 202612300020_fco_custom_cards_bay_the.sql.
// 2026-12-30: 5699 A kiên (mùa PXR, ST, OVR 136, Việt Nam, CSA vàng Bậc thầy chạy chỗ, club Madrid) — migration 202612300020_fco_custom_cards_bay_the.sql.
// 2026-12-30: 5700 Saitakien (mùa PXR, LW, OVR 136, Việt Nam, CSA vàng Bậc thầy chạy chỗ, club Milano) — migration 202612300020_fco_custom_cards_bay_the.sql.
// 2027-01-01: 5701 Văn Nghĩa (mùa NARUTO, ST, OVR 136, Việt Nam, CSA vàng Bậc thầy chạy chỗ, club Madrid) — migration 202701010005_fco_custom_card_van_nghia_naruto.sql.
// 2027-01-01: 5702 crazy (mùa MY, RW, OVR 136, Việt Nam, CSA vàng Bậc thầy chạy chỗ, club Madrid) — migration 202701010006_fco_custom_card_crazy.sql.
// 2027-01-01: 5703 Eren Yeager (mùa PXR, ST, OVR 132, Đức, CSA vàng Sát thủ băng cắt, club Nhật Bản) — migration 202701010007_fco_custom_card_eren_yeager.sql.
// 2027-01-01: 5704 Minh Hà (mùa PXR, CM, OVR 125, Việt Nam, CSA vàng Ảo thuật gia, club Madrid) — migration 202701010008_fco_custom_card_minh_ha.sql.
// 2027-01-01: 5705 Khánh Duy (mùa EL, CM, OVR 132, Việt Nam, CSA vàng Siêu đánh chặn, club Madrid) — migration 202701010009_fco_custom_card_khanh_duy.sql.
// 2027-01-01: 5706 Francisco Gento (mùa MY, CAM, OVR 136, Việt Nam, CSA vàng Ảo thuật gia, club Madrid) — migration 202701010010_fco_custom_card_francisco_gento.sql.
// 2027-01-01: 5707 Shin (mùa PXR, CB, OVR 136, Việt Nam, CSA vàng Siêu đánh chặn, club Madrid) — migration 202701010011_fco_custom_card_shin.sql.
// 2027-01-01: 5708 Nguyên (mùa PXR, ST, OVR 136, Việt Nam, CSA vàng Bậc thầy chạy chỗ, club Barcelona) — migration 202701010012_fco_custom_card_nguyen.sql.
// 2027-01-01: 5709 Phúc (mùa DB, CB, OVR 136, Việt Nam, CSA vàng Chuyên gia đeo bám, club Madrid) — migration 202701010013_fco_custom_card_phuc.sql.
// 2027-01-02: 5793 G. Piqué (mùa NARUTO, CB, OVR 130, Tây Ban Nha, CSA vàng Chủ Động Cản Phá, club Barcelona) — migration 202701020002_fco_custom_cards_bon_the.sql.
// 2027-01-02: 5794 Ronaldo (mùa PXR, ST, OVR 136, Brazil, CSA vàng Bậc thầy chạy chỗ, club Madrid) — migration 202701020002_fco_custom_cards_bon_the.sql.
// 2027-01-02: 5795 Santiago Bernabéu (mùa MY, CAM, OVR 136, Tây Ban Nha, CSA vàng Dứt điểm 1 chạm, club Madrid) — migration 202701020002_fco_custom_cards_bon_the.sql.
// 2027-01-02: 5796 Thy Bae (mùa PXR, CM, OVR 132, Việt Nam, CSA vàng Dứt điểm 1 chạm, club Madrid) — migration 202701020002_fco_custom_cards_bon_the.sql.
export const CUSTOM_CARD_IDS: ReadonlySet<number> = new Set([4836, 4837, 4838, 4839, 4840, 4841, 4842, 4843, 4844, 4845, 4846, 4847, 4848, 4849, 4850, 4851, 4852, 4853, 4854, 4886, 4887, 4888, 4889, 4890, 4891, 4892, 4893, 4894, 4895, 4896, 4897, 4898, 4899, 4900, 4901, 4902, 4903, 4904, 4905, 4906, 4907, 4908, 4909, 4910, 4911, 4912, 4913, 4914, 4915, 4916, 4917, 4918, 4919, 4920, 4921, 4922, 4923, 5655, 5656, 5657, 5658, 5659, 5660, 5661, 5662, 5663, 5664, 5665, 5666, 5667, 5668, 5669, 5670, 5671, 5672, 5673, 5674, 5675, 5676, 5677, 5678, 5679, 5680, 5681, 5682, 5683, 5684, 5685, 5686, 5687, 5688, 5689, 5690, 5691, 5692, 5693, 5694, 5695, 5696, 5697, 5698, 5699, 5700, 5701, 5702, 5703, 5704, 5705, 5706, 5707, 5708, 5709, 5793, 5794, 5795, 5796]);
export const isCustomCard = (playerId: number) => CUSTOM_CARD_IDS.has(playerId);
