import data from './portraits.json';
import customData from './minifaces-custom.json';
import frameData from './portrait-frames.json';
import maskData from './portrait-masks.json';
import blankData from './portrait-blank.json';
import zoneData from './portrait-zones.json';
import { asset } from './asset';
import { latestSourceId } from './latest-season';
import { players, seasons } from './game';
import type { Player, Tier } from './game';

// Chân dung không nền (ảnh playersAction của FC Online, 112×112 WebP trong suốt) theo mã cầu thủ — dựng bởi scripts/portraits/
// (khớp ảnh thẻ với chân dung cùng mùa, thiếu thì lấy ảnh của chính cầu thủ ở mùa khác). Thẻ không có trong bảng: dùng ảnh thẻ như cũ.
// persons: mọi miniface của một cầu thủ ('tên|quốc tịch' → spid, mùa mới trước) để người chơi tự chọn; seasons: mã mùa → mùa trong game.
type Data = { cards: Record<string, string>; persons?: Record<string, string[]>; seasons?: Record<string, string> };
const { cards, persons = {}, seasons: codes = {} } = data as Data;
// Miniface tùy chọn người dùng gửi (minifaces-custom.json, ảnh ở portraits/custom/<mã>.webp): thêm vào đầu danh sách chọn của cầu thủ đó.
// file: tên ảnh khác mã (sửa ảnh đã phát hành thì đổi tên -v2 cho người chơi khỏi thấy ảnh cũ trong bộ nhớ đệm; mã giữ nguyên vì đã lưu trong bản lưu).
// card: miniface riêng của một thẻ (thẻ riêng sự kiện Tạo thẻ, custom-cards.ts) — mặc định của đúng thẻ đó, chỉ chọn được ở thẻ đó,
// không vào danh sách chung của cầu thủ (các thẻ Nani khác không thấy).
const custom = (customData as { items: Record<string, { person: string; label: string; file?: string; card?: number }> }).items;
const customOf: Record<string, string[]> = {};
const cardCustom: Record<number, string> = {};
for (const [id, c] of Object.entries(custom)) if (c.card) cardCustom[c.card] = id; else (customOf[c.person] ??= []).push(id);
export const isCustomMiniface = (v: string) => Object.hasOwn(custom, v);
const url = (spid: string) => asset(isCustomMiniface(spid) ? `/assets/portraits/custom/${custom[spid].file ?? spid}.webp` : `/assets/portraits/${spid}.webp`);
// Thẻ NARUTO… (người dùng 2026-11-25 "lấy miniface tôi gửi làm miniface luôn"): có miniface người dùng gửi (minifaces-custom.json) cùng cầu thủ
// và cùng CLB trên thẻ (nhãn Barça ↔ Barcelona, Real Madrid) thì dùng làm miniface mặc định; không có thì chân dung mùa mới nhất của cùng cầu thủ.
const CUSTOM_LABEL_CLUB: Record<string, string> = { 'Barça': 'Barcelona', 'Real Madrid': 'Real Madrid' };
// MY: ảnh người dùng gửi 2026-12-06 cho 8 thẻ chưa có chân dung (my-<tên>, nhãn MY) — chỉ theo nhãn mùa, không theo nhãn CLB.
const CUSTOM_DEFAULT_TIERS: ReadonlySet<string> = new Set(['naruto', 'tkl', 'my', 'db', 'eternal', 'pxr', 'bluelock']);   // TKL: miniface người dùng gửi 2026-11-26
// ICON TM (2026-12-09, thẻ Messi / Cristiano Ronaldo ghép từ ảnh người dùng gửi, nhãn 'ICON TM'): như MY chỉ khớp nhãn mùa — thẻ ITM cũ có
// chân dung riêng nên KHÔNG lấy miniface theo nhãn CLB (Real Madrid…).
// PXR (2026-12-15, miniface độc quyền pxr-<tên> nhãn 'PXR', scripts/import-pxr-faces.py): chỉ khớp nhãn mùa như MY.
// BLUE LOCK (2026-12-23, miniface độc quyền bl-<tên> nhãn 'BL', scripts/import-bluelock-faces.py): chỉ khớp nhãn mùa như PXR.
const LABEL_ONLY_TIERS: ReadonlySet<string> = new Set(['my', 'eternal', 'bluelock', 'pxr']);
let playerById: Map<number, Player> | null = null;
export function customDefaultOf(playerId: number): string | undefined {
  if (cardCustom[playerId]) return cardCustom[playerId];
  playerById ??= new Map(players.map(p => [p.id, p]));
  const p = playerById.get(playerId);
  if (!p || !CUSTOM_DEFAULT_TIERS.has(p.tier)) return undefined;
  const own = customOf[personKey(p)] ?? [];
  return own.find(id => custom[id].label === seasons[p.tier]) ?? (LABEL_ONLY_TIERS.has(p.tier) ? undefined : own.find(id => CUSTOM_LABEL_CLUB[custom[id].label] === p.club));
}
export const portraitOf = (playerId: number): string | undefined => {
  const mine = customDefaultOf(playerId);
  if (mine) return url(mine);
  const src = cards[String(playerId)] ? playerId : latestSourceId(playerId, id => !!cards[String(id)]);
  const spid = src === null ? undefined : cards[String(src)];
  return spid ? url(spid) : undefined;
};

