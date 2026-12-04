import type { Player } from './game';
import { asset } from './asset';

// Mùa ML (MYTHICAL LEGEND): thứ tự theo scripts/data/ml.csv; tạo bởi scripts/import-ml.py, đừng sửa tay.
export const mlPlayers: Player[] = [
  { id: 4684, name: "G. Bale", ovr: 119, pos: "RW", nation: "Wales", flag: "WL", club: "Tự do", tier: "ml", wage: 31, cardFace: asset("/assets/ml-4684-card.webp"), teamLogo: asset("/assets/ml-team.webp") },
];
