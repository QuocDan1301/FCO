// Đổi mật khẩu trong Cài đặt (202612240029_fco_change_password.sql). Chạy: node fco-change-password.pglite.mjs <thư mục dự án>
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
  create table auth.sessions (id uuid primary key default gen_random_uuid(), user_id uuid references auth.users(id) on delete cascade, created_at timestamptz default now());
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
const target = '202612240029_fco_change_password.sql';
for (const f of readdirSync(dir).filter(f => f.endsWith('.sql') && f < target).sort()) { try { await db.exec(readFileSync(`${dir}/${f}`, 'utf8')); } catch { try { await db.exec('rollback'); } catch {} } }
await db.exec(readFileSync(`${dir}/${target}`, 'utf8')); await db.exec(readFileSync(`${dir}/${target}`, 'utf8'));   // chạy lại được
let fails = 0; const ok = (c, m) => { console.log(c ? 'PASS' : 'FAIL', m); if (!c) fails++; };
const A = '11111111-1111-1111-1111-111111111111', B = '22222222-2222-2222-2222-222222222222', a1 = 'aaaaaaaa-0000-0000-0000-000000000001', a2 = 'aaaaaaaa-0000-0000-0000-000000000002', b1 = 'bbbbbbbb-0000-0000-0000-000000000001';
await db.exec('alter table auth.users disable trigger user');
await db.exec(`insert into auth.users (id, email, encrypted_password) values ('${A}', 'admin@gmail.com', extensions.crypt('thu-admin-cu-01', extensions.gen_salt('bf', 4))), ('${B}', 'player@gmail.com', extensions.crypt('thu-cu-01', extensions.gen_salt('bf', 4)));
  insert into public.fco_admins (user_id) values ('${A}');
  insert into auth.sessions (id, user_id, created_at) values ('${a1}', '${A}', now() - interval '1 day'), ('${a2}', '${A}', now()), ('${b1}', '${B}', now());`);
const change = async (uid, sid, aal, old, next) => {
  const jwt = JSON.stringify({ aal, role: 'authenticated', session_id: sid });
  await db.exec(`reset role; select set_config('test.uid', '${uid}', false), set_config('test.jwt', '${jwt}', false); set role authenticated;`);
  try { return (await db.query('select public.fco_change_password($1, $2) as r', [old, next])).rows[0].r; } catch (e) { return { err: e.message }; } finally { await db.exec('reset role'); }
};
const is = async (uid, pass) => (await db.query('select encrypted_password = extensions.crypt($2, encrypted_password) as ok from auth.users where id = $1::uuid', [uid, pass])).rows[0].ok;
ok((await change(A, a2, 'aal1', 'thu-admin-cu-01', 'thu-admin-moi-01')).reason === 'mfa' && await is(A, 'thu-admin-cu-01'), 'admin chưa nhập mã: không đổi được');
ok((await change(A, a2, 'aal2', 'thu-admin-cu-01', 'ngan-11-kt')).reason === 'short', 'admin cần từ 12 ký tự');
ok((await change(A, a1, 'aal2', 'thu-admin-cu-01', 'thu-admin-moi-01')).err?.includes('FCO_OTHER_DEVICE'), 'phiên cũ đã bị thay: bị chặn');
const good = await change(A, a2, 'aal2', 'thu-admin-cu-01', 'thu-admin-moi-01');
ok(good.ok && good.closed === 1 && await is(A, 'thu-admin-moi-01') && !(await is(A, 'thu-admin-cu-01')), 'admin nhập mã + đúng mật khẩu cũ: đổi được');
ok((await db.query('select id from auth.sessions order by id')).rows.map(r => r.id).join() === [a2, b1].join(), 'phiên đang dùng còn, phiên khác của tài khoản bị đóng, người khác không ảnh hưởng');
ok(await is(B, 'thu-cu-01'), 'mật khẩu tài khoản khác giữ nguyên');
ok((await change(B, b1, 'aal1', 'thu-cu-01', 'bay-ktu')).reason === 'short' && (await change(B, b1, 'aal1', 'thu-cu-01', 'x'.repeat(73))).reason === 'long' && (await change(B, b1, 'aal1', 'thu-cu-01', null)).reason === 'short', 'mật khẩu mới quá ngắn / quá dài / trống');
ok((await change(B, b1, 'aal1', 'thu-cu-01', 'thu-cu-01')).reason === 'same', 'trùng mật khẩu cũ');
const left = []; for (let i = 0; i < 5; i++) left.push((await change(B, b1, 'aal1', 'sai', 'thu-moi-01')).left);
ok(left.join() === '4,3,2,1,0', 'sai 5 lần: đếm còn ' + left.join());
const wait = await change(B, b1, 'aal1', 'thu-cu-01', 'thu-moi-01');
ok(wait.reason === 'wait' && wait.wait === 15 && await is(B, 'thu-cu-01'), 'khoá 15 phút dù nhập đúng');
await db.exec(`update public.fco_password_tries set since = now() - interval '16 minutes' where user_id = '${B}'`);
ok((await change(B, b1, 'aal1', 'thu-cu-01', 'thu-moi-01')).ok && await is(B, 'thu-moi-01'), 'hết 15 phút: người chơi đổi được, không cần mã');
ok(!(await db.query('select 1 from public.fco_password_tries')).rows.length, 'đổi xong xoá bộ đếm');
ok(!(await db.query(`select has_function_privilege('anon', 'public.fco_change_password(text, text)', 'execute') as v`)).rows[0].v, 'anon không gọi được');
ok(!(await db.query(`select has_table_privilege('authenticated', 'public.fco_password_tries', 'select,update,delete') as v`)).rows[0].v, 'người chơi không đọc / xoá được bộ đếm');
console.log(fails ? `${fails} FAIL` : 'ALL PASS');
process.exit(fails ? 1 : 0);
