// Gói quà BXH NGÀY sự kiện Đường chuyền siêu sao (dcsst-*), theo bảng người dùng gửi 2026-12-04 (bảng 2: mỗi hạng 4 quà).
// Quà 1:
// top 1 → 6: Gói EL 135+ / 134+ / 133+ / 132+ / 131+ / 130+, top 7: Gói EL All, top 8: Gói IP 135+ (+7), top 9 và 10: Gói IP 134+ (+7).
// Quà 3: Gói 26TY Chỉ định 5 / 10 / 15 / 20 / 25 / 30 (+12) cho top 1 → 6, Chỉ định 5 / 10 / 15 / 20 (+11) cho top 7 → 10.
//   Mùa 26TY chỉ có 23 thẻ nên Chỉ định 25 và 30 = chọn trong cả 23 thẻ (vẫn giữ tên theo bảng).
//   Người dùng 2026-12-04 đổi: top 5 → Gói 26TY All (+12) (dcsst-ty26-all-12), top 6 → Gói 26TY Chỉ định 4 (+11) (dcsst-ty26-c4-11); máy chủ 202612040022_fco_dcss_rank_ty26.sql.
//   Gói Chỉ định 25 / 30 (+12) không còn là quà nhưng VẪN GIỮ trong packs.json (bước chặn của 202612040019_fco_dcss_rank.sql đếm cả hai).
// Quà 2 (người dùng gửi lại đủ cột 2026-12-04): Gói TKL Chỉ định 1 / 2 / 3 / 4 / 5 (+13) cho top 1 → 5, Gói TKL All (+13) cho top 6 → 10.
//   Top 5 lúc đầu là Chỉ định 1 như bảng; người dùng 2026-12-04 đổi sang Chỉ định 5 (+13) (TKL có 5 thẻ → tự chọn 1 trong cả 5; khác TKL All là mở ngẫu nhiên).
// Quà 4 là BP, không cần gói.
// BXH TỔNG (bảng người dùng gửi 2026-12-04), top n (n = 1 … 10): Gói EL Chỉ định n, Gói Naruto Chỉ định n (+8), Gói TSUBASA Chỉ định n (+11), BP (10000B … 1000B).
//   npx tsx scripts/dcss-rank-packs.mts            xem thử
//   npx tsx scripts/dcss-rank-packs.mts --write    ghi src/packs.json (thay gói dcsst-* cũ) + ghép ảnh còn thiếu (--art: ghép lại hết)
// Giá gói = giá trị trung bình thẻ mở ra × 0,078, làm tròn 3 chữ số (như các gói quà sự kiện khác). Tỷ lệ: luật gói sự kiện chung (như vqt-* / ctpt-*).
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
const mod = (f: string) => import(pathToFileURL(join(process.cwd(), 'src', f)).href);
const { customPack, packOdds, fixedLevel, ovr, isMilestonePack, isBilacPrizePack } = await mod('game.ts');
const { marketQuote } = await mod('market.ts');
const { packError } = await mod('admin/pack-rules.ts');
const WRITE = process.argv.includes('--write'), ART = process.argv.includes('--art');
const S = { el: ['EL', 'ETERNAL LEGENDS'], prime: ['IP', 'INFINITE PRIME'], ty26: ['26TY', '26 TEAM OF THE YEAR'], tkl: ['TKL', 'THREE KINGDOMS LEGEND'], naruto: ['NARUTO', 'NARUTO SHIPPUDEN'], tsubasa: ['TSUBASA', 'CAPTAIN TSUBASA'] } as const;
type D = { id: string; season: keyof typeof S; min?: number; choose?: number; lv: number; top: string; board?: 'tổng' };
const defs: D[] = [
  ...[135, 134, 133, 132, 131, 130].map((min, i): D => ({ id: `dcsst-el${min}`, season: 'el', min, lv: 1, top: `Top ${i + 1}` })),
  { id: 'dcsst-el-all', season: 'el', lv: 1, top: 'Top 7' },
  { id: 'dcsst-ip135-7', season: 'prime', min: 135, lv: 7, top: 'Top 8' },
  { id: 'dcsst-ip134-7', season: 'prime', min: 134, lv: 7, top: 'Top 9–10' },
  ...[5, 10, 15, 20, 25, 30].map((choose, i): D => ({ id: `dcsst-ty26-c${choose}-12`, season: 'ty26', choose, lv: 12, top: choose > 20 ? 'Top ' + (i + 1) + ' (cũ, không còn dùng)' : `Top ${i + 1}` })),
  { id: 'dcsst-ty26-all-12', season: 'ty26', lv: 12, top: 'Top 5' },
  { id: 'dcsst-ty26-c4-11', season: 'ty26', choose: 4, lv: 11, top: 'Top 6' },
  ...[5, 10, 15, 20].map((choose, i): D => ({ id: `dcsst-ty26-c${choose}-11`, season: 'ty26', choose, lv: 11, top: `Top ${i + 7}` })),
  ...[1, 2, 3, 4, 5].map((choose): D => ({ id: `dcsst-tkl-c${choose}-13`, season: 'tkl', choose, lv: 13, top: `Top ${choose}` })),
  { id: 'dcsst-tkl-all-13', season: 'tkl', lv: 13, top: 'Top 6–10' },
  ...Array.from({ length: 10 }, (_, i) => i + 1).flatMap((n): D[] => [
    { id: `dcsst-el-c${n}`, season: 'el', choose: n, lv: 1, top: `Top ${n}`, board: 'tổng' },
    { id: `dcsst-naruto-c${n}-8`, season: 'naruto', choose: n, lv: 8, top: `Top ${n}`, board: 'tổng' },
    { id: `dcsst-tsu-c${n}-11`, season: 'tsubasa', choose: n, lv: 11, top: `Top ${n}`, board: 'tổng' },
  ]),
];
const round3 = (v: number) => { if (v <= 0) return 0; const step = 10 ** Math.max(0, Math.floor(Math.log10(v)) - 2); return Math.round(v / step) * step; };
const out: any[] = [], art: string[][] = [];
for (const d of defs) {
  const [short, title] = S[d.season], lv = d.lv > 1 ? ` (+${d.lv})` : '', board = d.board ?? 'ngày';
  const entry: any = d.choose
    ? { id: d.id, name: `${short} chỉ định ${d.choose}${lv}`, short: 'CHỈ ĐỊNH', title, seasons: [d.season], minOvr: null, topPrice: d.choose, levels: [d.lv, d.lv], price: 0,
        description: `Gói chỉ định ${short}: tự chọn 1 trong ${d.choose} cầu thủ giá cao nhất, thẻ +${d.lv}. Quà ${d.top} BXH ${board} sự kiện Đường chuyền siêu sao.`,
        range: '', back: `/assets/custom/${d.id}-back.webp`, published: true, eventOnly: true, choose: true }
    : { id: d.id, name: `${short} ${d.min ? `${d.min}+` : 'All'}${lv}`, short, title, seasons: [d.season], minOvr: d.min ?? null, topPrice: null, levels: [d.lv, d.lv], price: 0,
        description: `Gói ${short}${d.min ? `, cầu thủ ${title} OVR từ ${d.min}` : `, mọi cầu thủ ${title}`}${d.lv > 1 ? `, thẻ +${d.lv}` : ''}. Quà ${d.top} BXH ngày sự kiện Đường chuyền siêu sao.`,
        range: '', back: d.min ? `/assets/custom/${d.id}-back.webp` : null, published: true, eventOnly: true };
  const pack = customPack(entry);
  if (isMilestonePack(pack) || isBilacPrizePack(pack)) throw new Error('luat ' + d.id);
  const { pool, levels } = packOdds(pack);
  if (!pool.length) throw new Error('rong ' + d.id);
  if (d.board && d.choose && pool.length !== d.choose) throw new Error(`${d.id}: can ${d.choose} cau thu, co ${pool.length}`);
  let ev = 0;
  for (const { player, chance } of pool) for (const level of levels) ev += chance * level.chance * (marketQuote({ playerId: player.id, level: fixedLevel(pack, player) ?? level.level }).price ?? 0);
  const all = pool.map((r: any) => ovr({ playerId: r.player.id, level: d.lv }));
  entry.range = `${Math.min(...all)}–${Math.max(...all)}`;
  entry.price = round3(ev * .078);
  const err = packError(entry);
  if (err) throw new Error(`${d.id}: ${err}`);
  out.push(entry);
  if (entry.back) art.push(['--id', d.id, '--title', title, '--seasons', d.season, ...(d.choose ? ['--draft', String(d.choose)] : ['--min-ovr', String(d.min)])]);
  console.log(`${entry.id.padEnd(19)} ${entry.name.padEnd(24)} ${d.top.padEnd(9)} n=${String(pool.length).padStart(3)} OVR ${entry.range} EV ${String(Math.round(ev / 1e6)).padStart(7)}tr  gia ${entry.price.toLocaleString('vi-VN').padStart(15)}  ${pool.map((r: any) => r.player.name).slice(0, 6).join(', ')}${pool.length > 6 ? ', …' : ''}`);
}
if (WRITE) {
  const file = join(process.cwd(), 'src', 'packs.json');
  const data = JSON.parse(readFileSync(file, 'utf8'));
  data.packs = [...data.packs.filter((p: any) => !p.id.startsWith('dcsst-')), ...out];
  writeFileSync(file, JSON.stringify(data, null, 2) + '\n', 'utf8');
  console.log('da ghi', out.length, 'goi dcsst-* vao src/packs.json');
  let made = 0;
  for (const args of art) {
    if (!ART && existsSync(`public/assets/custom/${args[1]}-back.webp`)) continue;
    execFileSync('python', ['scripts/compose-pack.py', ...args], { stdio: ['ignore', 'ignore', 'inherit'] });
    made++;
  }
  console.log('da ghep', made, 'anh /', art.length);
}