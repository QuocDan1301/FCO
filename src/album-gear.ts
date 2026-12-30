// Gắn lá bài Sổ sưu tầm để tăng OVR (người dùng 2026-12-30). Máy chủ giữ và tính cho GLXH: supabase/migrations/202612300006_fco_album_gear.sql.
// Thẻ riêng (token 'p:<tên>|<quốc tịch>') gắn cho đúng cầu thủ, mỗi thẻ cầu thủ một lá. Thẻ chung ('c:<CLB>' / 'n:<quốc gia>') gắn cho một đội hình A / B / C,
// cộng cho cầu thủ đá chính thuộc đội đó. Cộng dồn tối đa max OVR mỗi cầu thủ. Lá nào hợp ai: scripts/album-fit.mjs.
import type { Player } from './game';
import { clubFullName } from './club-names';

export type GearOn = { card: number; name: string; ovr: number; fit: string[]; uid?: string; set?: number };
export type AlbumGear = { max: number; ovr: number[]; on: GearOn[] };
// App đưa gear kèm bản lưu cho các màn tính OVR (lineupSave), không ghi vào bản lưu.
export type WithGear = { gear?: AlbumGear };
type Who = Pick<Player, 'name' | 'nation'>;

export const isPersonal = (fit: string[] | null | undefined) => !!fit?.[0]?.startsWith('p:');
export const fits = (fit: string[] | null | undefined, p: Who, clubs: readonly string[]) => !!fit?.some(t => t === `p:${p.name}|${p.nation ?? ''}` || !!p.nation && t === `n:${p.nation}` || t.startsWith('c:') && clubs.includes(t.slice(2)));
// Phần OVR cộng (có thể lẻ 0,5) cho một cầu thủ đá chính của đội hình `set`.
export function gearBonus(gear: AlbumGear | undefined, set: number, uid: string, p: Who, clubs: readonly string[]) {
  const sum = (gear?.on ?? []).reduce((n, g) => n + ((g.uid === uid || g.set === set) && fits(g.fit, p, clubs) ? g.ovr : 0), 0);
  return Math.min(gear?.max ?? 0, sum);
}
export const ovrText = (n: number) => `+${n.toLocaleString('vi-VN', { maximumFractionDigits: 2 })}`;
// Tên người / đội mà lá này gắn được, để hiện cho người chơi.
export const fitNames = (fit: string[]) => [...new Set(fit.map(t => t.startsWith('p:') ? t.slice(2).split('|')[0] : t.startsWith('c:') ? clubFullName(t.slice(2)) : `tuyển ${t.slice(2)}`))];
