// Danh sách gói cho bảng admin (202612010002_fco_admin_pack_list.sql).
// Chạy: node ranked-ovr80.mjs <thư mục dự án>  (từ thư mục có @electric-sql/pglite, ví dụ D:\FCOvv-tmp\pg)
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
for (const f of readdirSync(dir).filter(f => f.endsWith('.sql')).sort()) {
  let text = readFileSync(`${dir}/${f}`, 'utf8');
  if (f.startsWith('202611220004')) text = text.replace(/if n > 0 then raise exception/, 'if false then raise exception');
  if (f.startsWith('20261122000')) text = text.replace(/do \$\$\nbegin\n  if \(select count\(\*\) from public\.fco_cat_packs[\s\S]*?end \$\$;\n/, '');
  try { await db.exec(text); } catch (e) { errs.push(f + ': ' + e.message.slice(0, 160)); try { await db.exec('rollback'); } catch {} }
}
let fails = 0;
const ok = (cond, msg) => { console.log(cond ? 'PASS' : 'FAIL', msg); if (!cond) fails++; };
ok(!errs.some(e => e.startsWith('202612010002')), 'Migration 202612010002 chạy được ' + errs.filter(e => e.startsWith('202612010002')).join(' | '));
const A = 'cccccccc-0000-0000-0000-0000000000a1', P = 'cccccccc-0000-0000-0000-000000000001';
await db.exec(`insert into auth.users(id, email) values ('${A}', 'packlistadmin@gmail.com'), ('${P}', 'packlistplayer@gmail.com'); insert into public.fco_admins(user_id) values ('${A}');
  insert into public.fco_cat_packs(id, name, label, price, shop, choose, available, players, weights, levels, level_weights, draft, draft_size, draft_level, fixed_levels)
  values ('goi-moi', 'Gói mới tạo', 'gói mới tạo', 100, false, false, true, '{}', '{}', '{1}', '{1}', '{}', 0, 1, '{}'), ('dr', 'DR (ALL)', 'dr (all)', 100, true, false, true, '{}', '{}', '{1}', '{1}', '{}', 0, 1, '{}')`);
const call = async (uid, sql) => { await db.query(`select set_config('test.uid', $1, false)`, [uid]); try { return { r: (await db.query(`select ${sql} as r`)).rows[0].r }; } catch (e) { return { e: e.message } } };
let r = await call(A, 'public.fco_admin_pack_list()');
ok(!r.e && r.r.length === 2 && r.r.some(p => p.id === 'goi-moi' && p.name === 'Gói mới tạo' && p.shop === false), 'admin thấy cả gói mới tạo (kể cả gói không bán Shop): ' + JSON.stringify(r.r ?? r.e));
r = await call(P, 'public.fco_admin_pack_list()');
ok(!!r.e, 'người chơi thường bị chặn: ' + (r.e ?? 'không lỗi'));
console.log(fails ? `CÓ ${fails} LỖI` : 'ALL PASS'); process.exit(fails ? 1 : 0);
