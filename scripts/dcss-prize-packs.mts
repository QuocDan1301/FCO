// Gói "quà rác" (bảng quà 8 xu × 6 mức điểm) sự kiện Đường chuyền siêu sao — các gói dcss-* trong src/packs.json (không tính dcssm-* quà mốc, dcsst-* quà BXH).
// Người dùng (2026-12-04): "tăng tất cả các gói ở quà rác và mốc quà lên 2 mức thẻ, gấp đôi số bp" → cấp thẻ của gói = cấp ghi trong Tài liệu/quaracdcss.xlsx (BASE) + LEVEL_BONUS, trần +13.
// Số cuối trong mã gói (…-8, …-56) là cấp GỐC theo Excel, không đổi theo LEVEL_BONUS. Nếu sau này sửa thẳng Excel thành cấp mới: sửa BASE cho khớp và đặt LEVEL_BONUS = 0
// (cùng hằng trong scripts/build-dcss-prizes.py — script đó ghép ô Excel với gói theo tên đã cộng cấp).
//   npx tsx scripts/dcss-prize-packs.mts            xem thử
//   npx tsx scripts/dcss-prize-packs.mts --write    ghi src/packs.json (tên, mô tả, cấp, khoảng OVR, giá)
// Giá gói = giá trị trung bình thẻ mở ra × 0,078, làm tròn 3 chữ số. Chạy lại bao nhiêu lần cũng ra cùng kết quả (cấp tính từ BASE).
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
const mod = (f: string) => import(pathToFileURL(join(process.cwd(), 'src', f)).href);
const { customPack, packOdds, fixedLevel, ovr, isMilestonePack, isBilacPrizePack } = await mod('game.ts');
const { marketQuote } = await mod('market.ts');
const { packError, MAX_PACK_LEVEL } = await mod('admin/pack-rules.ts');
const WRITE = process.argv.includes('--write');
const LEVEL_BONUS = 2;
const BASE: Record<string, [number, number]> = {
  'dcss-top80-lwb-8': [8, 8], 'dcss-114-n7le-8': [8, 8], 'dcss-n7-all-8': [8, 8], 'dcss-top200-chr-11': [11, 11], 'dcss-top100-lwbbgc-8': [8, 8], 'dcss-le50-8': [8, 8],
  'dcss-122-usp-56': [5, 6], 'dcss-109-n7lw-8': [8, 8], 'dcss-wb30-8': [8, 8], 'dcss-top200-lwbbgc-8': [8, 8], 'dcss-top125-lwb-8': [8, 8], 'dcss-top325-lwbb-8': [8, 8],
  'dcss-107-n7lw-8': [8, 8], 'dcss-bdo20-8': [8, 8], 'dcss-105-mix-78': [7, 8], 'dcss-107-mix-78': [7, 8], 'dcss-bld20-9': [9, 9], 'dcss-118-dus-5': [5, 5],
  'dcss-108-lwb-8': [8, 8], 'dcss-gru30-9': [9, 9], 'dcss-117-dus-5': [5, 5], 'dcss-108-lwbbgc-8': [8, 8],
  // (ảnh dcss-112-bgc-9-back.webp là bản sao ảnh event-4-112.)
  // Hai ô trước đây dùng gói chung của sự kiện khác (event-4-112 "BLD, GRU, CU 112+ (+9)" và eternal "ICON The Moment"): tách thành gói riêng để cộng cấp mà không đụng gói chung.
  'dcss-112-bgc-9': [9, 9], 'dcss-icontm-all': [1, 1],
};
const END = ' Quà sự kiện Đường chuyền siêu sao.';
const NEW: any[] = [
  { id: 'dcss-112-bgc-9', name: 'BLD, GRU, CU 112+', short: 'MULTI', title: 'MULTI CLASS', seasons: ['bld', 'gru', 'cu'], minOvr: 112, topPrice: null, levels: [9, 9], price: 0,
    description: `Gói hỗn hợp BLD · GRU · CU, cầu thủ OVR từ 112, thẻ +9.${END}`, range: '', back: '/assets/custom/dcss-112-bgc-9-back.webp', published: true, eventOnly: true },
  { id: 'dcss-icontm-all', name: 'ICON TM All', short: 'ICON TM', title: 'THE MOMENT', seasons: ['eternal'], minOvr: null, topPrice: null, levels: [1, 1], price: 0,
    description: `Gói ICON TM, thẻ +1.${END}`, range: '', back: null, published: true, eventOnly: true },
];
const round3 = (v: number) => { if (v <= 0) return 0; const step = 10 ** Math.max(0, Math.floor(Math.log10(v)) - 2); return Math.round(v / step) * step; };
const lvName = ([a, b]: number[]) => b === 1 ? '' : a === b ? ` (+${b})` : ` (+${a}~+${b})`;
const lvText = ([a, b]: number[]) => a === b ? `thẻ +${b}` : `thẻ +${a} đến +${b}`;
const file = join(process.cwd(), 'src', 'packs.json');
const data = JSON.parse(readFileSync(file, 'utf8'));
const mine = (id: string) => id.startsWith('dcss-');
const have = new Set(data.packs.filter((p: any) => mine(p.id)).map((p: any) => p.id));
for (const id of have) if (!BASE[id as string]) throw new Error('goi dcss-* khong co trong BASE: ' + id);
for (const e of NEW) if (!have.has(e.id)) { const at = data.packs.reduce((last: number, p: any, i: number) => mine(p.id) ? i : last, -1); data.packs.splice(at + 1, 0, e); }
for (const entry of data.packs) {
  if (!mine(entry.id)) continue;
  const lv = BASE[entry.id].map(l => Math.min(MAX_PACK_LEVEL, l + LEVEL_BONUS));
  entry.levels = lv;
  entry.name = entry.name.replace(/\s*\(\+\d+(?:~\+\d+)?\)$/, '') + lvName(lv);
  if (!/thẻ \+\d+(?: đến \+\d+)?\./.test(entry.description)) throw new Error('mo ta la: ' + entry.id);
  entry.description = entry.description.replace(/thẻ \+\d+(?: đến \+\d+)?\./, `${lvText(lv)}.`);
  const pack = customPack(entry);
  if (isMilestonePack(pack) || !isBilacPrizePack(pack)) throw new Error('luat ' + entry.id);
  const { pool, levels } = packOdds(pack);
  if (!pool.length) throw new Error('rong ' + entry.id);
  let ev = 0;
  for (const { player, chance } of pool) for (const level of levels) ev += chance * level.chance * (marketQuote({ playerId: player.id, level: fixedLevel(pack, player) ?? level.level }).price ?? 0);
  const low = levels[0].level, high = levels[levels.length - 1].level;
  entry.range = `${Math.min(...pool.map((r: any) => ovr({ playerId: r.player.id, level: fixedLevel(pack, r.player) ?? low })))}–${Math.max(...pool.map((r: any) => ovr({ playerId: r.player.id, level: fixedLevel(pack, r.player) ?? high })))}`;
  const old = entry.price;
  entry.price = round3(ev * .078);
  const err = packError(entry);
  if (err) throw new Error(`${entry.id}: ${err}`);
  console.log(`${entry.id.padEnd(22)} ${entry.name.padEnd(48)} n=${String(pool.length).padStart(4)} OVR ${entry.range}  gia ${String(old.toLocaleString('vi-VN')).padStart(13)} -> ${entry.price.toLocaleString('vi-VN').padStart(15)}`);
}
if (WRITE) { writeFileSync(file, JSON.stringify(data, null, 2) + '\n', 'utf8'); console.log('da ghi', Object.keys(BASE).length, 'goi dcss-* vao src/packs.json'); }