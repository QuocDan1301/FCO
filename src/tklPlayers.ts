import type { Player } from './game';
import { asset } from './asset';

// Mùa TKL (THREE KINGDOMS LEGEND): thứ tự theo scripts/data/tkl.csv; tạo bởi scripts/import-tkl.py, đừng sửa tay.
export const tklPlayers: Player[] = [
  { id: 4454, name: "M. van Basten", ovr: 118, pos: "ST", nation: "Hà Lan", flag: "NL", club: "Tự do", tier: "tkl", wage: 30, cardFace: asset("/assets/tkl-4454-card.webp"), teamLogo: asset("/assets/tkl-team.webp") },
  { id: 4455, name: "R. Gullit", ovr: 117, pos: "RW", nation: "Hà Lan", flag: "NL", club: "Tự do", tier: "tkl", wage: 31, cardFace: asset("/assets/tkl-4455-card.webp"), teamLogo: asset("/assets/tkl-team.webp") },
  { id: 4456, name: "D. Beckham", ovr: 117, pos: "CM", nation: "Anh", flag: "EN", club: "Tự do", tier: "tkl", wage: 29, cardFace: asset("/assets/tkl-4456-card.webp"), teamLogo: asset("/assets/tkl-team.webp") },
  { id: 4457, name: "F. Rijkaard", ovr: 116, pos: "CDM", nation: "Hà Lan", flag: "NL", club: "Tự do", tier: "tkl", wage: 29, cardFace: asset("/assets/tkl-4457-card.webp"), teamLogo: asset("/assets/tkl-team.webp") },
  { id: 4458, name: "M. Klose", ovr: 116, pos: "ST", nation: "Đức", flag: "DE", club: "Tự do", tier: "tkl", wage: 29, cardFace: asset("/assets/tkl-4458-card.webp"), teamLogo: asset("/assets/tkl-team.webp") },
];
