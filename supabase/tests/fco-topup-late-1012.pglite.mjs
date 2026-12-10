// Trao bù đơn nạp tạo tới 23:59 10/12 (202612110001_fco_topup_late_1012.sql). Chạy: node fco-topup-late-1012.pglite.mjs <thư mục dự án>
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
const MIG = '202612110001';
const files = readdirSync(dir).filter(f => f.endsWith('.sql')).sort();
const run = async f => {
  let text = readFileSync(`${dir}/${f}`, 'utf8');
  if (f.startsWith('202611220004')) text = text.replace(/if n > 0 then raise exception/, 'if false then raise exception');
  if (f.startsWith('20261122000')) text = text.replace(/do \$\$\nbegin\n  if \(select count\(\*\) from public\.fco_cat_packs[\s\S]*?end \$\$;\n/, '');
  try { await db.exec(text); } catch (e) { errs.push(f + ': ' + e.message.slice(0, 200)); try { await db.exec('rollback'); } catch {} }
};
for (const f of files.filter(f => f < MIG)) await run(f);
let fails = 0; const ok = (c, m) => { console.log(c ? 'PASS' : 'FAIL', m); if (!c) fails++; };
const one = async (sql, p) => Object.values((await db.query(sql, p)).rows[0])[0];
const U = '00000000-0000-0000-0000-0000000000e1', V = '00000000-0000-0000-0000-0000000000e2', W = '00000000-0000-0000-0000-0000000000e3', X = '00000000-0000-0000-0000-0000000000e4';
await db.query(`insert into auth.users(id, email) values ($1, 'latetopupa@gmail.com'), ($2, 'latetopupb@gmail.com'), ($3, 'latetopupc@gmail.com'), ($4, 'latetopupd@gmail.com')`, [U, V, W, X]);
for (const x of [U, V, W, X]) await db.query(`select public.fco_wallet_lock($1)`, [x]);
await db.exec(`delete from public.fco_topup_tiers; insert into public.fco_topup_tiers(min_vnd, bonus_fc) values (100000, 10000), (500000, 60000);
  delete from public.fco_topup_gift_tiers; insert into public.fco_topup_gift_tiers(min_vnd, rewards) values (100000, '[{"bp":1000}]'), (500000, '[{"bp":5000}]');
  delete from public.fco_topup_rates; insert into public.fco_topup_rates(vnd_per_1000, effective_from) values (5000, '2020-01-01');
  delete from public.fco_topup_events;
  insert into public.fco_topup_events(title, kind, starts_at, ends_at) values
    ('KM FC', 'fc', '2026-12-08 00:00+07', '2026-12-10 23:59+07'),
    ('Quà mốc', 'gift', '2026-12-08 00:00+07', '2026-12-10 23:59+07'),
    ('KM FC đợt sau', 'fc', '2026-12-11 00:00+07', '2026-12-20 00:00+07');`);
// Đơn: U tạo 23:59:30 (sau giờ kết thúc 23:59:00), V tạo 23:58 — cả hai duyệt sau nửa đêm (sổ cái ghi giờ thật, không còn sự kiện chạy).
// W tạo 00:00:30 11/12 → không tính. X tạo 22:00, đã được tự cộng mốc 100k lúc còn sự kiện (dựng sổ nhận sẵn).
const order = async (code, uid, at, fc) => {
  await db.query(`insert into public.fco_topup_orders(code, user_id, vnd, base_fc, status, created_at) values ($1, $2, $3, $4, 'approved', $5)`, [code, uid, fc * 5, fc, at]);
  await db.query(`select public.fco_apply_fc($1, $2, 'admin', jsonb_build_object('order', $3::text))`, [uid, fc, code]);
};
await order('FCOU00001', U, '2026-12-10 23:59:30+07', 20000);   // 100.000đ
await order('FCOV00001', V, '2026-12-10 23:58:00+07', 100000);  // 500.000đ
await order('FCOW00001', W, '2026-12-11 00:00:30+07', 20000);
await order('FCOX00001', X, '2026-12-10 22:00:00+07', 20000);
const evFc = await one(`select id from public.fco_topup_events where title = 'KM FC'`), evGift = await one(`select id from public.fco_topup_events where title = 'Quà mốc'`);
await db.query(`insert into public.fco_topup_tier_claims(user_id, event_id, round, min_vnd, bonus_fc) values ($1, $2, 0, 100000, 10000)`, [X, evFc]);
await db.query(`select public.fco_apply_fc($1, 10000, 'topup_bonus', '{}')`, [X]);
const km = async u => Number(await one(`select coalesce(sum(delta), 0) from public.fco_fc_ledger where user_id = $1 and reason = 'topup_bonus'`, [u]));
const gifts = async u => Number(await one(`select count(*) from public.fco_topup_gift_claims where user_id = $1`, [u]));
ok(await km(U) === 0 && await km(V) === 0 && await gifts(U) === 0, 'trước file: duyệt sau giờ kết thúc không được tự cộng mốc');
await run(files.find(f => f.startsWith(MIG)));
ok(!errs.some(e => e.startsWith(MIG)), `Migration ${MIG} chạy được ` + errs.filter(e => e.startsWith(MIG)).join(' | '));
const endFc = await one(`select to_char(ends_at at time zone 'Asia/Ho_Chi_Minh', 'YYYY-MM-DD HH24:MI') from public.fco_topup_events where id = $1`, [evFc]);
ok(endFc === '2026-12-11 00:00', `sự kiện FC kết thúc dời tới 00:00 11/12 (${endFc})`);
ok(await one(`select to_char(starts_at at time zone 'Asia/Ho_Chi_Minh', 'YYYY-MM-DD HH24:MI') from public.fco_topup_events where title = 'KM FC đợt sau'`) === '2026-12-11 00:00', 'đợt sau không đổi');
ok(await km(U) === 10000 && await gifts(U) === 1, `U tạo đơn 23:59:30: mốc 100k FC (+${await km(U)}) + quà (${await gifts(U)})`);
ok(await km(V) === 70000 && await gifts(V) === 2, `V 500k tạo 23:58: 2 mốc FC (+${await km(V)}) + 2 quà (${await gifts(V)})`);
ok(Number(await one(`select count(*) from public.fco_topup_tier_claims where user_id = $1 and event_id = $2`, [W, evFc])) === 0 && await gifts(W) === 0, 'W tạo đơn 00:00:30 11/12: không tính vào đợt đã kết thúc (thuộc đợt FC kế tiếp nếu có)');
ok(await km(X) === 10000 && await gifts(X) === 1, `X đã nhận mốc FC 100k: không cộng lại (+${await km(X)}), quà mốc được bù (${await gifts(X)})`);
const bp = await one(`select count(*) from public.fco_admin_gifts where user_id = $1 and note like 'Quà mốc · quà mốc nạp%'`, [V]);
ok(Number(bp) === 2, `quà gói/BP vào hàng chờ quà từ admin (${bp})`);
await run(files.find(f => f.startsWith(MIG)));
ok(await km(U) === 10000 && await km(V) === 70000 && await gifts(V) === 2, 'chạy lại file không cộng thêm');
// Đơn 23:59 duyệt sau khi đã chạy file: chạy lại thì được bù.
await order('FCOU00002', U, '2026-12-10 23:59:50+07', 80000);   // +400.000đ → tổng 500.000đ
ok(await km(U) === 10000, 'duyệt đơn 23:59 sau khi chạy file: chưa tự cộng (sự kiện đã kết thúc)');
await run(files.find(f => f.startsWith(MIG)));
ok(await km(U) === 70000 && await gifts(U) === 2, `chạy lại file: bù mốc 500k cho đơn vừa duyệt (+${await km(U)}, quà ${await gifts(U)})`);
console.log(fails ? `${fails} FAIL` : 'ALL PASS');
process.exit(fails ? 1 : 0);
