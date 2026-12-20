import type { Player } from './game';
import { asset } from './asset';

// Thẻ riêng sự kiện "Tạo thẻ cầu thủ của bạn" thuộc mùa có file sinh tự động (myPlayers.ts do scripts/import-my.py ghi lại toàn bộ):
// để riêng ở đây cho khỏi mất khi dựng lại mùa. Ảnh thẻ: scripts/add-custom-cards.py. Luật thẻ riêng: src/custom-cards.ts.
// 2026-12-10: 4837 Bao Bao (MY, CF, OVR 136, Việt Nam, CSA vàng Dứt điểm 1 chạm) — CLB "Tự do", logo mùa MY, lương 36 như thẻ MY OVR 136.
export const customPlayers: Player[] = [
  // 4904 Miu IP (RW, OVR 136, Việt Nam tự chọn, CSA vàng Ảo thuật gia, 2026-12-19) — mèo trắng cận mặt; thẻ nền G. Best IP 362 (RW, lương 37 in sẵn), cờ VN của IP 323, team color Chelsea ("Chelsea", player-club-history.json, 2026-12-20),
  // CLB "Việt Nam" như Sully 4901; hồ sơ phụ chép 4901 (CSA 65).
  { id: 4904, name: "Miu", ovr: 136, pos: "RW", nation: "Việt Nam", flag: "VN", club: "Việt Nam", tier: "prime", wage: 37, cardFace: asset("/assets/prime-4904-card.webp") },
  // 4901 Sully IP (ST, OVR 136, Việt Nam tự chọn, CSA vàng Ảo thuật gia, 2026-12-19) — mèo trắng đốm xám, ảnh đã tách nền sẵn; thẻ nền M. van Basten IP 378 (ST, lương 38 in sẵn),
  // cờ VN của Đỗ Hùng Dũng IP 323, CLB "Việt Nam" như Tabi 4896; hồ sơ phụ chép 4896 (CSA 65).
  { id: 4901, name: "Sully", ovr: 136, pos: "ST", nation: "Việt Nam", flag: "VN", club: "Việt Nam", tier: "prime", wage: 38, cardFace: asset("/assets/prime-4901-card.webp") },
  // 4900 Khoi Nguyen (ITM, LW, OVR 130, Việt Nam tự chọn, CSA vàng Bậc thầy chạy chỗ, team color Barça qua player-club-history.json, 2026-12-19) — thẻ riêng đầu tiên mùa ITM:
  // khung động ITM như Messi / CR7 ITM (scripts/add-itm-cards.py --id 4900, ảnh đổi tông nâu), lương 34 như thẻ ITM cao nhất; hồ sơ phụ chép 4852.
  { id: 4900, name: "Khoi Nguyen", ovr: 130, pos: "LW", nation: "Việt Nam", flag: "VN", club: "Tự do", tier: "eternal", wage: 34, cardFace: asset("/assets/itm-faces/4900.webp") },
  // 4841 Cristiano Ronaldo IP (OVR 136) — người dùng: "các thông tin khác lấy từ mùa EL": vị trí, lương, quốc tịch, CLB như thẻ EL 4085; CSA / hồ sơ chép 4085.
  { id: 4841, name: "Cristiano Ronaldo", ovr: 136, pos: "ST", nation: "Bồ Đào Nha", flag: "PT", club: "Al Nassr", tier: "prime", wage: 38, cardFace: asset("/assets/prime-4841-card.webp"), teamLogo: asset("/assets/clubs/817.webp") },
  // 4843 Cristiano Ronaldo IP LW (ban đầu LB → ST cùng ngày 2026-12-13 → LW 2026-12-14, kèm miniface phóng to; ảnh -v2 vì bản ST đã lên bản chạy thật; OVR 136, CSA vàng Bậc thầy chạy chỗ) — quốc tịch / CLB / hồ sơ như 4841; lương 37 theo thẻ nền P. Maldini IP 339.
  { id: 4843, name: "Cristiano Ronaldo", ovr: 136, pos: "LW", nation: "Bồ Đào Nha", flag: "PT", club: "Al Nassr", tier: "prime", wage: 37, cardFace: asset("/assets/prime-4843-card-v2.webp"), teamLogo: asset("/assets/clubs/817.webp") },
  // 4840 Quỷ Vương Faker (NARUTO, ST, OVR 132, Hàn Quốc, CSA vàng Ảo thuật gia; team color Bayern qua player-club-history.json) — lương 31 tự chọn.
  { id: 4840, name: "Quỷ Vương Faker", ovr: 132, pos: "ST", nation: "Hàn Quốc", flag: "KR", club: "Tự do", tier: "naruto", wage: 31, cardFace: asset("/assets/naruto-4840-card.webp"), teamLogo: asset("/assets/naruto-team.webp") },
  // 4839 Sữa (MY, CB, OVR 134 — người dùng 2026-12-11 giảm từ 135, lương 30, Việt Nam, CSA vàng Siêu đánh chặn, hai chân 5/5) — ảnh mèo trắng đã tách nền sẵn.
  { id: 4839, name: "Sữa", ovr: 134, pos: "CB", nation: "Việt Nam", flag: "VN", club: "Tự do", tier: "my", wage: 30, cardFace: asset("/assets/my-4839-card.webp"), teamLogo: asset("/assets/my-team.webp") },
// 4844 Tí (MY, RB, OVR 136, Việt Nam, CSA vàng Chuyên gia đeo bám, 2026-12-13) — ảnh selfie gương có nền; lương 36 như thẻ MY OVR 136; hồ sơ phụ chép Cafu.
  { id: 4844, name: "Tí", ovr: 136, pos: "RB", nation: "Việt Nam", flag: "VN", club: "Tự do", tier: "my", wage: 36, cardFace: asset("/assets/my-4844-card.webp"), teamLogo: asset("/assets/my-team.webp") },
// 4845 Văn Nghĩa (MY, ST, OVR 136, Việt Nam, CSA vàng Sát thủ băng cắt, team color Real, 2026-12-13) — ảnh đã tách nền sẵn; lương 36; hồ sơ phụ chép Dieu Duong 4838.
  { id: 4845, name: "Văn Nghĩa", ovr: 136, pos: "ST", nation: "Việt Nam", flag: "VN", club: "Tự do", tier: "my", wage: 36, cardFace: asset("/assets/my-4845-card.webp"), teamLogo: asset("/assets/my-team.webp") },
// 4846 M. Özil (MY, CAM, OVR 136, Đức, CSA vàng Ảo thuật gia, 2026-12-13) — ảnh sau lưng áo Real số 10; lương 36; hồ sơ phụ chép M. Özil EBS 3676.
  { id: 4846, name: "M. Özil", ovr: 136, pos: "CAM", nation: "Đức", flag: "DE", club: "Tự do", tier: "my", wage: 36, cardFace: asset("/assets/my-4846-card.webp"), teamLogo: asset("/assets/my-team.webp") },
// 4847 Mai Chí Nguyên (MY, CM, OVR 136, Việt Nam, CSA vàng Dứt điểm 1 chạm, team color AC Milan, 2026-12-13) — ảnh chân dung áo Milan đã tách nền; lương 36; hồ sơ phụ chép Bao Bao 4837.
  { id: 4847, name: "Mai Chí Nguyên", ovr: 136, pos: "CM", nation: "Việt Nam", flag: "VN", club: "Tự do", tier: "my", wage: 36, cardFace: asset("/assets/my-4847-card.webp"), teamLogo: asset("/assets/my-team.webp") },
// 4848 Bao Bao RW (MY, RW, OVR 136, Việt Nam, CSA vàng Siêu Bứt Tốc do TÔI chọn — người dùng "csav tự chọn", team color Real, 2026-12-13) — thẻ thứ hai cùng tên 4837; hồ sơ phụ chép 4837.
  { id: 4848, name: "Bao Bao", ovr: 136, pos: "RW", nation: "Việt Nam", flag: "VN", club: "Tự do", tier: "my", wage: 36, cardFace: asset("/assets/my-4848-card.webp"), teamLogo: asset("/assets/my-team.webp") },
  // 4849 Dâu (MY, RW, OVR 136, Việt Nam, CSA vàng Bậc thầy chạy chỗ, 2026-12-14) — mèo xám trắng, ảnh đã tách nền sẵn; hồ sơ phụ (chiều cao, kỹ thuật, chỉ số ẩn thường) theo mẫu thẻ riêng 4847/4848.
  { id: 4849, name: "Dâu", ovr: 136, pos: "RW", nation: "Việt Nam", flag: "VN", club: "Tự do", tier: "my", wage: 36, cardFace: asset("/assets/my-4849-card.webp"), teamLogo: asset("/assets/my-team.webp") },
  { id: 4852, name: "Bao Bao", ovr: 136, pos: "LW", nation: "Việt Nam", flag: "VN", club: "Tự do", tier: "my", wage: 36, cardFace: asset("/assets/my-4852-card.webp"), teamLogo: asset("/assets/my-team.webp") },
  { id: 4853, name: "Cristiano Ronalquang", ovr: 136, pos: "ST", nation: "Việt Nam", flag: "VN", club: "Tự do", tier: "my", wage: 36, cardFace: asset("/assets/my-4853-card.webp"), teamLogo: asset("/assets/my-team.webp") },
  { id: 4886, name: "Văn Trọng", ovr: 136, pos: "ST", nation: "Việt Nam", flag: "VN", club: "Tự do", tier: "my", wage: 36, cardFace: asset("/assets/my-4886-card.webp"), teamLogo: asset("/assets/my-team.webp") },
  { id: 4887, name: "Dwang", ovr: 136, pos: "ST", nation: "Việt Nam", flag: "VN", club: "Tự do", tier: "my", wage: 36, cardFace: asset("/assets/my-4887-card.webp"), teamLogo: asset("/assets/my-team.webp") },
  { id: 4888, name: "Wduck", ovr: 136, pos: "CDM", nation: "Việt Nam", flag: "VN", club: "Tự do", tier: "my", wage: 36, cardFace: asset("/assets/my-4888-card.webp"), teamLogo: asset("/assets/my-team.webp") },
  { id: 4890, name: "Gullit", ovr: 136, pos: "ST", nation: "Việt Nam", flag: "VN", club: "Tự do", tier: "my", wage: 36, cardFace: asset("/assets/my-4890-card.webp"), teamLogo: asset("/assets/my-team.webp") },
  // 4891 Bao Bao ST (MY, ST, OVR 136, Việt Nam, CSA vàng Chuyên gia vô lê, 2026-12-16) — thẻ thứ tư tên Bao Bao; team color Real nhờ lịch sử CLB "Bao Bao": ["Madrid"]
  // dùng chung theo tên (player-club-history.json, như 4848); hồ sơ phụ chép Bao Bao 4837.
  { id: 4891, name: "Bao Bao", ovr: 136, pos: "ST", nation: "Việt Nam", flag: "VN", club: "Tự do", tier: "my", wage: 36, cardFace: asset("/assets/my-4891-card.webp"), teamLogo: asset("/assets/my-team.webp") },
  // 4892 Bao Bao CAM (MY, CAM, OVR 136, Việt Nam, CSA vàng Dứt điểm 1 chạm, 2026-12-16) — thẻ thứ năm tên Bao Bao; team color Real nhờ lịch sử CLB "Bao Bao": ["Madrid"]; hồ sơ phụ chép 4837.
  { id: 4892, name: "Bao Bao", ovr: 136, pos: "CAM", nation: "Việt Nam", flag: "VN", club: "Tự do", tier: "my", wage: 36, cardFace: asset("/assets/my-4892-card.webp"), teamLogo: asset("/assets/my-team.webp") },
  // 4908 Bao Bao CM (MY, CM, OVR 136, Việt Nam, CSA vàng Dứt điểm 1 chạm, 2026-12-19) — thẻ thứ sáu tên Bao Bao; team color Real nhờ lịch sử CLB "Bao Bao": ["Madrid"]; hồ sơ phụ chép 4892.
  { id: 4908, name: "Bao Bao", ovr: 136, pos: "CM", nation: "Việt Nam", flag: "VN", club: "Tự do", tier: "my", wage: 36, cardFace: asset("/assets/my-4908-card.webp"), teamLogo: asset("/assets/my-team.webp") },
  // 4909 Bao Bao CM thứ hai (MY, CM, OVR 136, Việt Nam, CSA vàng Dứt điểm 1 chạm, 2026-12-19) — thẻ thứ bảy tên Bao Bao (ảnh mũ jean ôm thỏ bông); team color Real chung tên; hồ sơ phụ chép 4908.
  { id: 4909, name: "Bao Bao", ovr: 136, pos: "CM", nation: "Việt Nam", flag: "VN", club: "Tự do", tier: "my", wage: 36, cardFace: asset("/assets/my-4909-card.webp"), teamLogo: asset("/assets/my-team.webp") },
  // 4910 Bao Bao CB (MY, CB, OVR 136, Việt Nam, CSA vàng Chặn đà tấn công, 2026-12-19) — thẻ thứ tám tên Bao Bao, cùng ảnh 4909; team color Real chung tên; hồ sơ phụ chép 4909 (đổi CSA).
  { id: 4910, name: "Bao Bao", ovr: 136, pos: "CB", nation: "Việt Nam", flag: "VN", club: "Tự do", tier: "my", wage: 36, cardFace: asset("/assets/my-4910-card.webp"), teamLogo: asset("/assets/my-team.webp") },
  // 4911 Bao Bao CAM thứ hai (MY, CAM, OVR 136, Việt Nam, 2026-12-19) — thẻ thứ chín tên Bao Bao (áo vàng vẫy tay cầm hộp sữa); "Thánh chuyền bóng" là chỉ số ẩn thường (27, đứng đầu danh sách sau CSA), CSA vàng Nhạc trưởng (59); team color Real chung tên.
  { id: 4911, name: "Bao Bao", ovr: 136, pos: "CAM", nation: "Việt Nam", flag: "VN", club: "Tự do", tier: "my", wage: 36, cardFace: asset("/assets/my-4911-card.webp"), teamLogo: asset("/assets/my-team.webp") },
  // 4912 Bao Bao GK (MY, GK, OVR 136, Việt Nam, CSA vàng GK Bắt bài Sút xa, 2026-12-19) — thẻ thứ mười tên Bao Bao (áo vàng dang hai tay); team color Real chung tên; hồ sơ phụ chép 4910 (đổi CSA).
  { id: 4912, name: "Bao Bao", ovr: 136, pos: "GK", nation: "Việt Nam", flag: "VN", club: "Tự do", tier: "my", wage: 36, cardFace: asset("/assets/my-4912-card.webp"), teamLogo: asset("/assets/my-team.webp") },
  // 4895 Vũ Mạnh Cường (MY, ST, OVR 130, Việt Nam tự chọn, CSA vàng Sát thủ băng cắt, 2026-12-16) — lương 32 như Lúcio MY OVR 130; hồ sơ phụ chép 4853 (CSA 51). Team color MU ("Manchester Đỏ", player-club-history.json, 2026-12-20).
  { id: 4895, name: "Vũ Mạnh Cường", ovr: 130, pos: "ST", nation: "Việt Nam", flag: "VN", club: "Tự do", tier: "my", wage: 32, cardFace: asset("/assets/my-4895-card.webp"), teamLogo: asset("/assets/my-team.webp") },
  // 4898 Nhót (MY, CB, OVR 136, Việt Nam tự chọn, CSA vàng Chặn đà tấn công, 2026-12-16) — ảnh nghiêng áo sơ mi tím; hồ sơ phụ chép 4837 (đổi CSA).
  { id: 4898, name: "Nhót", ovr: 136, pos: "CB", nation: "Việt Nam", flag: "VN", club: "Tự do", tier: "my", wage: 36, cardFace: asset("/assets/my-4898-card.webp"), teamLogo: asset("/assets/my-team.webp") },
  // 4903 Hndzai (MY, CM — đổi từ CB theo người dùng, OVR 136, Việt Nam tự chọn, CSA vàng Chặn đà tấn công, 2026-12-19) — ảnh selfie hiệu ứng tai chuột; hồ sơ phụ chép 4898.
  { id: 4903, name: "Hndzai", ovr: 136, pos: "CM", nation: "Việt Nam", flag: "VN", club: "Tự do", tier: "my", wage: 36, cardFace: asset("/assets/my-4903-card.webp"), teamLogo: asset("/assets/my-team.webp") },
  // 4906 An (MY, CB, OVR 130, Việt Nam tự chọn, CSA vàng Cao thủ tắc bóng, 2026-12-19) — ảnh áo sơ mi trắng tay chống cằm; lương 32 như Vũ Mạnh Cường 4895 (MY OVR 130).
  { id: 4906, name: "An", ovr: 130, pos: "CB", nation: "Việt Nam", flag: "VN", club: "Tự do", tier: "my", wage: 32, cardFace: asset("/assets/my-4906-card.webp"), teamLogo: asset("/assets/my-team.webp") },
  // 4907 Waguri (MY, LW, OVR 130, Việt Nam tự chọn, CSA vàng Bậc thầy chạy chỗ, team color AC Milan qua player-club-history.json "Milano", 2026-12-19) — tranh anime; lương 32 như MY OVR 130.
  { id: 4907, name: "Waguri", ovr: 130, pos: "LW", nation: "Việt Nam", flag: "VN", club: "Tự do", tier: "my", wage: 32, cardFace: asset("/assets/my-4907-card.webp"), teamLogo: asset("/assets/my-team.webp") },
  // 4913 ATHU (MY, ST, OVR 132, Việt Nam tự chọn, CSA vàng Bậc thầy chạy chỗ, team color Real qua player-club-history.json "Madrid", 2026-12-19) — selfie mũ bảo hiểm tai gấu; lương 34 như M. Laudrup MY OVR 132.
  { id: 4913, name: "ATHU", ovr: 132, pos: "ST", nation: "Việt Nam", flag: "VN", club: "Tự do", tier: "my", wage: 34, cardFace: asset("/assets/my-4913-card-v2.webp"), teamLogo: asset("/assets/my-team.webp") },
  // 4914 Cu Emm (MY, ST, OVR 136, Việt Nam tự chọn, CSA vàng Bậc thầy chạy chỗ, team color Real qua player-club-history.json "Madrid", 2026-12-20) — áo sơ mi trắng; lương 36 như MY OVR 136; hồ sơ phụ chép 4853 (CSA 52).
  { id: 4914, name: "Cu Emm", ovr: 136, pos: "ST", nation: "Việt Nam", flag: "VN", club: "Tự do", tier: "my", wage: 36, cardFace: asset("/assets/my-4914-card.webp"), teamLogo: asset("/assets/my-team.webp") },
  // 4916 Doraemon (MY, RB, OVR 132, Việt Nam, CSA vàng Chặn đà tấn công, team color MU qua player-club-history.json "Manchester Đỏ", 2026-12-20) — đồ ngủ Doraemon giơ ngón cái, nền huy hiệu MU; lương 34 như MY OVR 132;
  // chỉ số ẩn thường theo ảnh người dùng: Siêu cản phá, Nỗ lực đến cùng, Đánh đầu mạnh, Lãnh đạo, Xoạc bóng.
  { id: 4916, name: "Doraemon", ovr: 132, pos: "RB", nation: "Việt Nam", flag: "VN", club: "Tự do", tier: "my", wage: 34, cardFace: asset("/assets/my-4916-card.webp"), teamLogo: asset("/assets/my-team.webp") },
  // 4917 Phan Đình Tùng (MY, LW, OVR 136, Việt Nam tự chọn, CSA vàng Bậc thầy chạy chỗ, 2026-12-20) — tranh anime tóc đen dài cầm kiếm; lương 36 như MY OVR 136; hồ sơ phụ chép 4914.
  { id: 4917, name: "Phan Đình Tùng", ovr: 136, pos: "LW", nation: "Việt Nam", flag: "VN", club: "Tự do", tier: "my", wage: 36, cardFace: asset("/assets/my-4917-card.webp"), teamLogo: asset("/assets/my-team.webp") },
  // 4918 Candy (MY, ST, OVR 136, Việt Nam tự chọn, CSA vàng Sát thủ băng cắt, 2026-12-20) — áo len đỏ cười nhắm mắt; lương 36 như MY OVR 136; hồ sơ phụ chép 4914 (đổi CSA).
  { id: 4918, name: "Candy", ovr: 136, pos: "ST", nation: "Việt Nam", flag: "VN", club: "Tự do", tier: "my", wage: 36, cardFace: asset("/assets/my-4918-card.webp"), teamLogo: asset("/assets/my-team.webp") },
  // 4920 Chip (MY, RB, OVR 136, Việt Nam tự chọn, CSA vàng Chuyên gia đeo bám, 2026-12-20) — selfie nghiêng đầu đeo kính, áo sơ mi trắng; lương 36 như MY OVR 136; hồ sơ phụ chép 4914 (đổi CSA)
  { id: 4920, name: "Chip", ovr: 136, pos: "RB", nation: "Việt Nam", flag: "VN", club: "Tự do", tier: "my", wage: 36, cardFace: asset("/assets/my-4920-card.webp"), teamLogo: asset("/assets/my-team.webp") },
  // 4922 Trường con (JUVENTUS, CB, OVR 135, Việt Nam tự chọn, CSA vàng Chặn đà tấn công, 2026-12-20) — thẻ riêng đầu tiên mùa JUVENTUS, ảnh mũ lưỡi trai trắng; club Juventus → team color Juventus; nền + CB của J. Kohler 3731, lương 36 vẽ lại; hồ sơ phụ chép 4914 (đổi CSA)
  { id: 4922, name: "Trường con", ovr: 135, pos: "CB", nation: "Việt Nam", flag: "VN", club: "Juventus", tier: "juventus", wage: 36, cardFace: asset("/assets/juventus-4922-card.webp"), teamLogo: asset("/assets/clubs/111.webp") },
  // 4899 N.Khai (MY, CDM, OVR 134, lương 35, Việt Nam tự chọn, CSA vàng Dứt điểm 1 chạm, team color Bayern qua player-club-history.json, 2026-12-16) — ảnh áo Bayern cầm quân vua; hồ sơ phụ chép 4837 (CSA 66).
  { id: 4899, name: "N.Khai", ovr: 134, pos: "CDM", nation: "Việt Nam", flag: "VN", club: "Tự do", tier: "my", wage: 35, cardFace: asset("/assets/my-4899-card.webp"), teamLogo: asset("/assets/my-team.webp") },
  // 4850 MinhLve (DB, GK, OVR 136, CSA vàng GK Bắt bài Sút xa, 2026-12-14) — thẻ riêng đầu tiên mùa DB (khung rồng, logo đội DB như mọi thẻ DB); quốc tịch Việt Nam + lương 36 do mình chọn.
  { id: 4850, name: "MinhLve", ovr: 136, pos: "GK", nation: "Việt Nam", flag: "VN", club: "Tự do", tier: "db", wage: 36, cardFace: asset("/assets/db-4850-card.webp"), teamLogo: asset("/assets/db-team.webp") },
  // 4919 N.Tungr (DB, ST, OVR 130, Việt Nam tự chọn, CSA vàng Sát thủ băng cắt, 2026-12-20) — ảnh áo đồng phục khăn quàng đỏ; lương 32 như DB/MY OVR 130; hồ sơ phụ chép 4914 (đổi CSA).
  { id: 4919, name: "N.Tungr", ovr: 130, pos: "ST", nation: "Việt Nam", flag: "VN", club: "Tự do", tier: "db", wage: 32, cardFace: asset("/assets/db-4919-card.webp"), teamLogo: asset("/assets/db-team.webp") },
  // 4851 Ivan Provedel IP (GK, OVR 136, Ý, CSA vàng GK Bắt bài Sút xa, 2026-12-14) — thẻ nền G. Buffon IP 327 (lương 33 in sẵn); CLB Inter theo áo trong ảnh (mình chọn);
  // ngày sinh / chiều cao / chân / chỉ số ẩn thường chép thẻ LIVE I. Provedel 3924.
  { id: 4851, name: "I. Provedel", ovr: 136, pos: "GK", nation: "Ý", flag: "IT", club: "Inter", tier: "prime", wage: 33, cardFace: asset("/assets/prime-4851-card.webp"), teamLogo: asset("/assets/clubs/110.webp") },
  // 4896 Tabi IP (CM, OVR 130, Việt Nam tự chọn, CSA vàng Nhạc trưởng, 2026-12-16) — thẻ nền Park Ji Sung IP 351 (lương 33 in sẵn), chữ CM + cờ VN của Đỗ Hùng Dũng IP 323;
  // CLB = quốc gia như thẻ IP thường (club "Việt Nam", không teamLogo riêng); hồ sơ phụ chép 4837 (đổi CSA).
  { id: 4896, name: "Tabi", ovr: 130, pos: "CM", nation: "Việt Nam", flag: "VN", club: "Việt Nam", tier: "prime", wage: 33, cardFace: asset("/assets/prime-4896-card.webp") },
  // 4838 Dieu Duong (MY, ST, OVR 136, Việt Nam, CSA vàng Dứt điểm 1 chạm) — ảnh 2 người (giữ cả hai), lương 36 như Bao Bao.
  { id: 4838, name: "Dieu Duong", ovr: 136, pos: "ST", nation: "Việt Nam", flag: "VN", club: "Tự do", tier: "my", wage: 36, cardFace: asset("/assets/my-4838-card.webp"), teamLogo: asset("/assets/my-team.webp") },
  { id: 4837, name: "Bao Bao", ovr: 136, pos: "CF", nation: "Việt Nam", flag: "VN", club: "Tự do", tier: "my", wage: 36, cardFace: asset("/assets/my-4837-card.webp"), teamLogo: asset("/assets/my-team.webp") },
];
