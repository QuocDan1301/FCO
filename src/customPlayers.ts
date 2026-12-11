import type { Player } from './game';
import { asset } from './asset';

// Thẻ riêng sự kiện "Tạo thẻ cầu thủ của bạn" thuộc mùa có file sinh tự động (myPlayers.ts do scripts/import-my.py ghi lại toàn bộ):
// để riêng ở đây cho khỏi mất khi dựng lại mùa. Ảnh thẻ: scripts/add-custom-cards.py. Luật thẻ riêng: src/custom-cards.ts.
// 2026-12-10: 4837 Bao Bao (MY, CF, OVR 136, Việt Nam, CSA vàng Dứt điểm 1 chạm) — CLB "Tự do", logo mùa MY, lương 36 như thẻ MY OVR 136.
export const customPlayers: Player[] = [
  // 4841 Cristiano Ronaldo IP (OVR 136) — người dùng: "các thông tin khác lấy từ mùa EL": vị trí, lương, quốc tịch, CLB như thẻ EL 4085; CSA / hồ sơ chép 4085.
  { id: 4841, name: "Cristiano Ronaldo", ovr: 136, pos: "ST", nation: "Bồ Đào Nha", flag: "PT", club: "Al Nassr", tier: "prime", wage: 38, cardFace: asset("/assets/prime-4841-card.webp"), teamLogo: asset("/assets/clubs/817.webp") },
  // 4840 Quỷ Vương Faker (NARUTO, ST, OVR 132, Hàn Quốc, CSA vàng Ảo thuật gia; team color Bayern qua player-club-history.json) — lương 31 tự chọn.
  { id: 4840, name: "Quỷ Vương Faker", ovr: 132, pos: "ST", nation: "Hàn Quốc", flag: "KR", club: "Tự do", tier: "naruto", wage: 31, cardFace: asset("/assets/naruto-4840-card.webp"), teamLogo: asset("/assets/naruto-team.webp") },
  // 4839 Sữa (MY, CB, OVR 134 — người dùng 2026-12-11 giảm từ 135, lương 30, Việt Nam, CSA vàng Siêu đánh chặn, hai chân 5/5) — ảnh mèo trắng đã tách nền sẵn.
  { id: 4839, name: "Sữa", ovr: 134, pos: "CB", nation: "Việt Nam", flag: "VN", club: "Tự do", tier: "my", wage: 30, cardFace: asset("/assets/my-4839-card.webp"), teamLogo: asset("/assets/my-team.webp") },
  // 4838 Dieu Duong (MY, ST, OVR 136, Việt Nam, CSA vàng Dứt điểm 1 chạm) — ảnh 2 người (giữ cả hai), lương 36 như Bao Bao.
  { id: 4838, name: "Dieu Duong", ovr: 136, pos: "ST", nation: "Việt Nam", flag: "VN", club: "Tự do", tier: "my", wage: 36, cardFace: asset("/assets/my-4838-card.webp"), teamLogo: asset("/assets/my-team.webp") },
  { id: 4837, name: "Bao Bao", ovr: 136, pos: "CF", nation: "Việt Nam", flag: "VN", club: "Tự do", tier: "my", wage: 36, cardFace: asset("/assets/my-4837-card.webp"), teamLogo: asset("/assets/my-team.webp") },
];
