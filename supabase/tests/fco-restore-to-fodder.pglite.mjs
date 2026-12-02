// Khôi phục về cấp phôi (202611290001_fco_restore_to_fodder_level.sql): node fco-restore-to-fodder.pglite.mjs <thư mục dự án>
import { PGlite } from '@electric-sql/pglite';
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto';
import { readFileSync, readdirSync } from 'node:fs';
const root = process.argv[2];
const db = new PGlite({ extensions: { pgcrypto } });
const BOOT = `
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
`;
await db.exec(BOOT);
const dir = `${root}/supabase/migrations`;
const errs = [];
for (const f of readdirSync(dir).filter(f => f.endsWith('.sql')).sort()) {
  let text = readFileSync(`${dir}/${f}`, 'utf8');
  // Bỏ bước chặn 'chưa đồng bộ gói ctp-*' (máy thử không có dữ liệu kho thẻ).
  if (f.startsWith('202611220004')) text = text.replace(/if n > 0 then raise exception/, 'if false then raise exception');
  if (f.startsWith('20261122000')) text = text.replace(/do \$\$\nbegin\n  if \(select count\(\*\) from public\.fco_cat_packs[\s\S]*?end \$\$;\n/, '');
  try { await db.exec(text); } catch (e) { errs.push(f + ': ' + e.message.slice(0, 120)); try { await db.exec('rollback'); } catch {} }
}
let fails = 0;
const ok = (cond, msg) => { console.log(cond ? 'PASS' : 'FAIL', msg); if (!cond) fails++; };
const mine = errs.filter(e => e.startsWith('202611290001'));
ok(!mine.length, 'Migration 202611290001 chạy được ' + mine.join(' | '));
const def = (await db.query(`select pg_get_functiondef('public.fco_inv_upgrade(text, text, text[], integer)'::regprocedure) d`)).rows[0].d;
const n = (s) => def.split(s).length - 1;
ok(n("keep := greatest(keep, (mat->>'level')::integer)") === 2, 'phôi thấp hơn 1 cấp và thấp hơn từ 2 cấp: giữ đúng cấp phôi');
ok(def.includes("if (mat->>'level')::integer >= t_level then power := power + 1; keep := greatest(keep, t_level);"), 'phôi bằng / cao hơn: giữ nguyên cấp thẻ chính');
ok(!def.includes('least(5, t_level)') && !def.includes("keep := greatest(keep, (rules->>'restoreMin')::integer)"), 'không còn mức giữ +5 / restoreMin');
ok(def.includes('.85') && def.includes('then .5 else .2'), 'cơ hội 85% / 50% / 20% giữ nguyên');
ok(def.includes("t_level >= (rules->>'restoreMin')::integer"), 'mốc áp dụng vẫn đọc restoreMin');
ok(def.includes('fco_upgrade_boost'), 'giữ hệ số đập riêng từng tài khoản (202611180018)');
ok(def.includes('keep > drop_to'), 'mức giữ không cao hơn mức rớt thì rớt thường');
const again = await (async () => { try { await db.exec(readFileSync(`${dir}/202611290001_fco_restore_to_fodder_level.sql`, 'utf8')); return true; } catch (e) { return e.message; } })();
ok(again === true, 'Chạy lại lần hai không lỗi ' + (again === true ? '' : again));
// Máy chủ chưa chạy 202611280001 (còn mức giữ theo restoreMin): migration vẫn sửa được.
const db2 = new PGlite({ extensions: { pgcrypto } });
await db2.exec(BOOT);
const errs2 = [];
for (const f of readdirSync(dir).filter(f => f.endsWith('.sql') && f !== '202611280001_fco_restore_from_2.sql').sort()) {
  let text = readFileSync(`${dir}/${f}`, 'utf8');
  if (f.startsWith('202611220004')) text = text.replace(/if n > 0 then raise exception/, 'if false then raise exception');
  if (f.startsWith('20261122000')) text = text.replace(/do \$\$\nbegin\n  if \(select count\(\*\) from public\.fco_cat_packs[\s\S]*?end \$\$;\n/, '');
  try { await db2.exec(text); } catch (e) { errs2.push(f + ': ' + e.message.slice(0, 120)); try { await db2.exec('rollback'); } catch {} }
}
const def2 = (await db2.query(`select pg_get_functiondef('public.fco_inv_upgrade(text, text, text[], integer)'::regprocedure) d`)).rows[0].d;
ok(!errs2.some(e => e.startsWith('202611290001')) && def2.split("keep := greatest(keep, (mat->>'level')::integer)").length - 1 === 2 && !def2.includes("(rules->>'restoreMin')::integer); end if;"), 'Bỏ qua 202611280001 vẫn sửa được ' + errs2.filter(e => e.startsWith('202611290001')).join(' | '));
console.log(fails ? `${fails} lỗi` : 'TẤT CẢ ĐẠT'); process.exit(fails ? 1 : 0);
