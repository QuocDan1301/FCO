import type { Player } from './game';
import { asset } from './asset';

// Thứ tự theo scripts/data/ty26.csv (OVR giảm dần); tạo bởi scripts/import-ty26.py.
export const ty26Players: Player[] = [
  { id: 4661, name: "E. Haaland", ovr: 126, pos: "ST", nation: "Na Uy", flag: "NO", club: "Manchester Xanh", tier: "ty26", wage: 34, cardFace: asset("/assets/ty26-4661-card-v2.webp"), teamLogo: asset("/assets/clubs/382.webp") },
  { id: 4662, name: "H. Kane", ovr: 126, pos: "ST", nation: "Anh", flag: "EN", club: "Bayern", tier: "ty26", wage: 34, cardFace: asset("/assets/ty26-4662-card-v2.webp"), teamLogo: asset("/assets/clubs/132.webp") },
  { id: 4663, name: "K. Mbappé", ovr: 126, pos: "ST", nation: "Pháp", flag: "FR", club: "Madrid", tier: "ty26", wage: 34, cardFace: asset("/assets/ty26-4663-card-v2.webp"), teamLogo: asset("/assets/clubs/86.webp") },
  { id: 4664, name: "Lamine Yamal", ovr: 126, pos: "RM", nation: "Tây Ban Nha", flag: "ES", club: "Barcelona", tier: "ty26", wage: 32, cardFace: asset("/assets/ty26-4664-card-v2.webp"), teamLogo: asset("/assets/clubs/83.webp") },
  { id: 4665, name: "D. Rice", ovr: 125, pos: "CM", nation: "Anh", flag: "EN", club: "Arsenal", tier: "ty26", wage: 32, cardFace: asset("/assets/ty26-4665-card-v2.webp"), teamLogo: asset("/assets/clubs/359.webp") },
  { id: 4666, name: "O. Dembélé", ovr: 125, pos: "ST", nation: "Pháp", flag: "FR", club: "Paris", tier: "ty26", wage: 33, cardFace: asset("/assets/ty26-4666-card-v2.webp"), teamLogo: asset("/assets/clubs/160.webp") },
  { id: 4667, name: "Pedri", ovr: 125, pos: "CDM", nation: "Tây Ban Nha", flag: "ES", club: "Barcelona", tier: "ty26", wage: 32, cardFace: asset("/assets/ty26-4667-card-v2.webp"), teamLogo: asset("/assets/clubs/83.webp") },
  { id: 4668, name: "Raphinha", ovr: 125, pos: "LM", nation: "Brazil", flag: "BR", club: "Barcelona", tier: "ty26", wage: 32, cardFace: asset("/assets/ty26-4668-card-v2.webp"), teamLogo: asset("/assets/clubs/83.webp") },
  { id: 4669, name: "Vitinha", ovr: 125, pos: "CM", nation: "Bồ Đào Nha", flag: "PT", club: "Paris", tier: "ty26", wage: 32, cardFace: asset("/assets/ty26-4669-card-v2.webp"), teamLogo: asset("/assets/clubs/160.webp") },
  { id: 4670, name: "F. Valverde", ovr: 124, pos: "CDM", nation: "Uruguay", flag: "UY", club: "Madrid", tier: "ty26", wage: 33, cardFace: asset("/assets/ty26-4670-card-v2.webp"), teamLogo: asset("/assets/clubs/86.webp") },
  { id: 4671, name: "Gabriel", ovr: 124, pos: "CB", nation: "Brazil", flag: "BR", club: "Arsenal", tier: "ty26", wage: 32, cardFace: asset("/assets/ty26-4671-card-v2.webp"), teamLogo: asset("/assets/clubs/359.webp") },
  { id: 4672, name: "J. Bellingham", ovr: 124, pos: "CAM", nation: "Anh", flag: "EN", club: "Madrid", tier: "ty26", wage: 33, cardFace: asset("/assets/ty26-4672-card-v2.webp"), teamLogo: asset("/assets/clubs/86.webp") },
  { id: 4673, name: "K. Kvaratskhelia", ovr: 124, pos: "LW", nation: "Georgia", flag: "GE", club: "Paris", tier: "ty26", wage: 32, cardFace: asset("/assets/ty26-4673-card-v2.webp"), teamLogo: asset("/assets/clubs/160.webp") },
  { id: 4674, name: "Nuno Mendes", ovr: 124, pos: "LB", nation: "Bồ Đào Nha", flag: "PT", club: "Paris", tier: "ty26", wage: 31, cardFace: asset("/assets/ty26-4674-card-v2.webp"), teamLogo: asset("/assets/clubs/160.webp") },
  { id: 4675, name: "V. Gyökeres", ovr: 124, pos: "ST", nation: "Thụy Điển", flag: "SE", club: "Arsenal", tier: "ty26", wage: 32, cardFace: asset("/assets/ty26-4675-card-v2.webp"), teamLogo: asset("/assets/clubs/359.webp") },
  { id: 4676, name: "V. van Dijk", ovr: 124, pos: "CB", nation: "Hà Lan", flag: "NL", club: "Liverpool", tier: "ty26", wage: 33, cardFace: asset("/assets/ty26-4676-card-v2.webp"), teamLogo: asset("/assets/clubs/364.webp") },
  { id: 4677, name: "W. Saliba", ovr: 123, pos: "CB", nation: "Pháp", flag: "FR", club: "Arsenal", tier: "ty26", wage: 31, cardFace: asset("/assets/ty26-4677-card-v2.webp"), teamLogo: asset("/assets/clubs/359.webp") },
  { id: 4678, name: "D. Dumfries", ovr: 122, pos: "RB", nation: "Hà Lan", flag: "NL", club: "Madrid", tier: "ty26", wage: 31, cardFace: asset("/assets/ty26-4678-card-v2.webp"), teamLogo: asset("/assets/clubs/86.webp") },
  { id: 4679, name: "G. Donnarumma", ovr: 122, pos: "GK", nation: "Ý", flag: "IT", club: "Manchester Xanh", tier: "ty26", wage: 29, cardFace: asset("/assets/ty26-4679-card-v2.webp"), teamLogo: asset("/assets/clubs/382.webp") },
  { id: 4680, name: "J. Koundé", ovr: 122, pos: "RB", nation: "Pháp", flag: "FR", club: "Barcelona", tier: "ty26", wage: 31, cardFace: asset("/assets/ty26-4680-card-v2.webp"), teamLogo: asset("/assets/clubs/83.webp") },
  { id: 4681, name: "Cristiano Ronaldo", ovr: 121, pos: "ST", nation: "Bồ Đào Nha", flag: "PT", club: "Al Nassr", tier: "ty26", wage: 33, cardFace: asset("/assets/ty26-4681-card-v2.webp"), teamLogo: asset("/assets/clubs/817.webp") },
  { id: 4682, name: "Cucurella", ovr: 121, pos: "LB", nation: "Tây Ban Nha", flag: "ES", club: "Madrid", tier: "ty26", wage: 30, cardFace: asset("/assets/ty26-4682-card-v2.webp"), teamLogo: asset("/assets/clubs/86.webp") },
  { id: 4683, name: "T. Courtois", ovr: 121, pos: "GK", nation: "Bỉ", flag: "BE", club: "Madrid", tier: "ty26", wage: 28, cardFace: asset("/assets/ty26-4683-card-v2.webp"), teamLogo: asset("/assets/clubs/86.webp") },
];
