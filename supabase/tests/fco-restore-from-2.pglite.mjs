// Khôi phục cấp thẻ từ +2 (202611280001_fco_restore_from_2.sql): node fco-restore-from-2.pglite.mjs <thư mục dự án>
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
// Chỉ chạy tới 202611280001 (202611290001 thay mức giữ bằng cấp phôi, thử ở fco-restore-to-fodder.pglite.mjs).
for (const f of readdirSync(dir).filter(f => f.endsWith('.sql') && f < '202611290001').sort()) {
  let text = readFileSync(`${dir}/${f}`, 'utf8');
  // Bỏ bước chặn 'chưa đồng bộ gói ctp-*' (máy thử không có dữ liệu kho thẻ).
  if (f.startsWith('202611220004')) text = text.replace(/if n > 0 then raise exception/, 'if false then raise exception');
  if (f.startsWith('20261122000')) text = text.replace(/do \$\$\nbegin\n  if \(select count\(\*\) from public\.fco_cat_packs[\s\S]*?end \$\$;\n/, '');
  try { await db.exec(text); } catch (e) { errs.push(f + ': ' + e.message.slice(0, 120)); try { await db.exec('rollback'); } catch {} }
}
let fails = 0;
const ok = (cond, msg) => { console.log(cond ? 'PASS' : 'FAIL', msg); if (!cond) fails++; };
ok(!errs.some(e => e.startsWith('202611280001')), 'Migration 202611280001 chạy được ' + errs.filter(e => e.startsWith('202611280001')).join(' | '));
const def = (await db.query(`select pg_get_functiondef('public.fco_inv_upgrade(text, text, text[], integer)'::regprocedure) d`)).rows[0].d;
ok(def.includes('least(5, t_level)'), 'fco_inv_upgrade: mức giữ của bản sao thấp = least(5, cấp thẻ)');
ok(!def.includes("keep := greatest(keep, (rules->>'restoreMin')::integer)"), 'không còn mức giữ theo restoreMin');
ok(def.includes("t_level >= (rules->>'restoreMin')::integer"), 'mốc áp dụng vẫn đọc restoreMin từ bộ dữ liệu');
ok(def.includes('fco_upgrade_boost'), 'giữ hệ số đập riêng từng tài khoản (202611180018)');
const again = await (async () => { try { await db.exec(readFileSync(`${dir}/202611280001_fco_restore_from_2.sql`, 'utf8')); return true; } catch (e) { return e.message; } })();
ok(again === true, 'Chạy lại lần hai không lỗi ' + (again === true ? '' : again));
console.log(fails ? `${fails} lỗi` : 'TẤT CẢ ĐẠT'); process.exit(fails ? 1 : 0);