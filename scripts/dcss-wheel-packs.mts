// Gói quà VÒNG QUAY ĐẶC BIỆT, sự kiện Đường chuyền siêu sao (dcssw-*), theo bảng "Thông tin quà tại Vòng Quay Đặc Biệt" người dùng gửi 2026-12-04
// (10 ô: 9 gói + 20 FC, "nhận ngẫu nhiên 1 phần quà"). Bảng KHÔNG ghi tỷ lệ: trọng số do TÔI ĐẶT (WEIGHTS bên dưới), chờ người dùng chốt.
//   npx tsx scripts/dcss-wheel-packs.mts            xem thử (giá trị trung bình từng ô, tỷ lệ, giá trị TB mỗi lượt quay)
//   npx tsx scripts/dcss-wheel-packs.mts --write    ghi src/packs.json (thay gói dcssw-* cũ) + ghép ảnh còn thiếu (--art: ghép lại hết)
// Giá gói = giá trị trung bình thẻ mở ra × 0,078, làm tròn 3 chữ số (như gói quà sự kiện khác). Tỷ lệ mở gói: luật gói sự kiện chung (như dcssq-*).
// Thứ tự ô = thứ tự bảng quà = src/dcss-wheel.ts DCSS_WHEEL = bảng public.fco_dcss_wheel (202612040006_fco_dcss_wheel.sql) — tests/dcss.test.ts so khớp.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
const mod = (f: string) => import(pathToFileURL(join(process.cwd(), 'src', f)).href);
const { customPack, packOdds, fixedLevel, ovr, isMilestonePack, isBilacPrizePack } = await mod('game.ts');
const { marketQuote } = await mod('market.ts');
const { packError } = await mod('admin/pack-rules.ts');
const WRITE = process.argv.includes('--write'), ART = process.argv.includes('--art');
const END = ' Quà Vòng Quay Đặc Biệt sự kiện Đường chuyền siêu sao.';
const SHORT: Record<string, string> = { le: 'LE', wb: 'WB', bdo: 'BDO', bld: 'BLD', cc: 'CC', gru: 'GRU', cu: 'CU', ep24: '24EP', uc: 'UC', spt: 'SPT', ptg: 'PTG', up26: '26UP', hr25: '25HR' };
const pk = (id: string, seasons: string[], minOvr: number | null, levels: [number, number]) => {
  const names = seasons.map(t => SHORT[t]).join(', ');
  const lv = levels[0] === levels[1] ? `(+${levels[0]})` : `(${levels[0]}~${levels[1]})`;
  const one = seasons.length === 1;
  return { id, name: `${names} ${minOvr ? `${minOvr}+` : 'All'} ${lv}`, short: one ? SHORT[seasons[0]] : 'MULTI', title: one ? SHORT[seasons[0]] : 'MULTI CLASS', seasons, minOvr, topPrice: null, levels, price: 0,
    description: `Gói ${one ? '' : 'hỗn hợp '}${seasons.map(t => SHORT[t]).join(' · ')}, ${minOvr ? `cầu thủ OVR từ ${minOvr}` : 'mọi cầu thủ'}, thẻ ${levels[0] === levels[1] ? `+${levels[0]}` : `+${levels[0]} đến +${levels[1]}`}.${END}`,
    range: '', back: one ? null : `/assets/custom/${id}-back.webp`, published: true, eventOnly: true };
};
// [ô, phần quà] theo đúng thứ tự bảng người dùng gửi.
const SLOTS: ({ fc: number } | ReturnType<typeof pk>)[] = [
  pk('dcssw-lwbb-114-8', ['le', 'wb', 'bdo', 'bld'], 114, [8, 8]),
  pk('dcssw-cc-all-11', ['cc'], null, [11, 11]),
  pk('dcssw-gce-111-9', ['gru', 'cu', 'ep24'], 111, [9, 9]),
  pk('dcssw-usp-122-5', ['uc', 'spt', 'ptg'], 122, [5, 5]),
  pk('dcssw-uu-117-6', ['up26', 'uc'], 117, [6, 6]),
  { fc: 20 },
  pk('dcssw-bbgc-110-8', ['bdo', 'bld', 'gru', 'cu'], 110, [8, 8]),
  pk('dcssw-wbbhg-109-78', ['wb', 'bld', 'bdo', 'hr25', 'gru'], 109, [7, 8]),
  pk('dcssw-bbgc-107-8', ['bdo', 'bld', 'gru', 'cu'], 107, [8, 8]),
  pk('dcssw-uu-118-5', ['up26', 'uc'], 118, [5, 5]),
];
// Tỷ lệ (TÔI ĐẶT): trọng số ∝ (V0 / giá trị ô)^ALPHA — ô càng đắt càng khó trúng; FC tính FC_BP BP mỗi FC (như scripts/dcss-odds.py). Tổng = 10.000 (phần vạn).
const V0 = 300e6, ALPHA = 0.8, FC_BP = 6_000_000, SCALE = 10_000;
const round3 = (v: number) => { if (v <= 0) return 0; const step = 10 ** Math.max(0, Math.floor(Math.log10(v)) - 2); return Math.round(v / step) * step; };
const values: number[] = [], packs: any[] = [], art: string[][] = [];
for (const s of SLOTS) {
  if ('fc' in s) { values.push(s.fc * FC_BP); continue; }
  const pack = customPack(s);
  if (isMilestonePack(pack) || isBilacPrizePack(pack)) throw new Error('luat ' + s.id);
  const { pool, levels } = packOdds(pack);
  if (!pool.length) throw new Error('rong ' + s.id);
  let ev = 0;
  for (const { player, chance } of pool) for (const level of levels) ev += chance * level.chance * (marketQuote({ playerId: player.id, level: fixedLevel(pack, player) ?? level.level }).price ?? 0);
  const lo = levels[0].level, hi = levels[levels.length - 1].level;
  s.range = `${Math.min(...pool.map((r: any) => ovr({ playerId: r.player.id, level: fixedLevel(pack, r.player) ?? lo })))}–${Math.max(...pool.map((r: any) => ovr({ playerId: r.player.id, level: fixedLevel(pack, r.player) ?? hi })))}`;
  s.price = round3(ev * .078);
  const err = packError(s);
  if (err) throw new Error(`${s.id}: ${err}`);
  values.push(ev); packs.push(s);
  if (s.back) art.push(['--id', s.id, '--title', s.title, '--seasons', s.seasons.join(','), ...(s.minOvr ? ['--min-ovr', String(s.minOvr)] : [])]);
}
const raw = values.map(v => (V0 / v) ** ALPHA);
const weights = raw.map(r => Math.max(1, Math.round(SCALE * r / raw.reduce((a, b) => a + b, 0))));
weights[weights.indexOf(Math.max(...weights))] += SCALE - weights.reduce((a, b) => a + b, 0);
SLOTS.forEach((s, i) => console.log(`${String(i + 1).padStart(2)} ${('fc' in s ? `${s.fc} FC` : s.name).padEnd(36)} ${'fc' in s ? '' : `OVR ${s.range}`.padEnd(12)} gia tri ${String(Math.round(values[i] / 1e6)).padStart(7)}tr  ty le ${(weights[i] / 100).toFixed(2).padStart(6)}%`));
const ev = values.reduce((a, v, i) => a + v * weights[i] / SCALE, 0);
console.log(`gia tri TB moi luot quay ${Math.round(ev / 1e6)}tr BP · FC TB ${(20 * weights[5] / SCALE).toFixed(2)} FC / luot quay`);
console.log('WEIGHTS', JSON.stringify(weights));
if (WRITE) {
  const file = join(process.cwd(), 'src', 'packs.json');
  const data = JSON.parse(readFileSync(file, 'utf8'));
  data.packs = [...data.packs.filter((p: any) => !p.id.startsWith('dcssw-')), ...packs];
  writeFileSync(file, JSON.stringify(data, null, 2) + '\n', 'utf8');
  const ts = `// Vòng Quay Đặc Biệt (sự kiện Đường chuyền siêu sao) — SINH BỞI scripts/dcss-wheel-packs.mts, đừng sửa tay.
// 10 ô theo bảng quà người dùng gửi 2026-12-04 (thứ tự ô trên vòng quay theo chiều kim đồng hồ từ kim chỉ). weight = phần vạn — TÔI ĐẶT (bảng không ghi tỷ lệ).
// Máy chủ: bảng public.fco_dcss_wheel (202612040006_fco_dcss_wheel.sql) ghi cùng số — tests/dcss.test.ts so khớp.
export type DcssWheelReward = { pack: string } | { fc: number };
export const DCSS_WHEEL: readonly { reward: DcssWheelReward; weight: number }[] = [
${SLOTS.map((s, i) => `  { reward: ${'fc' in s ? `{ fc: ${s.fc} }` : `{ pack: '${s.id}' }`}, weight: ${weights[i]} },`).join('\n')}
];
// Luật nhận lượt quay (bảng "Quy đổi lượt quay" người dùng gửi): mỗi 5 lượt chơi trả FC mở 1 mốc (5 … 50), mốc 50 tặng thêm 1 lượt → tối đa 11 lượt cả sự kiện.
export const DCSS_WHEEL_RULES = { step: 5, goals: [5, 10, 15, 20, 25, 30, 35, 40, 45, 50], bonusAt: 50, counts: [1, 5, 11] } as const;
export const dcssWheelTickets = (goal: number) => goal === DCSS_WHEEL_RULES.bonusAt ? 2 : 1;
`;
  writeFileSync(join(process.cwd(), 'src', 'dcss-wheel.ts'), ts, 'utf8');
  console.log('da ghi', packs.length, 'goi dcssw-* + src/dcss-wheel.ts');
  let made = 0;
  for (const args of art) {
    if (!ART && existsSync(`public/assets/custom/${args[1]}-back.webp`)) continue;
    execFileSync('python', ['scripts/compose-pack.py', ...args], { stdio: ['ignore', 'ignore', 'inherit'] });
    made++;
  }
  console.log('da ghep', made, 'anh /', art.length);
}