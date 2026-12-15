import type { Player } from './game';
import { asset } from './asset';

// Thẻ riêng sự kiện "Tạo thẻ cầu thủ của bạn" thuộc mùa có file sinh tự động (myPlayers.ts do scripts/import-my.py ghi lại toàn bộ):
// để riêng ở đây cho khỏi mất khi dựng lại mùa. Ảnh thẻ: scripts/add-custom-cards.py. Luật thẻ riêng: src/custom-cards.ts.
// 2026-12-10: 4837 Bao Bao (MY, CF, OVR 136, Việt Nam, CSA vàng Dứt điểm 1 chạm) — CLB "Tự do", logo mùa MY, lương 36 như thẻ MY OVR 136.
export const customPlayers: Player[] = [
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
  // 4850 MinhLve (DB, GK, OVR 136, CSA vàng GK Bắt bài Sút xa, 2026-12-14) — thẻ riêng đầu tiên mùa DB (khung rồng, logo đội DB như mọi thẻ DB); quốc tịch Việt Nam + lương 36 do mình chọn.
  { id: 4850, name: "MinhLve", ovr: 136, pos: "GK", nation: "Việt Nam", flag: "VN", club: "Tự do", tier: "db", wage: 36, cardFace: asset("/assets/db-4850-card.webp"), teamLogo: asset("/assets/db-team.webp") },
  // 4851 Ivan Provedel IP (GK, OVR 136, Ý, CSA vàng GK Bắt bài Sút xa, 2026-12-14) — thẻ nền G. Buffon IP 327 (lương 33 in sẵn); CLB Inter theo áo trong ảnh (mình chọn);
  // ngày sinh / chiều cao / chân / chỉ số ẩn thường chép thẻ LIVE I. Provedel 3924.
  { id: 4851, name: "I. Provedel", ovr: 136, pos: "GK", nation: "Ý", flag: "IT", club: "Inter", tier: "prime", wage: 33, cardFace: asset("/assets/prime-4851-card.webp"), teamLogo: asset("/assets/clubs/110.webp") },
  // 4838 Dieu Duong (MY, ST, OVR 136, Việt Nam, CSA vàng Dứt điểm 1 chạm) — ảnh 2 người (giữ cả hai), lương 36 như Bao Bao.
  { id: 4838, name: "Dieu Duong", ovr: 136, pos: "ST", nation: "Việt Nam", flag: "VN", club: "Tự do", tier: "my", wage: 36, cardFace: asset("/assets/my-4838-card.webp"), teamLogo: asset("/assets/my-team.webp") },
  { id: 4837, name: "Bao Bao", ovr: 136, pos: "CF", nation: "Việt Nam", flag: "VN", club: "Tự do", tier: "my", wage: 36, cardFace: asset("/assets/my-4837-card.webp"), teamLogo: asset("/assets/my-team.webp") },
];