// Miniface người chơi chọn (bản lưu `minifaces`): App gọi setMinifaces mỗi lần vẽ để mọi chỗ hiện ảnh mặt dùng cùng lựa chọn.
let chosen: Record<string, string> = {};
export const setMinifaces = (m: Record<string, string> | undefined) => { chosen = m ?? {}; };
export const personKey = (p: Pick<Player, 'name' | 'nation'>) => `${p.name}|${p.nation ?? ''}`;
export type MinifaceOption = { value: string; src: string; label: string };
// Lựa chọn miniface của cầu thủ: các chân dung (cùng người, mọi mùa trong kho) + ảnh thẻ. 'default' = ảnh tự gán cho thẻ.
export function minifaceOptions(p: Pick<Player, 'id' | 'name' | 'nation' | 'cardFace' | 'image'>): MinifaceOption[] {
  const own = cards[String(p.id)], list = [...(cardCustom[p.id] ? [cardCustom[p.id]] : []), ...(customOf[personKey(p)] ?? []), ...(persons[personKey(p)] ?? (own ? [own] : []))];
  const label = (spid: string) => { if (isCustomMiniface(spid)) return custom[spid].label; const tier = codes[spid.slice(0, 3)] as Tier | undefined; return tier ? seasons[tier] ?? tier : `Mùa ${spid.slice(0, 3)}`; };
  return [...list.map(spid => ({ value: spid, src: url(spid), label: label(spid) })), { value: 'card', src: p.cardFace || p.image || asset('/assets/silhouette.svg'), label: 'Ảnh thẻ' }];
}

// Ảnh mặt cầu thủ trên sân / trên dòng danh sách: miniface người chơi chọn → chân dung tự gán → ảnh thẻ (cắt vào đầu – vai như cũ).
// portrait = true → CSS hiện nguyên ảnh không nền, bỏ hộp nền.
// Bảng miniface của người khác (chủ đội hình khi xem BXH / đối thủ GLXH, máy chủ gửi kèm): chỉ giữ mục hợp lệ.
export type Faces = Record<string, string>;
export function cleanFaces(raw: unknown): Faces | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const out: Faces = {};
  for (const [k, v] of Object.entries(raw).slice(0, 200)) if (k.length <= 80 && typeof v === 'string' && (v === 'card' || /^\d{9}$/.test(v) || (v.length <= 40 && /^[a-z0-9]+(-[a-z0-9]+)+$/.test(v)))) out[k] = v;
  return out;
}

