import { statGroups } from './player-stats';

// Sức công / thủ của đội GLXH từ chỉ số cầu thủ (người dùng chốt 2026-11-13: chỉ số ảnh hưởng kết quả + diễn biến, mức vừa phải).
// Máy chủ có bản SQL giống hệt (fco_slot_rating, fco_team_rating) và dùng để tính kết quả; game chỉ hiển thị.
//   · Mỗi ô có 5 nhóm chỉ số att / cre / def / pace / gk = OVR của ô (đã gồm trái vị trí + team color) + độ lệch của nhóm đó ở chính thẻ.
//     Từ 2026-12-23 độ lệch lấy từ CHỈ SỐ THẬT của thẻ (player-stats.ts statGroups; máy chủ nhận qua Đồng bộ dữ liệu, migration 202612230010).
//     Nhóm trái sở trường (thủ môn đá trên sân / ngược lại) không thấp hơn OVR − 15 (gk: OVR − 25).
//   · Đội: tấn công = hàng công (.6 att + .2 cre + .2 pace) ×3, hàng giữa (.3 att + .5 cre + .2 pace) ×2, hàng thủ (.5 cre + .5 pace) ×.5;
//     phòng ngự = hàng công def ×.3, hàng giữa (.6 def + .2 pace + .2 cre) ×1,5, hàng thủ (.7 def + .3 pace) ×3, thủ môn gk ×3.
// Hệ số ảnh hưởng tới số bàn kỳ vọng: λ × e^(K × chênh), chênh (tổng dư công + thủ hai đội) chặn ±EDGE_CAP.
export const EDGE_K = .03, EDGE_CAP = 8;

export type SlotRating = { att: number; cre: number; def: number; pace: number; gk: number };
export type RatedSlot = { role: string; ovr: number; pid?: number | null; pos?: string | null };
export type Line = 'gk' | 'df' | 'mf' | 'fw';

export function roleLine(role: string): Line {
  if (role === 'GK') return 'gk';
  if (/(CB|LB|RB|WB|SW)$/.test(role)) return 'df';
  if (/(ST|CF|LW|RW|LF|RF|LS|RS)$/.test(role)) return 'fw';
  return 'mf';
}

// Chỉ số một ô: cầu thủ (mã, vị trí sở trường) đá ở ô role với OVR ovr = OVR của ô + độ lệch từng nhóm chỉ số của chính thẻ đó
// (statGroups: chỉ số thật của thẻ). Đội máy / thẻ không rõ: dáng trung bình theo vị trí của ô, mã 0.
export function slotRating(slot: RatedSlot): SlotRating {
  const [att, cre, def, pace, gk] = statGroups({ id: slot.pid ?? 0, pos: slot.pos || slot.role });
  return { att: slot.ovr + att, cre: slot.ovr + cre, def: slot.ovr + def, pace: slot.ovr + pace, gk: slot.ovr + gk };
}

export function teamRating(slots: RatedSlot[]) {
  let aw = 0, a = 0, dw = 0, d = 0;
  for (const slot of slots) {
    const r = slotRating(slot), line = roleLine(slot.role);
    if (line === 'fw') { a += 3 * (.6 * r.att + .2 * r.cre + .2 * r.pace); aw += 3; d += .3 * r.def; dw += .3; }
    else if (line === 'mf') { a += 2 * (.3 * r.att + .5 * r.cre + .2 * r.pace); aw += 2; d += 1.5 * (.6 * r.def + .2 * r.pace + .2 * r.cre); dw += 1.5; }
    else if (line === 'df') { a += .5 * (.5 * r.cre + .5 * r.pace); aw += .5; d += 3 * (.7 * r.def + .3 * r.pace); dw += 3; }
    else { d += 3 * r.gk; dw += 3; }
  }
  return { attack: aw ? a / aw : 0, defense: dw ? d / dw : 0 };
}

// Chênh lệch chỉ số giữa hai đội (dư công + dư thủ so với OVR đội), chặn ±EDGE_CAP. Dương: đội mình lợi thế.
export function statEdge(me: { attack: number; defense: number }, meOvr: number, opp: { attack: number; defense: number }, oppOvr: number) {
  const edge = (me.attack - meOvr + me.defense - meOvr) - (opp.attack - oppOvr + opp.defense - oppOvr);
  return Math.max(-EDGE_CAP, Math.min(EDGE_CAP, edge));
}
