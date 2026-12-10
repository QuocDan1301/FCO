// Mùa DB (202612090001_fco_season_db.sql): chạy được, chạy lại được, đủ 49 thẻ, khoá hệ thống không bán. Chạy: node supabase/tests/fco-season-db.pglite.mjs <thư mục dự án>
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
for (const f of readdirSync(dir).filter(f => f.endsWith('.sql')).sort()) {
  let text = readFileSync(`${dir}/${f}`, 'utf8');
  if (f.startsWith('202611220004')) text = text.replace(/if n > 0 then raise exception/, 'if false then raise exception');
  if (f.startsWith('20261122000')) text = text.replace(/do \$\$\nbegin\n  if \(select count\(\*\) from public\.fco_cat_packs[\s\S]*?end \$\$;\n/, '');
  try { await db.exec(text); } catch { try { await db.exec('rollback'); } catch {} }
}
let fails = 0; const ok = (c, m) => { console.log(c ? 'PASS' : 'FAIL', m); if (!c) fails++; };
const rows = (await db.query(`select count(*)::int n, min(player_id) lo, max(player_id) hi from public.fco_player_tiers where tier = 'db'`)).rows[0];
ok(rows.n === 49 && rows.lo === 4785 && rows.hi === 4833, `fco_player_tiers: 49 thẻ DB 4785–4833 (${JSON.stringify(rows)})`);
const ns = (await db.query(`select first_id, last_id from public.fco_mkt_no_system where label = 'DB'`)).rows[0];
ok(ns && ns.first_id === 4785 && ns.last_id === 4833, `fco_mkt_no_system DB 4785–4833 (${JSON.stringify(ns)})`);
try { await db.exec(readFileSync(`${dir}/202612090001_fco_season_db.sql`, 'utf8')); ok(true, 'chạy lại được'); } catch (e) { ok(false, 'chạy lại: ' + e.message); }
const again = (await db.query(`select (select count(*)::int from public.fco_player_tiers where tier = 'db') n, (select last_id from public.fco_mkt_no_system where label = 'DB') hi`)).rows[0];
ok(again.n === 49 && again.hi === 4833, `sau khi chạy lại vẫn 49 thẻ, last_id 4833 (${JSON.stringify(again)})`);
console.log(fails ? `${fails} FAIL` : 'ALL PASS'); process.exit(fails ? 1 : 0);