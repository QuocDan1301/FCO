// Gói quà Đua top sự kiện Bi Lắc (blt-*), theo bảng người dùng gửi (quabxhbilac11.12.xlsx, 2026-12-11): Top 1–9, mỗi hạng 3 gói
// (ICON TM / DR / UC, OVR +1 tối thiểu hoặc All, cấp cố định / khoảng cấp như bảng) + BP.
//   python -I scripts/build-bilac-race-rewards.py <file .xlsx>   đọc Excel → scripts/data/bilac-race-rewards.json
//   npx tsx scripts/bilac-race-packs.mts                          xem thử
//   npx tsx scripts/bilac-race-packs.mts --write                  ghi src/packs.json (thay gói blt-* cũ) + ghép ảnh còn thiếu (--art: ghép lại hết)
//   npx tsx scripts/bilac-race-packs.mts --sql <tên file>         in migration điền fco_bilac_race_rewards ra supabase/migrations/<tên file> (không ghi đè)
// Mã gói: blt-<mùa>-<OVR|all>-<cấp>[-<cấp cao>]. Giá gói = giá trị trung bình thẻ mở ra × 0,078, làm tròn 3 chữ số, tối đa 1.000 tỷ (trần pack-rules).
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
const S: Record<string, [string, string]> = { eternal: ['ICON TM', 'THE MOMENT'], dr: ['DR', 'DERBY RIVALS'], uc: ['UC', 'UC'] };
type P = { id: string; season: string; min: number | null; lv: [number, number]; excel: string };
const table = JSON.parse(readFileSync(join(process.cwd(), 'scripts', 'data', 'bilac-race-rewards.json'), 'utf8')) as { source: string; ranks: { rank: number; packs: P[]; bp: number }[] };
const defs = new Map<string, P & { ranks: number[] }>();
for (const r of table.ranks) for (const p of r.packs) {
  const d = defs.get(p.id) ?? { ...p, ranks: [] };
  d.ranks.push(r.rank); defs.set(p.id, d);
}
const round3 = (v: number) => { if (v <= 0) return 0; const step = 10 ** Math.max(0, Math.floor(Math.log10(v)) - 2); return Math.round(v / step) * step; };
const lvName = ([a, b]: [number, number]) => a === b ? `(+${b})` : `(+${a}~+${b})`;
const lvText = ([a, b]: [number, number]) => a === b ? `thẻ +${b}` : `thẻ +${a} đến +${b}`;
const out: any[] = [], art: string[][] = [];
for (const [id, d] of defs) {
  if (!S[d.season]) throw new Error('mua la ' + d.season);
  const [short, title] = S[d.season];
  const who = `Quà Top ${d.ranks.join(', ')} Đua top sự kiện Bi Lắc.`;
  const entry: any = { id, name: `${short} ${d.min ? `${d.min}+` : 'All'} ${lvName(d.lv)}`, short: short.replace('ICON ', ''), title, seasons: [d.season], minOvr: d.min, topPrice: null, levels: d.lv, price: 0,
    description: d.min ? `Gói ${short}, cầu thủ OVR từ ${d.min}, ${lvText(d.lv)}. ${who}` : `Gói ${short}, mọi cầu thủ ${title}, ${lvText(d.lv)}. ${who}`,
    range: '', back: d.min ? `/assets/custom/${id}-back.webp` : null, published: true, eventOnly: true };
  const pack = customPack(entry);
  if (isMilestonePack(pack) || isBilacPrizePack(pack) || isRankPrizePack(pack)) throw new Error('luat ' + id);
  const { pool, levels } = packOdds(pack);
  if (!pool.length) throw new Error('rong ' + id);
  let ev = 0;
  for (const { player, chance } of pool) for (const level of levels) ev += chance * level.chance * (marketQuote({ playerId: player.id, level: fixedLevel(pack, player) ?? level.level }).price ?? 0);
  const low = levels[0].level, high = levels[levels.length - 1].level;
  entry.range = `${Math.min(...pool.map((r: any) => ovr({ playerId: r.player.id, level: fixedLevel(pack, r.player) ?? low })))}–${Math.max(...pool.map((r: any) => ovr({ playerId: r.player.id, level: fixedLevel(pack, r.player) ?? high })))}`;
  entry.price = Math.min(round3(ev * .078), 1e12);   // gói quà không bán nên giá chỉ để hiển thị; trang quản trị / máy chủ chỉ nhận tới 1.000 tỷ
  const err = packError(entry);
  if (err) throw new Error(`${id}: ${err}`);
  out.push(entry);
  if (entry.back) art.push(['--id', id, '--title', title, '--seasons', d.season, '--min-ovr', String(d.min)]);
  console.log(`${id.padEnd(18)} ${entry.name.padEnd(24)} n=${String(pool.length).padStart(3)} OVR ${entry.range} EV ${String(Math.round(ev / 1e9)).padStart(8)} ty  gia ${entry.price.toLocaleString('vi-VN').padStart(19)}  top ${d.ranks.join(',')}`);
}
console.log(out.length, 'goi');
if (WRITE) {
  const file = join(process.cwd(), 'src', 'packs.json');
  const data = JSON.parse(readFileSync(file, 'utf8'));
  data.packs = [...data.packs.filter((p: any) => !p.id.startsWith('blt-')), ...out];
  writeFileSync(file, JSON.stringify(data, null, 2) + '\n', 'utf8');
  console.log('da ghi', out.length, 'goi blt-* vao src/packs.json');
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
    `-- Quà Đua top Bi Lắc (người dùng 2026-12-11: "${table.source}. cập nhật quà đua top"). Chạy SAU 202612110005_fco_bilac_race.sql, TRƯỚC giờ chốt`,
    '-- (0h 18/12/2026 giờ VN). Chạy lại được.',
    '-- · Mỗi hạng: 3 gói (ICON TM / DR / UC) + BP, đúng bảng Excel. "<N>B" = N tỷ BP.',
    `-- · Bảng chỉ có Top 1–${table.ranks.length}: hạng không có trong bảng giữ nguyên (chưa có quà thì lúc chốt không gửi gì).`,
    '-- · Gói mới blt-* (src/packs.json, scripts/bilac-race-packs.mts). Quà gửi vào "Quà từ Admin" lúc chốt (fco_bilac_race_tick).',
    '-- CẦN: đưa bản game có gói mới lên → Quản trị FC → Đồng bộ dữ liệu, rồi mới chạy file này.', '',
    'do $$', 'declare missing text;', 'begin',
    `  select string_agg(p, ', ') into missing from unnest(array[${ids.map(i => `'${i}'`).join(', ')}]::text[]) p`,
    '    where not exists (select 1 from public.fco_cat_packs c where c.id = p);',
    "  if missing is not null then raise exception 'Chưa có gói % trên máy chủ: đưa bản game mới lên → Quản trị FC → Đồng bộ dữ liệu, rồi chạy lại migration này.', missing; end if;",
    'end $$;', '',
    'insert into public.fco_bilac_race_rewards (rank, rewards, note) values'];
  // Dấu phẩy đứng trước chú thích "--" ở cuối dòng.
  table.ranks.forEach((r, i) => L.push(`  (${r.rank}, '${JSON.stringify([...r.packs.map(p => ({ pack: p.id, count: 1 })), { bp: r.bp }])}', '')${i < table.ranks.length - 1 ? ',' : ''}   -- ${r.packs.map(p => p.excel).join(' + ')} + ${fmt(r.bp / 1e9)} tỷ BP`));
  L.push('on conflict (rank) do update set rewards = excluded.rewards, note = excluded.note;', '', 'commit;', '');
  writeFileSync(path, L.join('\n'), 'utf8');
  console.log('da ghi', SQL);
}