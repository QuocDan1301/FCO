import type { Tier } from './game';

// Tên đầy đủ của mùa thẻ (bảng chọn mùa ở TTCN, người dùng 2026-12-01: hiện tên mùa như FC Online để chọn và gõ tìm).
// Chỉ ghi những mùa đã có tên đầy đủ trong dự án (chú thích file mùa, tên gói, ảnh người dùng gửi); mùa chưa rõ tên thì dùng tên trong game (seasons).
const FULL: Partial<Record<Tier, string>> = {
  stellar: '26TOTS', prime: 'Infinite Prime', vietnam: 'Vietnam', prm: 'Prime', mdl: 'Medalist', amb: 'FC Ambassador',
  uc: 'Untouchable Champions', wg: 'Warriors of Glory', ut: 'Unexpected Transfer', cu: 'Champions of Europe', gru: 'Greatest Runner-Ups',
  rtn: 'Returnees', dc: 'Decade', cc: 'Century Club', bld: 'Best Legends', wb: 'Wonderboys', spt: 'Spartan', bdo: 'Ballon d’Or',
  hw23: '23 Hard Worker', ep24: '24 Energetic Player', ptg: 'Path to Glory', hr25: '25 HEROES', up26: '26 Undroppable Player', hr24: '24 HEROES',
  chelsea: 'Ambassador Chelsea FC', hr26: '26 HEROES', ld: 'Last Dance', ws: 'Winning Streak', el: 'Eternal Legends', tsubasa: 'Captain Tsubasa',
  ch: 'Continental Heroes', naruto: 'Naruto Shippuden', dcb: 'Dramatic Comebacks', tkl: 'Three Kingdoms Legend', dr: 'Derby Rivals', ts25: '25TOTS', ty26: '26TOTY', ml: 'Mythical Legend', my: 'Mythic', db: 'Dragon Ball', pxr: 'Phoenix Rising', ucl25: '25 UEFA Champions League', fac: 'Football Association Champions', ty26n: '26 TOTY Nominee', bluelock: 'Blue Lock',
};
// Mùa thẻ độc quyền TFC VIP (người dùng 2026-12-01: "Các mùa độc quyền đưa qua 1 nút riêng"): mùa chỉ game này có, không có trong FC Online.
// Danh sách do người dùng quyết định — TKL (Three Kingdoms Legend) là mùa của FC Online nên KHÔNG tính (người dùng 2026-12-01). Ở TTCN các mùa này không nằm trong bảng "Mùa" mà có nút riêng EXCLUSIVE_LABEL.
// BLUE LOCK: người dùng 2026-12-23 "này là mùa độc quyền TFC".
// MY (Mythic): người dùng 2026-12-06 "Mythic là mùa độc quyền TFC". PXR (Phoenix Rising): người dùng 2026-12-15 "Thêm mùa độc quyền TFC VIP".
export const EXCLUSIVE_SEASONS: ReadonlySet<string> = new Set<Tier>(['naruto', 'my', 'db', 'pxr', 'bluelock']);
export const EXCLUSIVE_LABEL = 'Mùa thẻ độc quyền TFC VIP';
export const seasonFullName = (tier: Tier): string | undefined => FULL[tier];
