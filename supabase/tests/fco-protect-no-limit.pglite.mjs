// Bỏ giới hạn lượt bảo vệ nâng cấp (202612270007_fco_protect_no_limit.sql) trên PGlite.
// Chạy: node fco-protect-no-limit.pglite.mjs <thư mục dự án>  (từ thư mục có @electric-sql/pglite, ví dụ D:\FCOvv-tmp\pg)
import { PGlite } from '@electric-sql/pglite';
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto';
import { readFileSync, readdirSync } from 'node:fs';
import assert from 'node:assert/strict';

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
const dir = `${root}/supabase/migrations`, FILE = '202612270007_fco_protect_no_limit.sql';
const errs = [];
for (const f of readdirSync(dir).filter(f => f.endsWith('.sql') && f < FILE).sort()) {
  let text = readFileSync(`${dir}/${f}`, 'utf8');
  if (f.startsWith('202611220004')) text = text.replace(/if n > 0 then raise exception/, 'if false then raise exception');
  if (f.startsWith('20261122000')) text = text.replace(/do \$\$\nbegin\n  if \(select count\(\*\) from public\.fco_cat_packs[\s\S]*?end \$\$;\n/, '');
  try { await db.exec(text); } catch (e) { errs.push(f + ': ' + e.message.slice(0, 160)); try { await db.exec('rollback'); } catch {} }
}
console.log('migrations áp xong, migration khác lỗi (bỏ qua):', errs.length);
const one = async (sql, params) => Object.values((await db.query(sql, params)).rows[0])[0];
const as = uid => db.query(`select set_config('test.uid', $1, false)`, [uid]);
const user = async (id, email, name) => {
  await db.query(`insert into auth.users(id, email) values ($1, $2)`, [id, email]);
  await db.query(`insert into public.fco_verified_accounts(user_id) values ($1) on conflict do nothing`, [id]);
  await db.query('select public.fco_wallet_lock($1)', [id]);
  if (name) await db.query(`insert into public.fco_display_names(user_id, name, name_key) values ($1, $2, lower($2)) on conflict (user_id) do update set name = excluded.name, name_key = excluded.name_key`, [id, name]);
};
const credit = (uid, delta, reason = 'admin') => db.query(`insert into public.fco_fc_ledger(user_id, delta, balance, reason, detail) values ($1, $2, 0, $3, '{}'::jsonb)`, [uid, delta, reason]);
const tier = uid => one('select public.fco_account_tier($1)', [uid]);
const rules = { marketFee: 40, membership: { svip: 28, premium: 20 } };
const tax = (uid, fee = 40) => one('select public.fco_inv_tax($1, $2::jsonb)', [uid, JSON.stringify({ ...rules, marketFee: fee })]);

const C = '00000000-0000-0000-0000-0000000000d1';
await user(C, 'protectnolimitlong@gmail.com', 'Khong Gioi Han'); await as(C);
const fill = used => db.query(`insert into public.fco_protect_daily(user_id, day, used) values ($1, (now() at time zone 'Asia/Ho_Chi_Minh')::date, $2) on conflict (user_id, day) do update set used = excluded.used`, [C, used]);
const errOf = async protect => { try { await db.query(`select public.fco_inv_upgrade('x', 'khong-co', array['a'], $1)`, [protect]); return ''; } catch (e) { return e.message; } };
const core = () => one(`select md5(prosrc) from pg_proc where oid = 'public.fco_inv_upgrade_core(text, text, text[], integer)'::regprocedure`);
await fill(20);
assert.match(await errOf(50), /FCO_PROTECT_DAILY_LIMIT/, 'trước khi chạy: hết 20 lượt bị chặn');
const direct = async () => { try { await db.query(`select public.fco_inv_upgrade_core('x', 'khong-co', array['a'], 50)`); return ''; } catch (e) { return e.message; } };
const body = await core(), want = await direct(), sql = readFileSync(`${dir}/${FILE}`, 'utf8');
await db.exec(sql); await db.exec(sql);
assert.equal(await core(), body, 'thân hàm đập không đổi');
assert.equal(await errOf(50), want, 'hết bao nhiêu lượt vẫn vào thẳng hàm đập'); await fill(100000); assert.equal(await errOf(100), want);
assert.deepEqual(await one('select public.fco_protect_today()'), { used: 0, limit: null, bonus: 0 });
assert.equal(await one(`select count(*)::int from pg_proc where proname in ('fco_protect_limit', 'fco_protect_limit_for', 'fco_protect_tier_bonus', 'fco_protect_imperial_bonus', 'fco_protect_day')`), 0);
assert.equal(await one(`select has_function_privilege('authenticated', 'public.fco_inv_upgrade(text, text, text[], integer)', 'execute') and not has_function_privilege('authenticated', 'public.fco_inv_upgrade_core(text, text, text[], integer)', 'execute') and not has_function_privilege('anon', 'public.fco_inv_upgrade(text, text, text[], integer)', 'execute')`), true, 'quyền gọi');
// Máy chủ đã gỡ hàm bọc từ trước (202612220001): vẫn chạy được, ra cùng kết quả.
await db.exec(`drop function public.fco_inv_upgrade(text, text, text[], integer); alter function public.fco_inv_upgrade_core(text, text, text[], integer) rename to fco_inv_upgrade;`);
await db.exec(sql); assert.equal(await core(), body); assert.equal(await errOf(50), want);
console.log('PASS bỏ giới hạn lượt bảo vệ; lỗi của hàm đập với thẻ giả:', want);
process.exit(0);
