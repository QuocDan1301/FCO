// Gói quà Top Đặc Huấn hàng tháng theo chặng (tdhm-*), theo bảng người dùng gửi (dachuanT12_2026.xlsx, 2026-12-06):
// 3 chặng × Top 1–10, mỗi hạng 3 gói chỉ định "Gói <MÙA> chỉ định <N> (+<cấp>)".
//   python -I scripts/build-topup-race-rewards.py <file .xlsx>     đọc Excel → scripts/data/topup-race-rewards.json
//   npx tsx scripts/topup-race-packs.mts                           xem thử
//   npx tsx scripts/topup-race-packs.mts --write                   ghi src/packs.json (thay gói tdhm-* cũ) + ghép ảnh còn thiếu (--art: ghép lại hết)
//   npx tsx scripts/topup-race-packs.mts --sql <tên file>          in migration điền fco_topup_stage_rewards ra supabase/migrations/<tên file> (không ghi đè file đã có)
//   npx tsx scripts/topup-race-packs.mts --table topup-race-rewards-bl.json --write   chỉ thêm / thay các gói trong bảng riêng đó (chặng Tổng kết = gói BL,
//                                                                  2026-12-28, migration 202612280001 viết tay), không đụng gói tdhm-* khác
// Mã gói: tdhm-<mùa>-c<N>-<cấp>. Một gói có thể là quà của nhiều hạng / chặng. Gói chỉ định: người chơi tự chọn 1 trong N cầu thủ giá cao nhất.
// Giá gói = giá trị trung bình thẻ mở ra × 0,078, làm tròn 3 chữ số (như các gói quà sự kiện khác). Gói vượt 1.000 tỷ thì ghi 1.000 tỷ (trần của pack-rules).
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
const mod = (f: string) => import(pathToFileURL(join(process.cwd(), 'src', f)).href);
const { customPack, packOdds, fixedLevel, ovr, isMilestonePack, isBilacPrizePack } = await mod('game.ts');
const { marketQuote } = await mod('market.ts');
const { packError } = await mod('admin/pack-rules.ts');
const WRITE = process.argv.includes('--write'), ART = process.argv.includes('--art');
const tableAt = process.argv.indexOf('--table'), TABLE = tableAt > 0 ? process.argv[tableAt + 1] : '';
const sqlAt = process.argv.indexOf('--sql'), SQL = sqlAt > 0 ? process.argv[sqlAt + 1] : '';
const S: Record<string, [string, string]> = { dr: ['DR', 'DERBY RIVALS'], ws: ['WS', 'WINNING STREAK'], prime: ['IP', 'INFINITE PRIME'], el: ['EL', 'ETERNAL LEGENDS'],
  tsubasa: ['TSUBASA', 'CAPTAIN TSUBASA'], prm: ['PRIME', 'PRIME'], my: ['MY', 'MYTHIC MY'], bluelock: ['BL', 'BLUE LOCK'] };
