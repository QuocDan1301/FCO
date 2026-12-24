// 202612240026_fco_missing_bundle.sql: máy chủ thiếu đúng 25 file như người dùng gửi 2026-12-24 → chạy file gộp → phải giống hệt máy chủ chạy đủ mọi file
// (trừ chỉ mục fco_mkt_orders_due_system cố ý bỏ). Chạy: node <file này> <thư mục repo> [B | C | D]  (từ thư mục có @electric-sql/pglite, ~40 giây mỗi tình trạng)
//   B: thiếu cả 2 file ẩn · C: 2 file ẩn và hàm bọc bảo vệ đã có từ trước · D: OVR mới đã đồng bộ trước đó (mốc thẻ cũ = lần đồng bộ)
import { PGlite } from '@electric-sql/pglite'; import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto'; import { readFileSync, readdirSync } from 'node:fs';
const root = process.argv[2], dir = root + '/supabase/migrations';
const MISS = '202612030002 202612040012 202612090001 202612170001 202612190007 202612210001 202612210003 202612220003 202612220004 202612220005 202612220006 202612220007 202612220008 202612220009 202612230001 202612230002 202612230003 202612230004 202612230006 202612230009 202612230010 202612230011 202612240010 202612240021'.split(' ');
const HIDDEN = ['202612230005', '202612230008'];
const pos = f => f.startsWith('202612240023') ? '202612220002' : f.startsWith('202612240024') ? '202612240015' : f;
const text = f => { let t = readFileSync(`${dir}/${f}`, 'utf8');
  if (f.startsWith('202611220004')) t = t.replace(/if n > 0 then raise exception/, 'if false then raise exception');
  if (f.startsWith('20261122000')) t = t.replace(/do \$\$\nbegin\n  if \(select count\(\*\) from public\.fco_cat_packs[\s\S]*?end \$\$;\n/, ''); return t; };
async function build(skip = [], seed, log) {
  const db = new PGlite({ extensions: { pgcrypto } }), head = readFileSync(root + '/supabase/tests/fco-mkt-stale-buys.pglite.mjs', 'utf8'), a = head.indexOf('await db.exec(`') + 15, errs = [];
  await db.exec(head.slice(a, head.indexOf('`);', a)));
  for (const f of readdirSync(dir).filter(f => f.endsWith('.sql') && f < '202612240026' && !/^202612240015|^202612220002/.test(f) && !skip.some(s => f.startsWith(s))).sort((x, y) => pos(x) < pos(y) ? -1 : 1)) {
    try { await db.exec(text(f)); } catch (e) { errs.push(f + ': ' + e.message.slice(0, 140)); try { await db.exec('rollback'); } catch {} } }
  if (log) console.log(errs.filter(e => e > '202612200').join('\n'));
  return db; }
const check = async db => (await db.query(readFileSync(root + '/supabase/queries/kiem-tra-thieu-migration.sql', 'utf8'))).rows.map(r => r['file còn thiếu']);
async function snap(db) {
  const q = async s => (await db.query(s)).rows, o = {};
  for (const r of await q(`select p.oid::regprocedure::text k, regexp_replace(p.prosrc,'\\s+',' ','g') s, p.prosecdef d, p.provolatile::text v, array(select x::text from unnest(p.proacl) x order by 1)::text acl, proconfig::text c from pg_proc p where pronamespace='public'::regnamespace and proname like 'fco%'`)) o['fn ' + r.k] = JSON.stringify([r.s, r.d, r.v, r.acl, r.c]);
  for (const r of await q(`select tgrelid::regclass||'.'||tgname k, pg_get_triggerdef(oid) s from pg_trigger where not tgisinternal`)) o['trg ' + r.k] = r.s;
  for (const r of await q(`select conrelid::regclass||'.'||conname k, pg_get_constraintdef(oid) s from pg_constraint where connamespace='public'::regnamespace`)) o['con ' + r.k] = r.s;
  for (const r of await q(`select indexname k, indexdef s from pg_indexes where schemaname='public'`)) o['idx ' + r.k] = r.s;
  for (const r of await q(`select table_name||'.'||column_name k, data_type||coalesce(column_default,'')||is_nullable s from information_schema.columns where table_schema='public'`)) o['col ' + r.k] = r.s;
  for (const r of await q(`select c.relname k, c.relrowsecurity::text||array(select x::text from unnest(c.relacl) x order by 1)::text s from pg_class c where relnamespace='public'::regnamespace and relkind='r'`)) o['tab ' + r.k] = r.s;
  for (const t of ['fco_player_tiers', 'fco_mkt_no_system', 'fco_serial_players', 'fco_mkt_sys_buy', 'fco_bp_rescales', 'fco_upgrade_boost', 'fco_stp_packages', 'fco_custom_cards', 'fco_tcss_draft_pool'])
    for (const r of await q(`select to_jsonb(x) - 'at' - 'updated_at' - 'created_at' s from public.${t} x`)) o['row ' + t + JSON.stringify(Object.values(r.s)[0]) + (t === 'fco_mkt_no_system' ? r.s.label : r.s.player_id ?? '')] = JSON.stringify(r.s);
  return o; }
const diff = (a, b) => [...new Set([...Object.keys(a), ...Object.keys(b)])].filter(k => a[k] !== b[k]).sort().map(k => (k in a ? k in b ? '≠ ' : 'thiếu ' : 'thừa ') + k);

const v = process.argv[3] ?? 'B', ok = (c, m) => { if (!c) process.exitCode = 1; console.log(c ? 'PASS' : 'FAIL', v, m); };
const full = await snap(await build()), db = await build(v === 'C' ? MISS.filter(x => x !== '202612210003') : [...MISS, ...HIDDEN]);
if (v === 'D') await db.exec(`insert into public.fco_inventory(id, rules, synced_at) values (1,'{}','2026-12-24 05:00+07') on conflict (id) do update set synced_at = excluded.synced_at;
  insert into public.fco_cat_players(id,name,ovrs,prices,fixed,insurance) values (4684,'Bale',array_fill(120,array[16]),array_fill(1::bigint,array[16]),false,0) on conflict (id) do update set ovrs=excluded.ovrs`);
const sql = readFileSync(`${dir}/202612240026_fco_missing_bundle.sql`, 'utf8'); let r;
for (let i = 0; i < 2; i++) r = (await db.exec(sql)).at(-1).rows[0];
ok(r.gia_the_cu_bale === 1995150, 'bảng giá mua lại vẫn theo thang ÷100');
ok(v !== 'D' || r.moc_the_cu.startsWith('05:00 24/12'), 'mốc thẻ cũ');
const miss = (await check(db)).filter(f => !f.startsWith('202612190006')), d = diff(full, await snap(db)).filter(x => !x.includes('fco_mkt_orders_due_system'));
ok(!miss.length, 'không còn file thiếu ' + miss); ok(!d.length, 'giống bản chạy đủ ' + d.join(' | '));
process.exit(process.exitCode ?? 0);
