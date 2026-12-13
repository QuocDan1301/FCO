// Nạp hôm nay tính vào quà mốc (202612130002_fco_topup_gift_count_today.sql). Chạy: node fco-topup-gift-count-today.pglite.mjs <thư mục dự án>
import { PGlite } from '@electric-sql/pglite';
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto';
import { readFileSync, readdirSync } from 'node:fs';
const root = process.argv[2];
const db = new PGlite({ extensions: { pgcrypto } });
await db.exec(`
  create role anon nologin; create role authenticated nologin; create role service_role nologin;
  create schema auth;
  create table auth.users (id uuid primary key, email text unique, created_at timestamptz not null default now(), banned_until timestamptz, encrypted_password text, updated_at timestamptz, email_change text default '', raw_user_meta_data jsonb default '{}', email_confirmed_at timestamptz, last_sign_in_at timestamptz);
  create schema extensions; create extension pgcrypto schema extensions;
  create table auth.sessions (id uuid primary key default gen_random_uuid(), user_id uuid references auth.users(id) on delete cascade);
  create table auth.refresh_tokens (id bigserial primary key, user_id text, token text);
  create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('test.uid', true), '')::uuid $$;
  create function auth.jwt() returns jsonb language sql stable as $$ select '{"aal":"aal2"}'::jsonb $$;
  grant usage on schema auth to anon, authenticated; grant execute on all functions in schema auth to anon, authenticated;
  grant usage on schema public to anon, authenticated;
  alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
  alter default privileges in schema public grant all on functions to anon, authenticated, service_role;
  alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;
`);
const dir = `${root}/supabase/migrations`;
const errs = [];
const MIG = '202612130002';
const files = readdirSync(dir).filter(f => f.endsWith('.sql')).sort();
const run = async f => {
  let text = readFileSync(`${dir}/${f}`, 'utf8');
  if (f.startsWith('202611220004')) text = text.replace(/if n > 0 then raise exception/, 'if false then raise exception');
  if (f.startsWith('20261122000')) text = text.replace(/do \$\$\nbegin\n  if \(select count\(\*\) from public\.fco_cat_packs[\s\S]*?end \$\$;\n/, '');
  // Ngày cố định 13/12 → dùng "hôm nay" theo giờ máy để test chạy được mọi ngày.
  if (f.startsWith(MIG)) text = text.replace(`'2026-12-13 00:00'::timestamp`, `(now() at time zone 'Asia/Ho_Chi_Minh')::date::timestamp`);
  try { await db.exec(text); } catch (e) { errs.push(f + ': ' + e.message.slice(0, 200)); try { await db.exec('rollback'); } catch {} }
};
for (const f of files.filter(f => f < MIG)) await run(f);
let fails = 0; const ok = (c, m) => { console.log(c ? 'PASS' : 'FAIL', m); if (!c) fails++; };
const one = async (sql, p) => Object.values((await db.query(sql, p)).rows[0])[0];
const U = '00000000-0000-0000-0000-0000000000f1', V = '00000000-0000-0000-0000-0000000000f2', Y = '00000000-0000-0000-0000-0000000000f3';
await db.query(`insert into auth.users(id, email) values ($1, 'gifttodaya@gmail.com'), ($2, 'gifttodayb@gmail.com'), ($3, 'gifttodayc@gmail.com')`, [U, V, Y]);
for (const x of [U, V, Y]) await db.query(`select public.fco_wallet_lock($1)`, [x]);
const DAY = `((now() at time zone 'Asia/Ho_Chi_Minh')::date::timestamp at time zone 'Asia/Ho_Chi_Minh')`;
await db.exec(`delete from public.fco_topup_tiers; insert into public.fco_topup_tiers(min_vnd, bonus_fc) values (100000, 10000), (500000, 60000);
  delete from public.fco_topup_gift_tiers; insert into public.fco_topup_gift_tiers(min_vnd, rewards) values (100000, '[{"bp":1000}]'), (500000, '[{"bp":5000}]');
  delete from public.fco_topup_rates; insert into public.fco_topup_rates(vnd_per_1000, effective_from) values (5000, '2020-01-01');
  delete from public.fco_topup_events;
  insert into public.fco_topup_events(title, kind, starts_at, ends_at) values ('Quà hôm qua', 'gift', ${DAY} - interval '2 days', ${DAY} - interval '1 hour');`);
// Nạp lúc chưa có sự kiện quà chạy (sự kiện tạo muộn trong ngày): U 100k + V 500k hôm nay, Y nạp hôm qua.
const order = async (code, uid, at, fc) => {
  await db.query(`insert into public.fco_topup_orders(code, user_id, vnd, base_fc, status, created_at) values ($1, $2, $3, $4, 'approved', ${at})`, [code, uid, fc * 5, fc]);
  await db.query(`select public.fco_apply_fc($1, $2, 'admin', jsonb_build_object('order', $3::text))`, [uid, fc, code]);
};
await order('FCOU00001', U, `${DAY} + interval '1 minute'`, 20000);
await order('FCOV00001', V, `${DAY} + interval '2 minutes'`, 100000);
await order('FCOY00001', Y, `${DAY} - interval '3 hours'`, 20000);
// Sau đó admin mới tạo 2 sự kiện (bắt đầu = lúc tạo): quà mốc + khuyến mãi FC.
await db.exec(`insert into public.fco_topup_events(title, kind, starts_at, ends_at) values
  ('Quà mốc hôm nay', 'gift', now() - interval '10 seconds', now() + interval '2 days'),
  ('KM FC hôm nay', 'fc', now() - interval '10 seconds', now() + interval '2 days');`);
const gifts = async u => Number(await one(`select count(*) from public.fco_topup_gift_claims where user_id = $1`, [u]));
const km = async u => Number(await one(`select coalesce(sum(delta), 0) from public.fco_fc_ledger where user_id = $1 and reason = 'topup_bonus'`, [u]));
ok(await gifts(U) === 0 && await gifts(V) === 0, 'trước file: nạp lúc chưa có sự kiện quà → chưa nhận mốc quà');
const fcStart = await one(`select starts_at from public.fco_topup_events where title = 'KM FC hôm nay'`);
await run(files.find(f => f.startsWith(MIG)));
ok(!errs.some(e => e.startsWith(MIG)), `Migration ${MIG} chạy được ` + errs.filter(e => e.startsWith(MIG)).join(' | '));
const giftStart = await one(`select to_char(starts_at at time zone 'Asia/Ho_Chi_Minh', 'HH24:MI') from public.fco_topup_events where title = 'Quà mốc hôm nay'`);
ok(giftStart === '00:00', `sự kiện quà mốc bắt đầu lùi về 00:00 hôm nay (${giftStart})`);
ok(+(await one(`select starts_at from public.fco_topup_events where title = 'KM FC hôm nay'`)) === +fcStart, 'sự kiện khuyến mãi FC không đổi giờ bắt đầu');
ok(await gifts(U) === 1 && await gifts(V) === 2, `trao bù quà mốc: U ${await gifts(U)} mốc, V ${await gifts(V)} mốc`);
ok(await km(U) === 0 && await km(V) === 0, 'không trao khuyến mãi FC');
ok(await gifts(Y) === 0, 'nạp hôm qua không tính');
const bp = Number(await one(`select count(*) from public.fco_admin_gifts where user_id = $1`, [V]));
ok(bp === 2, `quà BP vào hàng chờ quà từ admin (${bp})`);
await run(files.find(f => f.startsWith(MIG)));
ok(await gifts(U) === 1 && await gifts(V) === 2 && Number(await one(`select count(*) from public.fco_admin_gifts where user_id = $1`, [V])) === 2, 'chạy lại file không trao thêm');
console.log(fails ? `${fails} FAIL` : 'ALL PASS');
process.exit(fails ? 1 : 0);
