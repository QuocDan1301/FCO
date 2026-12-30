// Gói quà Đua top sự kiện Thăng cấp đỉnh cao (tdt-*), theo bảng người dùng gửi (Desktop/duatop.xlsx, 2026-12-24): Top 1–10, thêm Top 11–15 theo tin nhắn 2026-12-30 (ghi thẳng vào JSON, chạy lại bước đọc Excel thì phải thêm lại), mỗi hạng
// Gói BLUE LOCK N+ / All + Gói MY Chỉ định N + Gói PXR Chỉ định N + BP, mọi thẻ +1 (bảng không ghi cấp). Như scripts/tcss-race-packs.mts.
//   python -I scripts/build-tcdc-race-rewards.py <file .xlsx>   đọc Excel → scripts/data/tcdc-race-rewards.json
//   npx tsx scripts/tcdc-race-packs.mts                          xem thử
//   npx tsx scripts/tcdc-race-packs.mts --write                  ghi src/packs.json (gói tdt-* đã có giữ nguyên giá và vị trí, gói mới chèn ngay sau) + ghép ảnh còn thiếu (--art: ghép lại hết)
//   npx tsx scripts/tcdc-race-packs.mts --sql <tên file>         in migration điền fco_tcdc_race_rewards ra supabase/migrations/<tên file> (không ghi đè)
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
const mod = (f: string) => import(pathToFileURL(join(process.cwd(), 'src', f)).href);
const { customPack, packOdds, fixedLevel, ovr, isMilestonePack, isBilacPrizePack, isRankPrizePack } = await mod('game.ts');
const { marketQuote } = await mod('market.ts');
const { packError } = await mod('admin/pack-rules.ts');
const WRITE = process.argv.includes('--write'), ART = process.argv.includes('--art');
const sqlAt = process.argv.indexOf('--sql'), SQL = sqlAt > 0 ? process.argv[sqlAt + 1] : '';
const S: Record<string, [string, string]> = { pxr: ['PXR', 'PHOENIX RISING'], my: ['MY', 'MYTHIC MY'], bluelock: ['BLUE LOCK', 'BLUE LOCK'] };
type P = { id: string; season: string; choose: number; min: number; lv: [number, number]; excel: string };
const table = JSON.parse(readFileSync(join(process.cwd(), 'scripts', 'data', 'tcdc-race-rewards.json'), 'utf8')) as { source: string; ranks: { rank: number; packs: P[]; bp: number }[] };
const defs = new Map<string, P & { ranks: number[] }>();
for (const r of table.ranks) for (const p of r.packs) {
  const d = defs.get(p.id) ?? { ...p, ranks: [] };
  d.ranks.push(r.rank); defs.set(p.id, d);
}
const round3 = (v: number) => { if (v <= 0) return 0; const step = 10 ** Math.max(0, Math.floor(Math.log10(v)) - 2); return Math.round(v / step) * step; };
const out: any[] = [], art: string[][] = [];
for (const [id, d] of defs) {
  if (!S[d.season]) throw new Error('mua la ' + d.season);
  const [short, title] = S[d.season];
  const lv = d.lv[1];
  const plus = lv > 1 ? ` (+${lv})` : '', end = `Quà Top ${d.ranks.length > 2 ? `${d.ranks[0]}–${d.ranks[d.ranks.length - 1]}` : d.ranks.join(', ')} Đua top sự kiện Thăng cấp đỉnh cao.`;
  const entry: any = { id, name: d.choose ? `${short} chỉ định ${d.choose}${plus}` : d.min ? `${short} ${d.min}+${plus}` : `${short} All${plus}`, short: d.choose ? 'CHỈ ĐỊNH' : 'BLUE', title, seasons: [d.season],
    minOvr: d.min || null, topPrice: d.choose || null, levels: d.lv, price: 0,
    description: d.choose ? `Gói chỉ định ${short}: tự chọn 1 trong ${d.choose} cầu thủ giá cao nhất, thẻ +${lv}. ${end}` : d.min ? `Gói ${short}, cầu thủ OVR từ ${d.min}, thẻ +${lv}. ${end}` : `Gói ${short}: 1 thẻ bất kỳ của mùa, thẻ +${lv}. ${end}`,
    range: '', back: `/assets/custom/${id}-back.webp`, published: true, eventOnly: true, ...(d.choose ? { choose: true } : {}) };
  const pack = customPack(entry);
  if (isMilestonePack(pack) || isBilacPrizePack(pack) || isRankPrizePack(pack)) throw new Error('luat ' + id);
  const { pool, levels } = packOdds(pack);
  if (!pool.length) throw new Error('rong ' + id);
  if (d.choose && pool.length !== d.choose) throw new Error(`${id}: ${pool.length} cau thu, can ${d.choose}`);
  let ev = 0;
  for (const { player, chance } of pool) for (const level of levels) ev += chance * level.chance * (marketQuote({ playerId: player.id, level: fixedLevel(pack, player) ?? level.level }).price ?? 0);
  entry.range = `${Math.min(...pool.map((r: any) => ovr({ playerId: r.player.id, level: fixedLevel(pack, r.player) ?? lv })))}–${Math.max(...pool.map((r: any) => ovr({ playerId: r.player.id, level: fixedLevel(pack, r.player) ?? lv })))}`;
  entry.price = Math.min(round3(ev * .078), 1e12);   // gói quà không bán nên giá chỉ để hiển thị; trang quản trị / máy chủ chỉ nhận tới 1.000 tỷ
  const err = packError(entry);
  if (err) throw new Error(`${id}: ${err}`);
  out.push(entry);
  art.push(['--id', id, '--title', title, '--seasons', d.season, ...(d.choose ? ['--draft', String(d.choose)] : d.min ? ['--min-ovr', String(d.min)] : [])]);
  console.log(`${id.padEnd(16)} ${entry.name.padEnd(24)} n=${String(pool.length).padStart(3)} OVR ${entry.range} EV ${String(Math.round(ev / 1e9)).padStart(8)} ty  gia ${entry.price.toLocaleString('vi-VN').padStart(19)}  top ${d.ranks.join(',')}`);
}
console.log(out.length, 'goi');
if (WRITE) {
  const file = join(process.cwd(), 'src', 'packs.json');
  const data = JSON.parse(readFileSync(file, 'utf8'));
  const fresh = new Map(out.map(p => [p.id, p])), kept = data.packs.filter((p: any) => !p.id.startsWith('tdt-') || fresh.has(p.id))
    .map((p: any) => { const n = fresh.get(p.id); if (!n) return p; fresh.delete(p.id); return { ...n, price: p.price }; });
  const last = kept.findLastIndex((p: any) => p.id.startsWith('tdt-'));
  kept.splice(last < 0 ? kept.length : last + 1, 0, ...fresh.values());
  data.packs = kept;
  writeFileSync(file, JSON.stringify(data, null, 2) + '\n', 'utf8');
  console.log('da ghi', out.length, 'goi tdt-* vao src/packs.json');
  let made = 0;
  for (const args of art) {
    if (!ART && existsSync(`public/assets/custom/${args[1]}-back.webp`)) continue;
    execFileSync('python', ['scripts/compose-pack.py', ...args], { stdio: ['ignore', 'ignore', 'inherit'] });
    made++;
  }
  console.log('da ghep', made, 'anh /', art.length);
}
if (SQL) {
  const path = join(process.cwd(), 'supabase', 'migrations', SQL);
  if (existsSync(path)) throw new Error('da co ' + SQL + ' (khong ghi de migration da dua)');
  const ids = [...defs.keys()];
  const fmt = (n: number) => n.toLocaleString('vi-VN');
  const L = ['begin;', '',
    `-- Quà Đua top Thăng cấp đỉnh cao (người dùng 2026-12-24: "Thêm bxh đua top sự kiện giống với sự kiện trước, quà top lấy lại Desktop/${table.source}").`,
    '-- Chạy SAU 202612240027_fco_tcdc_race.sql, TRƯỚC giờ chốt Đợt 1 (23h 28/12/2026 giờ VN). Chạy lại được. Quà dùng chung cho cả 2 đợt.',
    '-- · Mỗi hạng: Gói BLUE LOCK N+ / All + Gói MY Chỉ định N + Gói PXR Chỉ định N + BP, đúng bảng Excel, thẻ +1. "<N>B" = N tỷ BP.',
    '-- · Gói mới tdt-* (src/packs.json, scripts/tcdc-race-packs.mts). Quà gửi vào "Quà từ Admin" lúc chốt (fco_tcdc_race_tick).',
    '-- CẦN: đưa bản game có gói mới lên → Quản trị FC → Đồng bộ dữ liệu, rồi mới chạy file này.', '',
    'do $$', 'declare missing text;', 'begin',
    `  select string_agg(p, ', ') into missing from unnest(array[${ids.map(i => `'${i}'`).join(', ')}]::text[]) p`,
    '    where not exists (select 1 from public.fco_cat_packs c where c.id = p);',
    "  if missing is not null then raise exception 'Chưa có gói % trên máy chủ: đưa bản game mới lên → Quản trị FC → Đồng bộ dữ liệu, rồi chạy lại migration này.', missing; end if;",
    'end $$;', '',
    'insert into public.fco_tcdc_race_rewards (rank, rewards, note) values'];
  table.ranks.forEach((r, i) => L.push(`  (${r.rank}, '${JSON.stringify([...r.packs.map(p => ({ pack: p.id, count: 1 })), { bp: r.bp }])}', '')${i < table.ranks.length - 1 ? ',' : ''}   -- ${r.packs.map(p => p.excel).join(' + ')} + ${fmt(r.bp / 1e9)} tỷ BP`));
  L.push('on conflict (rank) do update set rewards = excluded.rewards, note = excluded.note;', '', 'commit;', '');
  writeFileSync(path, L.join('\n'), 'utf8');
  console.log('da ghi', SQL);
}
