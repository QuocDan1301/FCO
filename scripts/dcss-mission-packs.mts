// Gói quà Thẻ nhiệm vụ của Bảng chiến thuật, sự kiện Đường chuyền siêu sao (dcssq-*), theo bảng luật người dùng gửi 2026-12-04:
//   chơi đủ 15 lượt → Gói CU, UT All (+10) · 25 lượt → Gói CU, UT 109+ (+10) · 30 lượt → Gói E. Hazard các mùa & Gói S. Gerrard các mùa.
// Bảng không ghi cấp của 2 gói Hazard / Gerrard: TÔI TẠM ĐẶT +10 như 2 gói kia (thẻ EL / ICON TM chỉ có +1 nên giữ +1) — chờ người dùng chốt.
//   npx tsx scripts/dcss-mission-packs.mts            xem thử
//   npx tsx scripts/dcss-mission-packs.mts --write    ghi src/packs.json (thay gói dcssq-* cũ) + ghép ảnh còn thiếu (--art: ghép lại hết)
// Giá gói = giá trị trung bình thẻ mở ra × 0,078, làm tròn 3 chữ số (như gói quà sự kiện khác). Tỷ lệ: luật gói sự kiện chung.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
const mod = (f: string) => import(pathToFileURL(join(process.cwd(), 'src', f)).href);
const { customPack, packOdds, fixedLevel, ovr, players, TIERS, isMilestonePack, isBilacPrizePack } = await mod('game.ts');
const { marketQuote } = await mod('market.ts');
const { packError } = await mod('admin/pack-rules.ts');
const WRITE = process.argv.includes('--write'), ART = process.argv.includes('--art');
const ONE_LEVEL = { el: 1, eternal: 1 };
const seasonsOf = (name: string) => TIERS.filter((t: string) => players.some((p: any) => p.tier === t && p.name === name));
const NEED = { 'dcssq-cuut-all-10': 15, 'dcssq-cuut-109-10': 25, 'dcssq-hazard-10': 30, 'dcssq-gerrard-10': 30 } as Record<string, number>;
const entries: any[] = [
  { id: 'dcssq-cuut-all-10', name: 'CU, UT All (+10)', short: 'MULTI', title: 'MULTI CLASS', seasons: ['cu', 'ut'], minOvr: null, topPrice: null, levels: [10, 10], price: 0,
    description: 'Gói hỗn hợp CU · UT, mọi cầu thủ, thẻ +10. Quà Thẻ nhiệm vụ (chơi đủ 15 lượt) sự kiện Đường chuyền siêu sao.', range: '', back: '/assets/custom/dcssq-cuut-all-10-back.webp', published: true, eventOnly: true },
  { id: 'dcssq-cuut-109-10', name: 'CU, UT 109+ (+10)', short: 'MULTI', title: 'MULTI CLASS', seasons: ['cu', 'ut'], minOvr: 109, topPrice: null, levels: [10, 10], price: 0,
    description: 'Gói hỗn hợp CU · UT, cầu thủ OVR từ 109, thẻ +10. Quà Thẻ nhiệm vụ (chơi đủ 25 lượt) sự kiện Đường chuyền siêu sao.', range: '', back: '/assets/custom/dcssq-cuut-109-10-back.webp', published: true, eventOnly: true },
  ...([['dcssq-hazard-10', 'E. Hazard'], ['dcssq-gerrard-10', 'S. Gerrard']] as const).map(([id, name]) => ({
    id, name: `${name} các mùa (+10)`, short: name.toUpperCase(), title: name.toUpperCase(), seasons: seasonsOf(name), minOvr: null, topPrice: null, levels: [10, 10], price: 0,
    seasonLevels: Object.fromEntries(seasonsOf(name).filter((t: string) => t in ONE_LEVEL).map((t: string) => [t, 1])), names: [name],
    description: `Gói ${name}: 1 thẻ ${name} của một mùa bất kỳ, thẻ +10 (EL / ICON TM +1). Quà Thẻ nhiệm vụ (chơi đủ 30 lượt) sự kiện Đường chuyền siêu sao.`, range: '', back: null, published: true, eventOnly: true })),
];
const round3 = (v: number) => { if (v <= 0) return 0; const step = 10 ** Math.max(0, Math.floor(Math.log10(v)) - 2); return Math.round(v / step) * step; };
const out: any[] = [], art: string[][] = [];
for (const entry of entries) {
  const pack = customPack(entry);
  if (isMilestonePack(pack) || isBilacPrizePack(pack)) throw new Error('luat ' + entry.id);
  const { pool, levels } = packOdds(pack);
  if (!pool.length) throw new Error('rong ' + entry.id);
  if (entry.names && pool.some((r: any) => !entry.names.includes(r.player.name))) throw new Error('sai ten ' + entry.id);
  let ev = 0;
  for (const { player, chance } of pool) for (const level of levels) ev += chance * level.chance * (marketQuote({ playerId: player.id, level: fixedLevel(pack, player) ?? level.level }).price ?? 0);
  const all = pool.map((r: any) => ovr({ playerId: r.player.id, level: fixedLevel(pack, r.player) ?? 10 }));
  entry.range = `${Math.min(...all)}–${Math.max(...all)}`;
  entry.price = round3(ev * .078);
  const err = packError(entry);
  if (err) throw new Error(`${entry.id}: ${err}`);
  out.push(entry);
  if (entry.back) art.push(['--id', entry.id, '--title', entry.title, '--seasons', entry.seasons.join(','), ...(entry.minOvr ? ['--min-ovr', String(entry.minOvr)] : [])]);
  console.log(`${entry.id.padEnd(18)} ${entry.name.padEnd(26)} ${String(NEED[entry.id]).padStart(2)} lượt  n=${String(pool.length).padStart(3)} OVR ${entry.range} EV ${String(Math.round(ev / 1e6)).padStart(8)}tr  gia ${entry.price.toLocaleString('vi-VN').padStart(16)}  ${pool.slice(0, 5).map((r: any) => `${r.player.tier}:${(r.chance * 100).toFixed(1)}%`).join(' ')}`);
}
if (WRITE) {
  const file = join(process.cwd(), 'src', 'packs.json');
  const data = JSON.parse(readFileSync(file, 'utf8'));
  data.packs = [...data.packs.filter((p: any) => !p.id.startsWith('dcssq-')), ...out];
  writeFileSync(file, JSON.stringify(data, null, 2) + '\n', 'utf8');
  console.log('da ghi', out.length, 'goi dcssq-* vao src/packs.json');
  let made = 0;
  for (const args of art) {
    if (!ART && existsSync(`public/assets/custom/${args[1]}-back.webp`)) continue;
    execFileSync('python', ['scripts/compose-pack.py', ...args], { stdio: ['ignore', 'ignore', 'inherit'] });
    made++;
  }
  console.log('da ghep', made, 'anh /', art.length);
}