type R = { season: string; code: string; choose: number; level: number };
const table = JSON.parse(readFileSync(join(process.cwd(), 'scripts', 'data', TABLE || 'topup-race-rewards.json'), 'utf8')) as { source: string; stageNames: string[]; stages: R[][][] };
const idOf = (r: R) => `tdhm-${r.code}-c${r.choose}-${r.level}`;
const defs = new Map<string, R>();
for (const stage of table.stages) for (const row of stage) for (const r of row) defs.set(idOf(r), r);
const round3 = (v: number) => { if (v <= 0) return 0; const step = 10 ** Math.max(0, Math.floor(Math.log10(v)) - 2); return Math.round(v / step) * step; };
const out: any[] = [], art: string[][] = [];
for (const [id, d] of defs) {
  if (!S[d.season]) throw new Error('mua la ' + d.season);
  const [short, title] = S[d.season];
  const entry: any = { id, name: `${short} chỉ định ${d.choose} (+${d.level})`, short: 'CHỈ ĐỊNH', title, seasons: [d.season], minOvr: null, topPrice: d.choose, levels: [d.level, d.level], price: 0,
    description: `Gói chỉ định ${short}: tự chọn 1 trong ${d.choose} cầu thủ giá cao nhất, thẻ +${d.level}. Quà Top Đặc Huấn tháng.`,
    range: '', back: `/assets/custom/${id}-back.webp`, published: true, eventOnly: true, choose: true };
  const pack = customPack(entry);
  if (isMilestonePack(pack) || isBilacPrizePack(pack)) throw new Error('luat ' + id);
  const { pool, levels } = packOdds(pack);
  if (pool.length !== d.choose) throw new Error(`${id}: can ${d.choose} cau thu, co ${pool.length}`);
  let ev = 0;
  for (const { player, chance } of pool) for (const level of levels) ev += chance * level.chance * (marketQuote({ playerId: player.id, level: fixedLevel(pack, player) ?? level.level }).price ?? 0);
  const all = pool.map((r: any) => ovr({ playerId: r.player.id, level: d.level }));
  entry.range = `${Math.min(...all)}–${Math.max(...all)}`;
  entry.price = Math.min(round3(ev * .078), 1e12);   // trang quản trị / máy chủ chỉ nhận giá gói tới 1.000 tỷ; gói quà không bán nên giá chỉ để hiển thị
  const err = packError(entry);
  if (err) throw new Error(`${id}: ${err}`);
  out.push(entry);
  art.push(['--id', id, '--title', title, '--seasons', d.season, '--draft', String(d.choose)]);
  console.log(`${id.padEnd(18)} ${entry.name.padEnd(28)} OVR ${entry.range} EV ${String(Math.round(ev / 1e9)).padStart(8)} ty  gia ${entry.price.toLocaleString('vi-VN').padStart(19)}  ${pool.map((r: any) => r.player.name).slice(0, 5).join(', ')}${pool.length > 5 ? ', …' : ''}`);
}
console.log(out.length, 'goi');
if (WRITE) {
  const file = join(process.cwd(), 'src', 'packs.json');
  const data = JSON.parse(readFileSync(file, 'utf8'));
  data.packs = [...data.packs.filter((p: any) => TABLE ? !defs.has(p.id) : !p.id.startsWith('tdhm-') || p.id.startsWith('tdhm-bl-')), ...out];
  writeFileSync(file, JSON.stringify(data, null, 2) + '\n', 'utf8');
  console.log('da ghi', out.length, 'goi tdhm-* vao src/packs.json');
  let made = 0;
  for (const args of art) {
    if (!ART && existsSync(`public/assets/custom/${args[1]}-back.webp`)) continue;
    execFileSync('python', ['scripts/compose-pack.py', ...args], { stdio: ['ignore', 'ignore', 'inherit'] });
    made++;
  }
  console.log('da ghep', made, 'anh /', art.length);
}
if (SQL && TABLE) throw new Error('--table khong sinh migration, viet tay');
if (SQL) {
  const file = join(process.cwd(), 'supabase', 'migrations', SQL);
  if (existsSync(file)) throw new Error('migration da co, khong ghi de: ' + SQL);
  const names = ['Khởi động', 'Tăng tốc', 'Tổng kết'], ids = [...defs.keys()];
  const label = (r: R) => `${S[r.season][0]} chỉ định ${r.choose} (+${r.level})`;
  const lines = table.stages.flatMap((stage, s) => stage.map((row, i) => `  (${s + 1}, ${i + 1}, ${i + 1}, '${JSON.stringify(row.map(r => ({ pack: idOf(r), count: 1 })))}', '')`));
  const sql = `begin;

-- QUÀ TOP ĐẶC HUẤN THÁNG 12/2026 THEO CHẶNG, theo ${table.source} của người dùng (2026-12-06): 3 chặng × Top 1–10, mỗi hạng 3 gói chỉ định.
${table.stages.map((stage, s) => `--   Chặng ${s + 1} · ${names[s]}:\n${stage.map((row, i) => `--     Top ${String(i + 1).padStart(2)}: ${row.map(label).join(' · ')}`).join('\n')}`).join('\n')}
-- ${ids.length} gói tdhm-* trong src/packs.json (scripts/topup-race-packs.mts). Điền bảng fco_topup_stage_rewards của 202612020001_fco_topup_race_monthly.sql:
-- bảng quà dùng cho chặng 1 / 2 / 3 của MỌI tháng cho tới khi thay bằng migration khác (tháng sau có bảng quà mới thì thay sau khi chặng Tổng kết
-- tháng trước đã trao xong). Hạng 11 trở xuống không có quà. Chặng đã trao rồi không trao lại.
-- Chạy SAU 202612020001_fco_topup_race_monthly.sql, SAU khi đưa bản game mới lên và admin đã Đồng bộ dữ liệu (máy chủ phải có ${ids.length} gói tdhm-*),
-- và TRƯỚC 0h 11/12/2026 (hết chặng Khởi động). Chạy lại được: thay toàn bộ bảng quà theo chặng.

do $$
begin
  if not exists (select 1 from information_schema.tables where table_schema = 'public' and table_name = 'fco_topup_stage_rewards') then
    raise exception 'Chưa chạy 202612020001_fco_topup_race_monthly.sql — chạy file đó trước rồi chạy lại file này.';
  end if;
  if (select count(*) from public.fco_cat_packs where id in (${ids.map(id => `'${id}'`).join(', ')})) < ${ids.length} then
    raise exception 'Chưa có đủ ${ids.length} gói tdhm-* trên máy chủ: đưa bản game mới lên → Quản trị FC → Đồng bộ dữ liệu, rồi chạy lại migration này.';
  end if;
end $$;

delete from public.fco_topup_stage_rewards;
insert into public.fco_topup_stage_rewards (stage, rank_from, rank_to, rewards, note) values
${lines.join(',\n')};

select stage, rank_from, rank_to, rewards from public.fco_topup_stage_rewards order by stage, rank_from;

commit;
`;
  writeFileSync(file, sql, 'utf8');
  console.log('da ghi migration', SQL);
}
