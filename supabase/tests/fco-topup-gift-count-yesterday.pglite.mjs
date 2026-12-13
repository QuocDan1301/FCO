// Nạp hôm qua tính vào quà mốc (202612130006_fco_topup_gift_count_yesterday.sql). Chạy: node fco-topup-gift-count-yesterday.pglite.mjs <thư mục dự án>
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
const MIG = '202612130006';
const files = readdirSync(dir).filter(f => f.endsWith('.sql')).sort();
const run = async f => {
  let text = readFileSync(`${dir}/${f}`, 'utf8');
  if (f.startsWith('202611220004')) text = text.replace(/if n > 0 then raise exception/, 'if false then raise exception');
  if (f.startsWith('20261122000')) text = text.replace(/do \$\$\nbegin\n  if \(select count\(\*\) from public\.fco_cat_packs[\s\S]*?end \$\$;\n/, '');
  // Ngày cố định 12/12 → dùng "hôm qua" theo giờ máy để test chạy được mọi ngày.
  if (f.startsWith(MIG)) text = text.replace(`'2026-12-12 00:00'::timestamp`, `((now() at time zone 'Asia/Ho_Chi_Minh')::date - 1)::timestamp`);
  try { await db.exec(text); } catch (e) { errs.push(f + ': ' + e.message.slice(0, 200)); try { await db.exec('rollback'); } catch {} }
};
for (const f of files.filter(f => f < MIG)) await run(f);
let fails = 0; const ok = (c, m) => { console.log(c ? 'PASS' : 'FAIL', m); if (!c) fails++; };
const one = async (sql, p) => Object.values((await db.query(sql, p)).rows[0])[0];
const U = '00000000-0000-0000-0000-0000000000f1', V = '00000000-0000-0000-0000-0000000000f2', W = '00000000-0000-0000-0000-0000000000f3', Z = '00000000-0000-0000-0000-0000000000f4';
await db.query(`insert into auth.users(id, email) values ($1, 'giftyesta@gmail.com'), ($2, 'giftyestb@gmail.com'), ($3, 'giftyestc@gmail.com'), ($4, 'giftyestd@gmail.com')`, [U, V, W, Z]);
for (const x of [U, V, W, Z]) await db.query(`select public.fco_wallet_lock($1)`, [x]);
const DAY = `((now() at time zone 'Asia/Ho_Chi_Minh')::date::timestamp at time zone 'Asia/Ho_Chi_Minh')`;
const gifts = async u => Number(await one(`select count(*) from public.fco_topup_gift_claims where user_id = $1`, [u]));
const km = async u => Number(await one(`select coalesce(sum(delta), 0) from public.fco_fc_ledger where user_id = $1 and reason = 'topup_bonus'`, [u]));
const order = async (code, uid, at, fc) => {
  await db.query(`insert into public.fco_topup_orders(code, user_id, vnd, base_fc, status, created_at) values ($1, $2, $3, $4, 'approved', ${at})`, [code, uid, fc * 5, fc]);
  await db.query(`select public.fco_apply_fc($1, $2, 'admin', jsonb_build_object('order', $3::text))`, [uid, fc, code]);
};
const reset = async prevEnd => {
  await db.exec(`delete from public.fco_topup_gift_claims; delete from public.fco_admin_gifts; delete from public.fco_topup_orders; delete from public.fco_fc_ledger where reason in ('admin', 'topup_bonus');
    delete from public.fco_topup_tiers; insert into public.fco_topup_tiers(min_vnd, bonus_fc) values (100000, 10000), (500000, 60000);
    delete from public.fco_topup_gift_tiers; insert into public.fco_topup_gift_tiers(min_vnd, rewards) values (100000, '[{"bp":1000}]'), (500000, '[{"bp":5000}]');
    delete from public.fco_topup_rates; insert into public.fco_topup_rates(vnd_per_1000, effective_from) values (5000, '2020-01-01');
    delete from public.fco_topup_events;
    insert into public.fco_topup_events(title, kind, starts_at, ends_at) values ('Quà cũ', 'gift', ${DAY} - interval '5 days', ${prevEnd});`);
  // U nạp hôm qua 10:00 (100k), V nạp hôm qua 100k + hôm nay 400k, W nạp hôm kia (không tính), Z nạp hôm qua 20:00.
  await order('FCOU00001', U, `${DAY} - interval '14 hours'`, 20000);
  await order('FCOV00001', V, `${DAY} - interval '13 hours'`, 20000);
  await order('FCOV00002', V, `${DAY} + interval '1 minute'`, 80000);
  await order('FCOW00001', W, `${DAY} - interval '30 hours'`, 20000);
  await order('FCOZ00001', Z, `${DAY} - interval '4 hours'`, 20000);
  // Sự kiện quà mốc đang chạy bắt đầu 00:00 hôm nay (như sau 202612130002), khuyến mãi FC bắt đầu chiều hôm qua.
  await db.exec(`insert into public.fco_topup_events(title, kind, starts_at, ends_at) values
    ('Quà mốc', 'gift', ${DAY}, now() + interval '2 days'),
    ('KM FC', 'fc', ${DAY} - interval '9 hours', now() + interval '2 days');`);
};

// 1) Sự kiện quà cũ kết thúc từ 3 ngày trước → lùi về 00:00 hôm qua.
await reset(`${DAY} - interval '3 days'`);
const fcStart = await one(`select starts_at from public.fco_topup_events where title = 'KM FC'`);
const v0 = await gifts(V);
await run(files.find(f => f.startsWith(MIG)));
ok(!errs.some(e => e.startsWith(MIG)), `Migration ${MIG} chạy được ` + errs.filter(e => e.startsWith(MIG)).join(' | '));
const start1 = await one(`select to_char(starts_at - ${DAY}, 'HH24:MI') || '|' || (starts_at < ${DAY})::text from public.fco_topup_events where title = 'Quà mốc'`);
ok(start1 === '00:00|true', `quà mốc bắt đầu lùi về 00:00 hôm qua (${start1})`);
ok(+(await one(`select starts_at from public.fco_topup_events where title = 'KM FC'`)) === +fcStart, 'sự kiện khuyến mãi FC không đổi giờ bắt đầu');
ok(await gifts(U) === 1, `U nạp hôm qua 100k → 1 mốc (${await gifts(U)})`);
ok(await gifts(V) === 2, `V nạp hôm qua 100k + hôm nay 400k → 2 mốc (trước file ${v0}, sau ${await gifts(V)})`);
ok(await gifts(Z) === 1, 'Z nạp tối hôm qua → 1 mốc');
ok(await gifts(W) === 0, 'W nạp hôm kia không tính');
ok(await km(U) === 0 && await km(Z) === 0, 'không trao khuyến mãi FC cho lần nạp hôm qua');
await run(files.find(f => f.startsWith(MIG)));
ok(await gifts(U) === 1 && await gifts(V) === 2 && await gifts(Z) === 1, 'chạy lại file không trao thêm');
// 202612130002 chạy sau cũng không đổi gì.
await run(files.find(f => f.startsWith('202612130002')));
ok(!errs.some(e => e.startsWith('202612130002')) && await gifts(U) === 1 && await gifts(V) === 2, '202612130002 chạy sau không trao thêm, không lỗi');
const start1b = await one(`select (starts_at < ${DAY})::text from public.fco_topup_events where title = 'Quà mốc'`);
ok(start1b === 'true', '202612130002 chạy sau không đẩy giờ bắt đầu về sau');

// 2) Sự kiện quà cũ kết thúc 15:00 hôm qua (đã tính lần nạp sáng hôm qua) → chỉ lùi tới 15:00, U nạp 10:00 không tính lần hai.
await reset(`${DAY} - interval '9 hours'`);
await run(files.find(f => f.startsWith(MIG)));
const start2 = await one(`select to_char(starts_at at time zone 'Asia/Ho_Chi_Minh', 'HH24:MI') from public.fco_topup_events where title = 'Quà mốc'`);
ok(start2 === '15:00', `không lùi quá giờ kết thúc sự kiện quà cũ (${start2})`);
ok(await gifts(U) === 0 && await gifts(Z) === 1, `U nạp 10:00 thuộc sự kiện cũ không tính lần hai (U ${await gifts(U)}), Z nạp 20:00 được tính`);
console.log(fails ? `${fails} FAIL` : 'ALL PASS');
process.exit(fails ? 1 : 0);