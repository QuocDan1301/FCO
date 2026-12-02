// Bắt mã 2 lớp cho admin (202612020002_fco_admin_mfa.sql). Chạy: node fco-admin-mfa.pglite.mjs <thư mục dự án>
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
  create function auth.jwt() returns jsonb language sql stable as $$ select coalesce(nullif(current_setting('test.jwt', true), ''), '{}')::jsonb $$;
  grant usage on schema auth to anon, authenticated; grant execute on all functions in schema auth to anon, authenticated;
  grant usage on schema public to anon, authenticated;
  alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
  alter default privileges in schema public grant all on functions to anon, authenticated, service_role;
  alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;
`);
const dir = `${root}/supabase/migrations`;
const target = '202612020002_fco_admin_mfa.sql';
for (const f of readdirSync(dir).filter(f => f.endsWith('.sql')).sort()) {
  let text = readFileSync(`${dir}/${f}`, 'utf8');
  if (f.startsWith('202611220004')) text = text.replace(/if n > 0 then raise exception/, 'if false then raise exception');
  if (f.startsWith('20261122000')) text = text.replace(/do \$\$\nbegin\n  if \(select count\(\*\) from public\.fco_cat_packs[\s\S]*?end \$\$;\n/, '');
  if (f === target) { await db.exec(text); continue; }
  try { await db.exec(text); } catch { try { await db.exec('rollback'); } catch {} }
}
await db.exec(readFileSync(`${dir}/${target}`, 'utf8')); // chạy lại được
let fails = 0; const ok = (c, m) => { console.log(c ? 'PASS' : 'FAIL', m); if (!c) fails++; };
const admin = '11111111-1111-1111-1111-111111111111', player = '22222222-2222-2222-2222-222222222222';
await db.exec('alter table auth.users disable trigger user');
await db.exec(`insert into auth.users (id, email) values ('${admin}', 'admin@gmail.com'), ('${player}', 'player@gmail.com');
  insert into public.fco_admins (user_id) values ('${admin}');`);
const as = async (uid, jwt) => { await db.exec(`select set_config('test.uid', '${uid}', false), set_config('test.jwt', '${JSON.stringify(jwt)}', false), set_config('request.jwt.claims', '${JSON.stringify(jwt)}', false)`); };
const err = async sql => { try { await db.query(sql); return ''; } catch (e) { return e.message; } };

await as(admin, { aal: 'aal1', role: 'authenticated' });
ok((await err(`select public.fco_require_admin()`)).includes('FCO_ADMIN_MFA'), 'admin chưa nhập mã (aal1): bị chặn FCO_ADMIN_MFA');
ok((await err(`select public.fco_admin_stats()`)).includes('FCO_ADMIN_MFA'), 'hàm admin thật (fco_admin_stats) cũng bị chặn khi aal1');
await as(admin, { role: 'authenticated' });
ok((await err(`select public.fco_require_admin()`)).includes('FCO_ADMIN_MFA'), 'JWT không có aal: coi như aal1, bị chặn');
await as(admin, { aal: 'aal2', role: 'authenticated' });
ok((await err(`select public.fco_require_admin()`)) === '', 'admin đã nhập mã (aal2): qua');
await as(player, { aal: 'aal2', role: 'authenticated' });
ok((await err(`select public.fco_require_admin()`)).includes('FCO_ADMIN_ONLY'), 'người chơi dù aal2 vẫn FCO_ADMIN_ONLY');
await as('', { role: 'service_role' });
ok((await err(`select public.fco_require_catalog_writer()`)) === '', 'service_role (GitHub Actions đồng bộ dữ liệu) không cần mã');
await as(admin, { aal: 'aal1', role: 'authenticated' });
ok((await err(`select public.fco_require_user()`)) === '', 'admin aal1 vẫn chơi game bình thường (fco_require_user)');
console.log(fails ? `${fails} FAIL` : 'ALL PASS');
process.exit(fails ? 1 : 0);