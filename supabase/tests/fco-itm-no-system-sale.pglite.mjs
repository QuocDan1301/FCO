// Hệ thống không bán ITM Messi / Cristiano Ronaldo (202612090004): node fco-itm-no-system-sale.pglite.mjs <thư mục dự án>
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
  create table auth.mfa_factors (id uuid primary key default gen_random_uuid(), user_id uuid, status text);
  create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('test.uid', true), '')::uuid $$;
  create function auth.jwt() returns jsonb language sql stable as $$ select '{"aal":"aal2"}'::jsonb $$;
  grant usage on schema auth to anon, authenticated; grant execute on all functions in schema auth to anon, authenticated;
  grant usage on schema public to anon, authenticated;
  alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
  alter default privileges in schema public grant all on functions to anon, authenticated, service_role;
  alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;
`);
const dir = `${root}/supabase/migrations`;
const MIG = '202612090004_fco_itm_messi_ronaldo_no_system_sale.sql';
const files = readdirSync(dir).filter(f => f.endsWith('.sql') && f < MIG).sort();
const strip = (f, text) => f.startsWith('20261122000') ? text.replace(/do \$\$\nbegin\n  if \(select count\(\*\) from public\.fco_cat_packs[\s\S]*?end \$\$;\n/, '').replace(/if n > 0 then raise exception/, 'if false then raise exception') : text;
for (const f of files) { try { await db.exec(strip(f, readFileSync(`${dir}/${f}`, 'utf8'))); } catch { try { await db.exec('rollback'); } catch {} } }
let fails = 0; const ok = (c, m) => { console.log(c ? 'PASS' : 'FAIL', m); if (!c) fails++; };
const no = async id => (await db.query(`select public.fco_mkt_no_system($1::int) as v`, [id])).rows[0].v;
const offer = async id => (await db.query(`select public.fco_mkt_sys_offer($1::int, 1) as v`, [id])).rows[0].v;
ok(!(await no(4834)) && !(await no(4835)), 'Trước migration: hệ thống còn bán 4834 / 4835');
let err = '';
try { await db.exec(readFileSync(`${dir}/${MIG}`, 'utf8')); await db.exec(readFileSync(`${dir}/${MIG}`, 'utf8')); } catch (e) { err = e.message; }
ok(!err, `Migration ${MIG} chạy được, chạy lại được ${err}`);
ok(await no(4834) && await no(4835), 'Sau migration: fco_mkt_no_system đúng cho 4834 / 4835');
ok((await offer(4834)) === null && (await offer(4835)) === null, 'fco_mkt_sys_offer trả null cho 2 thẻ');
ok(!(await no(3984)) && !(await no(4833 + 3)) , 'Thẻ ITM khác (3984) và id kế 4836 không bị chặn');
const rows = (await db.query(`select label, first_id, last_id from public.fco_mkt_no_system where label = 'ITM2'`)).rows;
ok(rows.length === 1 && rows[0].first_id === 4834 && rows[0].last_id === 4835, `Một dòng ITM2 ${JSON.stringify(rows)}`);
console.log(fails ? `${fails} FAIL` : 'ALL PASS');
process.exit(fails ? 1 : 0);
