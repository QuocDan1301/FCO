import { PGlite } from '@electric-sql/pglite';
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto';
import { readFileSync, readdirSync } from 'node:fs';
// Bản nhanh 202612240023 / 0024 phải ra kết quả y như 202612220002 / 202612240015, trừ lịch sử lệnh chợ đã đóng (giữ nguyên giá).
// Chạy: node <file này> <thư mục repo> [số lệnh chợ]
const root = process.argv[2] ?? process.cwd(), dir = `${root}/supabase/migrations`, NO = +(process.argv[3] ?? 6000);
const FAST = { '202612220002_fco_bp_div32.sql': '202612240023_fco_bp_div32_fast.sql', '202612240015_fco_bp_div100.sql': '202612240024_fco_bp_div100_fast.sql' };
const ok = (c, m) => { if (!c) process.exitCode = 1; console.log(c ? 'PASS' : 'FAIL', m); };
async function build(fast) {
  const db = new PGlite({ extensions: { pgcrypto } }), errs = [], times = {};
  await db.exec(`create role anon nologin; create role authenticated nologin; create role service_role nologin; create schema auth;
    create table auth.users (id uuid primary key, email text unique, created_at timestamptz not null default now(), banned_until timestamptz, encrypted_password text, updated_at timestamptz, email_change text default '', raw_user_meta_data jsonb default '{}', email_confirmed_at timestamptz, last_sign_in_at timestamptz, confirmation_token text default '', recovery_token text default '', raw_app_meta_data jsonb default '{}');
    create schema extensions; create extension pgcrypto schema extensions;
    create table auth.sessions (id uuid primary key default gen_random_uuid(), user_id uuid references auth.users(id) on delete cascade);
    create table auth.refresh_tokens (id bigserial primary key, user_id text, token text);
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('test.uid', true), '')::uuid $$;
    create function auth.jwt() returns jsonb language sql stable as $$ select '{}'::jsonb $$;`);
  const all = readdirSync(dir).filter(f => f.endsWith('.sql') && !Object.values(FAST).includes(f)).sort();
  for (const f of all) {
    if (f === '202612220002_fco_bp_div32.sql') await db.exec(`set session_replication_role = replica;
      insert into auth.users(id,email) select md5(i::text)::uuid, 'player'||i||'@gmail.com' from generate_series(1,200) i;
      insert into public.fco_game_saves(user_id, revision, data) select md5(i::text)::uuid, 1, jsonb_build_object('version','1','balance',3200000000+i*7,
        'cards',(select jsonb_agg(jsonb_build_object('uid',i||'-'||g,'playerId',g+10,'level',8,'pick',jsonb_build_object('n',5,'s',3))) from generate_series(1,100) g)) from generate_series(1,200) i;
      insert into public.fco_mkt_orders(user_id,side,player_id,level,price,status,fill_price,closed_at,created_at) select md5((i%200+1)::text)::uuid, case when i%2=0 then 'sell' else 'buy' end,
        i%5000, 1+i%10, 1000000+i, case when i%20=0 then 'open' when i%3=0 then 'filled' else 'cancelled' end, case when i%20<>0 and i%3=0 then 900000+i end, '2026-12-20', '2026-12-20' from generate_series(1,${NO}) i;
      insert into public.fco_mkt_deliveries(user_id, bp, kind, order_id, title, detail) select md5((i%200+1)::text)::uuid, 900000+i, 'sell', i, 't', '' from generate_series(3,3000,6) i where i%20<>0;
      insert into public.fco_ranks(user_id,squad_value) select md5(i::text)::uuid, 1000000000+i from generate_series(1,200) i on conflict do nothing;
      insert into public.fco_admin_gifts(user_id, rewards) select md5(i::text)::uuid, '[{"bp":320000000},{"fc":5}]' from generate_series(1,20) i;
      set session_replication_role = origin; analyze;`);
    const src = fast && FAST[f] ? FAST[f] : f, t = Date.now();
    try { await db.exec(readFileSync(`${dir}/${src}`, 'utf8')); } catch (e) { errs.push(f); if (FAST[f]) console.log('LỖI', src, e.message); try { await db.exec('rollback'); } catch {} }
    if (FAST[f]) times[src] = Date.now() - t;
    if (Date.now() - t > 1500) console.log('  chậm', src, Date.now() - t, 'ms');
  }
  return { db, errs, times };
}
const a = await build(false), b = await build(true);
const q = (x, s) => x.db.query(s).then(r => JSON.stringify(r.rows));
const same = async (m, s) => ok(await q(a, s) === await q(b, s), m);
console.log(a.times, b.times);
ok(a.errs.join() === b.errs.join(), `file báo lỗi giống nhau (${b.errs.length}, đều do bản thử chưa đồng bộ gói)`);
await same('bản lưu: số dư, thẻ, revision', 'select user_id, revision, data from public.fco_game_saves order by 1');
ok((await b.db.query(`select (data->>'balance')::bigint v from public.fco_game_saves where user_id = md5('1')::uuid`)).rows[0].v === 32000000, 'số dư 3,2 tỷ → 32 triệu');
await same('lệnh đang mở', `select id, price, fill_price from public.fco_mkt_orders where status = 'open' order by 1`);
await same('lệnh còn chờ nhận', 'select o.id, o.price, o.fill_price from public.fco_mkt_orders o join public.fco_mkt_deliveries d on d.order_id = o.id where d.claimed_at is null order by 1');
await same('BP chờ nhận', 'select id, bp from public.fco_mkt_deliveries order by 1');
await same('quà Admin + BXH', 'select (select jsonb_agg(rewards order by id) from public.fco_admin_gifts) g, (select jsonb_agg(squad_value order by user_id) from public.fco_ranks) r');
await same('mọi hàm', `select proname, md5(prosrc) h from pg_proc where pronamespace = 'public'::regnamespace order by 1, 2`);
await same('khoá chạy một lần', 'select key, divisor from public.fco_bp_rescales order by 1');
for (const t of ['fco_stp_packages', 'fco_gift_codes', 'fco_topup_gift_tiers', 'fco_topup_milestones', 'fco_topup_race', 'fco_bilac_milestones', 'fco_vqtg_tiles', 'fco_ctp_rails', 'fco_mkt_sys_buy'])
  if ((await b.db.query(`select to_regclass('public.${t}') is not null y`)).rows[0].y) await same(`bảng ${t}`, `select (to_jsonb(x) - 'created_at' - 'updated_at' - 'code_hash') r from public.${t} x order by 1`);
ok((await b.db.query(`select count(*)::int n from public.fco_mkt_orders o where status <> 'open' and price < 900000 and not exists (select 1 from public.fco_mkt_deliveries d where d.order_id = o.id)`)).rows[0].n === 0, 'lịch sử đã đóng giữ nguyên giá');
ok((await b.db.query(`select count(*)::int n from pg_trigger where tgrelid = 'public.fco_game_saves'::regclass and not tgisinternal and tgenabled <> 'O'`)).rows[0].n === 0, 'trigger bản lưu đã bật lại đủ');
const s0 = await q(b, 'select data from public.fco_game_saves order by user_id');
for (const f of [...Object.values(FAST), ...Object.keys(FAST)]) await b.db.exec(readFileSync(`${dir}/${f}`, 'utf8'));
ok(s0 === await q(b, 'select data from public.fco_game_saves order by user_id'), 'chạy lại bản nhanh lẫn bản cũ: không giảm lần nữa');
const e = await new PGlite().exec(readFileSync(`${dir}/202612240024_fco_bp_div100_fast.sql`, 'utf8')).catch(e => e.message);
ok(String(e).includes('Chưa chia BP cho 32'), 'thiếu bước 32 thì báo rõ');
process.exit(process.exitCode ?? 0);
