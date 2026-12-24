// Nhóm gói trong trang Quản trị gói (người dùng 2026-12-09: "Nâng cấp giao diện quản trị gói để tôi tạo gói dễ dàng và dễ quản lí hơn").
// src/packs.json có hàng trăm gói, phần lớn là quà sự kiện; chia nhóm theo tiền tố mã gói (dcssm-…, ctpt-…) để tìm và thu gọn.
// Không import game.ts để test nhẹ và dùng được ở mọi nơi.

export type PackLike = { id: string; name: string; short?: string; title?: string; price?: number; published: boolean; eventOnly?: boolean; voucher?: number; choose?: boolean; topPrice?: number | null };
export type PackFilter = 'all' | 'shop' | 'gift' | 'draft' | 'voucher';

// Tiền tố mã → tên nhóm. Thứ tự ở đây là thứ tự nhóm trong danh sách (nhóm chưa khai báo xếp cuối, chung "Gói khác").
export const PACK_GROUPS: ReadonlyArray<readonly [prefix: string, label: string]> = [
  ['dcss', 'Đường chuyền siêu sao · quà lượt'], ['dcssm', 'Đường chuyền siêu sao · quà mốc'], ['dcssq', 'Đường chuyền siêu sao · mốc nhanh'],
  ['dcssw', 'Đường chuyền siêu sao · vòng quay'], ['dcsst', 'Đường chuyền siêu sao · đua top'],
  ['ctp', 'Cờ tỷ phú · quà ô'], ['ctpm', 'Cờ tỷ phú · quà mốc'], ['ctpt', 'Cờ tỷ phú · đua top'],
  ['vq', 'Vòng Quanh Thế Giới · quà ô'], ['vqm', 'Vòng Quanh Thế Giới · quà mốc'], ['vqt', 'Vòng Quanh Thế Giới · đua top'],
  ['bl', 'Bi Lắc · quà hàng'], ['blm', 'Bi Lắc · quà mốc'], ['blt', 'Bi Lắc · đua top'],
  ['tdh', 'Top Đặc Huấn'], ['tdhm', 'Top Đặc Huấn · quà mốc'],
  ['event', 'Nâng Cấp Siêu Sao · hũ quà'], ['ms', 'Nâng Cấp Siêu Sao · quà mốc'],
  ['stp', 'Star Point'], ['gr', 'Nhiệm vụ cày chay'], ['p8', 'Trang Đập +8'],
  ['goat', 'G.O.A.T · quà ô'], ['vqgl', 'Vòng quay GLXH'],
  ['tc', 'Tuyển chọn siêu sao · quà lượt'], ['tcm', 'Tuyển chọn siêu sao · quà mốc'], ['tct', 'Tuyển chọn siêu sao · đua top'],
  ['td', 'Thăng cấp đỉnh cao · quà lượt'], ['tdm', 'Thăng cấp đỉnh cao · quà mốc'], ['tdt', 'Thăng cấp đỉnh cao · đua top'],
];
const LABELS = new Map(PACK_GROUPS.map(([prefix, label]) => [prefix, label]));
export const SHOP_GROUP = 'Bán trong Shop', VOUCHER_GROUP = 'Phiếu giảm thuế', OTHER_GROUP = 'Gói khác';

/** Nhóm của một gói: gói bán ở Shop / phiếu / theo tiền tố mã sự kiện / gói khác. */
export function packGroup(pack: Pick<PackLike, 'id' | 'eventOnly' | 'voucher'>): string {
  if (pack.voucher) return VOUCHER_GROUP;
  if (!pack.eventOnly) return SHOP_GROUP;
  return LABELS.get(pack.id.split('-')[0]) ?? OTHER_GROUP;
}

export const matchesFilter = (pack: PackLike, filter: PackFilter) =>
  filter === 'all' || (filter === 'shop' ? !pack.eventOnly && !pack.voucher : filter === 'gift' ? !!pack.eventOnly && !pack.voucher : filter === 'draft' ? !pack.published : !!pack.voucher);

const fold = (text: string) => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase();
/** Tìm theo tên / mã / chữ in / tên nhóm, không phân biệt dấu; nhiều từ thì phải khớp đủ mọi từ. */
export function matchesSearch(pack: Pick<PackLike, 'id' | 'name' | 'short' | 'title' | 'eventOnly' | 'voucher'>, query: string): boolean {
  const words = fold(query).split(/\s+/).filter(Boolean);
  if (!words.length) return true;
  const hay = fold([pack.name, pack.id, pack.short ?? '', pack.title ?? '', packGroup(pack)].join(' '));
  return words.every(word => hay.includes(word));
}

export type PackOption = Pick<PackLike, 'id' | 'name' | 'eventOnly' | 'voucher'>;
/** Kết quả cho ô gõ tên gói (PackSearch): tên bắt đầu bằng chữ đang gõ trước, rồi tên chứa đủ các từ, cuối cùng mới tới khớp nhờ mã / tên nhóm. */
export function searchPacks<T extends PackOption>(packs: readonly T[], query: string): T[] {
  const q = fold(query).trim().replace(/\s+/g, ' '), words = q.split(' ').filter(Boolean);
  if (!words.length) return [...packs];
  const rank = (p: T) => { const name = fold(p.name); return name.startsWith(q) ? 0 : words.every(w => name.includes(w)) ? 1 : 2; };
  return packs.filter(p => matchesSearch(p, query)).map(p => ({ p, r: rank(p) })).sort((x, y) => x.r - y.r).map(x => x.p);
}

/** Gom gói theo nhóm, giữ thứ tự gói trong file; nhóm Shop đầu, phiếu thứ hai, rồi theo PACK_GROUPS, "Gói khác" cuối. */
export function groupPacks<T extends PackLike>(packs: readonly T[]): { label: string; packs: T[] }[] {
  const order = [SHOP_GROUP, VOUCHER_GROUP, ...PACK_GROUPS.map(([, label]) => label), OTHER_GROUP];
  const groups = new Map<string, T[]>();
  for (const pack of packs) { const label = packGroup(pack); groups.set(label, [...(groups.get(label) ?? []), pack]); }
  return [...groups].sort(([a], [b]) => order.indexOf(a) - order.indexOf(b)).map(([label, list]) => ({ label, packs: list }));
}

/** Mã chưa dùng cho bản sao: <mã>-2, -3… (cắt cho vừa 32 ký tự). */
export function copyId(id: string, taken: (id: string) => boolean): string {
  for (let n = 2; ; n++) {
    const tail = `-${n}`, next = `${id.slice(0, 32 - tail.length)}${tail}`;
    if (!taken(next)) return next;
  }
}

/** Mã gói được nhắc trong một tệp mã nguồn / migration: chuỗi trong nháy đơn / kép khớp đúng một mã đã có,
 *  hoặc mã ghép trong template (`p8-${rank}` → mọi mã bắt đầu bằng "p8-"). */
export function referencedIds(text: string, ids: ReadonlySet<string>): Set<string> {
  const found = new Set<string>();
  for (const match of text.matchAll(/['"`]([a-z0-9][a-z0-9-]{1,31})['"`]/g)) if (ids.has(match[1])) found.add(match[1]);
  const prefixes = new Set([...text.matchAll(/`([a-z0-9][a-z0-9-]{1,30}-)\$\{/g)].map(match => match[1]));
  if (prefixes.size) for (const id of ids) for (const prefix of prefixes) if (id.startsWith(prefix)) found.add(id);
  return found;
}