// faces: bảng miniface của chủ đội hình (xem đội người khác); không có thì dùng lựa chọn của người chơi đang xem.
export function faceOf(p: Pick<Player, 'id' | 'name' | 'nation' | 'cardFace' | 'image'>, faces?: Faces): { src: string; portrait: boolean } {
  const pick = (faces ?? chosen)[personKey(p)];
  const card = { src: p.cardFace || p.image || asset('/assets/silhouette.svg'), portrait: false };
  if (pick === 'card') return card;
  if (pick && (persons[personKey(p)]?.includes(pick) || customOf[personKey(p)]?.includes(pick) || cards[String(p.id)] === pick || cardCustom[p.id] === pick)) return { src: url(pick), portrait: true };
  const portrait = portraitOf(p.id);
  return portrait ? { src: portrait, portrait: true } : card;
}
// Thay người trên ảnh thẻ theo miniface đã chọn (card-swap.ts). Hình người cũ trên thẻ lấy từ:
//  - chân dung tự gán cùng mùa (đúng ảnh in trên thẻ), đặt theo vị trí của mùa (portrait-frames.json) → old;
//  - không có: mặt nạ người tách sẵn của thẻ (portrait-masks.json, ảnh portraits/masks/<id>.webp) → mask, kèm ô đặt miniface riêng.
// tf: ô đặt miniface mới [cạnh / cao, x / rộng, y / cao].
const frameTf = (frameData as { tiers: Record<string, number[]> }).tiers;
const maskTf = (maskData as { cards: Record<string, number[]> }).cards;
// blank: khung trống của mùa (portrait-blank.json, ảnh portraits/blank/<mùa>.webp) — thay cả vùng người bằng nền thật, miniface đặt theo
// box [cạnh / cao, tâm x / rộng, đáy y / cao] và chỉ hiện trong vùng alpha của khung (không đè thông tin, không tràn viền).
// file: tên ảnh khi đã làm lại khung (vd. ty26-v2 — đổi tên để khỏi dính ảnh cũ trong cache), mặc định = tên mùa.
const blankOf = (blankData as { tiers: Record<string, { box: number[]; file?: string }> }).tiers;
// zone: vùng an toàn của mùa (portrait-zones.json) — không xoá / đặt miniface lên thông tin in trên thẻ, không tràn viền.
const zoneOf = (zoneData as { tiers: Record<string, { level: number[]; info: number[]; cut: number; inset: number }> }).tiers;
const NO_CARD_SWAP = new Set<string>(['tsubasa', 'naruto', 'tkl', 'ml', 'db']); // NARUTO / DB: thẻ vẽ chung nhân vật anime, không đổi miniface
export type CardSwap = { key: string; old?: string; mask?: string; blank?: string; box?: [number, number, number]; zone?: { level: number[]; info: number[]; cut: number; inset: number }; next: string; tf: [number, number, number]; soft: boolean };
export function cardSwapOf(p: Pick<Player, 'id' | 'name' | 'nation' | 'tier' | 'cardFace'>): CardSwap | null {
  const key = personKey(p), pick = chosen[key], own = cards[String(p.id)];
  // Mùa không đổi người trên thẻ (người dùng muốn giữ nguyên ảnh thẻ, 2026-11-16): miniface vẫn đổi ở sân / danh sách.
  if (NO_CARD_SWAP.has(p.tier)) return null;
  // Thẻ riêng (có miniface riêng): ảnh thẻ dựng sẵn theo ảnh người chơi gửi, không đổi người trên thẻ.
  if (cardCustom[p.id]) return null;
  if (!pick || pick === 'card' || !p.cardFace) return null;
  if (!(persons[key]?.includes(pick) || customOf[key]?.includes(pick) || own === pick)) return null;
  const tf = frameTf[p.tier], sameSeason = !!own && !!tf && codes[own.slice(0, 3)] === p.tier;
  const base = { key: `${p.id}|${pick}`, next: url(pick), soft: isCustomMiniface(pick), zone: zoneOf[p.tier] };
  if (sameSeason && pick === own) return null;
  const b = blankOf[p.tier];
  if (b) return { ...base, blank: asset(`/assets/portraits/blank/${b.file ?? p.tier}.webp`), box: [b.box[0], b.box[1], b.box[2]], tf: [0, 0, 0] };
  if (sameSeason) return { ...base, old: url(own), tf: [tf[0], tf[1], tf[2]] };
  const m = maskTf[String(p.id)];
  return m ? { ...base, mask: asset(`/assets/portraits/masks/${p.id}.webp`), tf: [m[0], m[1], m[2]] } : null;
}
