import { isCustomCard } from './custom-cards';

// Nâng OVR theo mùa (người dùng 2026-12-22): mùa nào cầu thủ mạnh nhất chưa đạt 153 ở +16 (OVR gốc < 120) thì cộng ĐỀU cho mọi cầu thủ của mùa đó
// để người mạnh nhất đúng 153 — trừ LIVE và thẻ riêng sự kiện Tạo thẻ (custom-cards.ts). 24 mùa ≤ 150 + 10 mùa 151–152 (BLD … ML).
// Dữ liệu gốc ở src/*Players.ts và scripts/data/*.csv GIỮ NGUYÊN OVR nguồn (Garena / fifaaddict); game.ts cộng thêm lúc nạp nên chỉ số thành phần,
// OVR theo vị trí, giá theo nhóm + OVR và catalog máy chủ đều theo OVR mới. Đổi số ở đây thì chạy lại:
//   npx tsx scripts/apply-group-prices.mts   rồi   npx tsx scripts/update-pack-ranges.mts   → admin Đồng bộ dữ liệu.
// Script đối chiếu OVR với nguồn thì dùng sourceOvr().
export const SEASON_OVR_TOP = 120;   // OVR +1 của cầu thủ mạnh nhất mỗi mùa sau khi nâng (+16 = 153)
export const SEASON_OVR_BOOST: Readonly<Record<string, number>> = {
  boe21: 16, cap: 15, ebs: 15, btb: 14, chelsea: 14, fa: 13, lol: 13, spl: 12,
  ln: 11, rtn: 10, hg: 9, amb: 8, hw23: 8, cc: 7, dc: 6, juventus: 6,
  jnm: 6, hr24: 6, mdl: 5, ut: 5, ld: 5, ep24: 4, cu: 3, gru: 3,
  bld: 2, bdo: 2, hr25: 2, tkl: 2, origin: 1, vietnam: 1, wb: 1, le: 1,
  dcb: 1, ml: 1,
};
type Rated = { id: number; tier: string; ovr: number };
export const ovrBoost = (p: Pick<Rated, 'id' | 'tier'>) => isCustomCard(p.id) ? 0 : SEASON_OVR_BOOST[p.tier] ?? 0;
export const boostSeasonOvr = <T extends Rated>(list: T[]): T[] => list.map(p => { const add = ovrBoost(p); return add ? { ...p, ovr: p.ovr + add } : p; });
/** OVR theo nguồn dữ liệu (chưa cộng). */
export const sourceOvr = (p: Rated) => p.ovr - ovrBoost(p);
