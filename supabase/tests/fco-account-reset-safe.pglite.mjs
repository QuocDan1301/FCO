// Reset tài khoản khi máy chủ thiếu bảng sự kiện (202612180010_fco_account_reset_safe.sql) + xoá tiến trình Tuyển chọn siêu sao.
// Chạy: node fco-account-reset-safe.pglite.mjs <thư mục dự án>  (từ D:\FCOvv-tmp\pg)
import { PGlite } from '@electric-sql/pglite';
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto';
import { readFileSync, readdirSync } from 'node:fs';
import assert from 'node:assert/strict';

const root = process.argv[2];
const TARGET = '202612180010_fco_account_reset_safe.sql';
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
const one = async (sql, params) => Object.values((await db.query(sql, params)).rows[0])[0];
const apply = async f => {
  let text = readFileSync(`${dir}/${f}`, 'utf8');
  if (f.startsWith('202611220004')) text = text.replace(/if n > 0 then raise exception/, 'if false then raise exception');
  // Như fco-account-reset-events.pglite.mjs: máy thử không có gói / thẻ trong fco_cat_* nên bỏ các bước chặn đó để có đủ bảng sự kiện.
  const strip = s => s.replace(/do \$\$\nbegin\n  if \(select count\(\*\) from public\.fco_cat_packs[\s\S]*?end \$\$;\n/, '');
  text = text.replace(/\r\n/g, '\n');
  if (f.startsWith('20261122000') || f.startsWith('202612040002') || f.startsWith('202612040004') || f.startsWith('202612040006') || f.startsWith('202612040009') || f.startsWith('202612040011')) text = strip(text);
  if (f.startsWith('202612040011')) text = text.replace('if n < 59 then', 'if false then');
  if (f.startsWith('202612040014')) text = text.replace('if not exists (select 1 from public.fco_cat_players where id = 4684) then', 'if false then');
  if (f.startsWith('202612040016') || f.startsWith('202612040019')) text = text.replaceAll('if have < need then', 'if false then');
  if (f.startsWith('202612040021')) text = text.replace("if not exists (select 1 from public.fco_cat_packs where id = 'dcsst-tkl-c5-13') then", 'if false then');
  if (f.startsWith('202612040022')) text = text.replace("'dcsst-tkl-c5-13')) < 3 then", "'dcsst-tkl-c5-13')) < 0 then");
  try { await db.exec(text); } catch (e) { errs.push(f + ': ' + e.message.slice(0, 200)); try { await db.exec('rollback'); } catch {} }
};
for (const f of readdirSync(dir).filter(f => f.endsWith('.sql') && f <= TARGET).sort()) await apply(f);
assert.ok(!errs.some(x => x.startsWith('202612180010') || x.startsWith('202612180005')), errs.join(' | '));
const def = await one(`select pg_get_functiondef('public.fco_admin_account_reset(uuid, boolean)'::regprocedure)`);
assert.ok(def.includes("to_regclass('public.fco_dcss_day_points')") && def.includes('fco_tcss_players') && def.includes('fco_reset_boards(p_user)'), 'đã vá thân hàm, giữ bản vá 0003');
// Chạy lại file: không vá chồng.
await apply(TARGET);
assert.equal(await one(`select pg_get_functiondef('public.fco_admin_account_reset(uuid, boolean)'::regprocedure)`), def, 'chạy lại không đổi');

const ADMIN = '00000000-0000-0000-0000-0000000000b1', P = '00000000-0000-0000-0000-0000000000b2';
for (const [id, mail] of [[ADMIN, 'resetsafeadmin'], [P, 'resetsafeplayer']]) {
  await db.query('insert into auth.users(id, email) values ($1, $2)', [id, `${mail}@gmail.com`]);
  await db.query('insert into public.fco_wallets(user_id) values ($1) on conflict do nothing', [id]);
}
await db.query('insert into public.fco_admins(user_id) values ($1)', [ADMIN]);
await db.query(`insert into public.fco_tcss_players(user_id, points) values ($1, 500)`, [P]);
await db.query(`insert into public.fco_tcss_log(user_id, kind, data) values ($1, 'got', '{}')`, [P]);
await db.query(`insert into public.fco_dcss_players(user_id) values ($1) on conflict do nothing`, [P]);
// Máy chủ chưa chạy 202612040019 / 202612040020 / G.O.A.T: thiếu bảng BXH + lịch sử Đường chuyền siêu sao, bảng G.O.A.T.
await db.exec(`drop trigger if exists fco_dcss_rank on public.fco_dcss_players; drop trigger if exists fco_dcss_log_reset on public.fco_dcss_players;
  drop table public.fco_dcss_day_points cascade; drop table public.fco_dcss_all_points cascade; drop table public.fco_dcss_log cascade;
  drop table if exists public.fco_goat_log cascade; drop table if exists public.fco_goat_players cascade;`);
await db.query(`select set_config('test.uid', $1, false)`, [ADMIN]);
const r = await one(`select public.fco_admin_account_reset($1, false)`, [P]);
assert.equal(r.reset, true);
assert.equal(Number(await one('select count(*) from public.fco_tcss_players where user_id = $1', [P])), 0, 'xoá tiến trình Tuyển chọn siêu sao');
assert.equal(Number(await one('select count(*) from public.fco_tcss_log where user_id = $1', [P])), 0);
assert.equal(Number(await one('select count(*) from public.fco_dcss_players where user_id = $1', [P])), 0, 'bảng có thì vẫn xoá');
console.log('fco-account-reset-safe: OK');
