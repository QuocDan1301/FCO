// 1 tài khoản – 1 thiết bị (202612030002_fco_single_device.sql). Chạy: node fco-single-device.pglite.mjs <thư mục dự án>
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
const target = '202612030002_fco_single_device.sql';
for (const f of readdirSync(dir).filter(f => f.endsWith('.sql')).sort()) {
  let text = readFileSync(`${dir}/${f}`, 'utf8');
  if (f.startsWith('202611220004')) text = text.replace(/if n > 0 then raise exception/, 'if false then raise exception');
  if (f.startsWith('20261122000')) text = text.replace(/do \$\$\nbegin\n  if \(select count\(\*\) from public\.fco_cat_packs[\s\S]*?end \$\$;\n/, '');
  if (f === target) { await db.exec(text); continue; }
  try { await db.exec(text); } catch { try { await db.exec('rollback'); } catch {} }
}
await db.exec(readFileSync(`${dir}/${target}`, 'utf8')); // chạy lại được
let fails = 0; const ok = (c, m) => { console.log(c ? 'PASS' : 'FAIL', m); if (!c) fails++; };
const A = '22222222-2222-2222-2222-222222222222', B = '33333333-3333-3333-3333-333333333333';
const s1 = 'aaaaaaaa-0000-0000-0000-000000000001', s2 = 'aaaaaaaa-0000-0000-0000-000000000002', s3 = 'aaaaaaaa-0000-0000-0000-000000000003', sB = 'bbbbbbbb-0000-0000-0000-000000000001';
await db.exec('alter table auth.users disable trigger user');
await db.exec(`insert into auth.users (id, email) values ('${A}', 'a@gmail.com'), ('${B}', 'b@gmail.com');
  insert into auth.sessions (id, user_id, created_at) values ('${s1}', '${A}', now() - interval '2 hours'), ('${sB}', '${B}', now() - interval '1 hour');`);
const as = async (uid, sid) => { const jwt = { role: 'authenticated', ...(sid ? { session_id: sid } : {}) }; await db.exec(`select set_config('test.uid', '${uid}', false), set_config('test.jwt', '${JSON.stringify(jwt)}', false), set_config('request.jwt.claims', '${JSON.stringify(jwt)}', false)`); };
const err = async sql => { try { await db.query(sql); return ''; } catch (e) { return e.message; } };
const val = async sql => (await db.query(sql)).rows[0].v;
const sessions = async uid => (await db.query(`select id from auth.sessions where user_id = '${uid}' order by id`)).rows.map(r => r.id);

await as(A, s1);
ok((await err('select public.fco_require_user()')) === '', 'chỉ một máy đăng nhập: chơi bình thường');
ok((await val('select public.fco_session_superseded() as v')) === false, 'fco_session_superseded = false khi là phiên duy nhất');
ok((await val("select (public.fco_session_claim() ->> 'closed')::int as v")) === 0, 'claim khi không có phiên nào khác: không xoá gì');

// Máy thứ hai đăng nhập (phiên s2 tạo sau s1) — CHƯA kịp gọi claim: máy chủ vẫn tự chặn máy cũ.
await db.exec(`insert into auth.sessions (id, user_id, created_at) values ('${s2}', '${A}', now() - interval '1 minute')`);
ok((await err('select public.fco_require_user()')).includes('FCO_OTHER_DEVICE'), 'máy cũ: fco_require_user báo FCO_OTHER_DEVICE ngay khi có phiên mới hơn');
ok((await err('select public.fco_require_account()')).includes('FCO_OTHER_DEVICE'), 'máy cũ: fco_require_account cũng chặn');
ok((await err("select public.fco_commit_save('{}'::jsonb, 0)")).includes('FCO_OTHER_DEVICE'), 'máy cũ: lưu tiến trình (fco_commit_save) bị từ chối');
ok((await val('select public.fco_session_superseded() as v')) === true, 'máy cũ: fco_session_superseded = true');
ok((await err('select public.fco_session_claim()')).includes('FCO_OTHER_DEVICE'), 'máy cũ không giành lại được bằng claim');
ok((await sessions(A)).length === 2, 'claim bị từ chối không xoá phiên nào');

await as(A, s2);
ok((await err('select public.fco_require_user()')) === '', 'máy mới: chơi bình thường');
ok(!(await err("select public.fco_commit_save('{}'::jsonb, 0)")).includes('FCO_OTHER_DEVICE'), 'máy mới: lưu tiến trình không bị chặn vì thiết bị');
ok((await val("select (public.fco_session_claim() ->> 'closed')::int as v")) === 1, 'máy mới claim: đóng 1 phiên cũ');
ok(JSON.stringify(await sessions(A)) === JSON.stringify([s2]), 'chỉ còn phiên của máy mới');
ok((await sessions(B)).length === 1, 'phiên của tài khoản khác không bị đụng tới');
ok((await val("select (public.fco_session_claim() ->> 'closed')::int as v")) === 0, 'gọi claim lần nữa: không xoá gì thêm');

await as(A, s1);
ok((await err('select public.fco_require_user()')).includes('FCO_OTHER_DEVICE'), 'máy cũ (phiên đã bị xoá, JWT còn hạn): vẫn bị chặn');
ok((await err('select public.fco_session_claim()')).includes('FCO_OTHER_DEVICE'), 'phiên đã bị xoá không claim lại được');

await as(B, sB);
ok((await err('select public.fco_require_user()')) === '', 'tài khoản khác không bị ảnh hưởng');

// Máy cũ đăng nhập lại → tới lượt máy kia bị out.
await db.exec(`insert into auth.sessions (id, user_id, created_at) values ('${s3}', '${A}', now())`);
await as(A, s3);
ok((await err('select public.fco_require_user()')) === '', 'đăng nhập lại ở máy cũ (phiên mới s3): chơi được');
await as(A, s2);
ok((await err('select public.fco_require_user()')).includes('FCO_OTHER_DEVICE'), 'máy kia (s2) giờ bị out');

// Hai phiên trùng thời điểm tạo: đúng một phiên được chơi.
await db.exec(`delete from auth.sessions where user_id = '${A}'; insert into auth.sessions (id, user_id, created_at) values ('${s1}', '${A}', '2026-12-03 10:00+07'), ('${s2}', '${A}', '2026-12-03 10:00+07')`);
await as(A, s1); const tie1 = await err('select public.fco_require_user()');
await as(A, s2); const tie2 = await err('select public.fco_require_user()');
ok(tie1.includes('FCO_OTHER_DEVICE') && tie2 === '', 'trùng thời điểm tạo: chỉ một phiên qua');

await as(A, null);
ok((await err('select public.fco_require_user()')) === '', 'JWT không có session_id: bỏ qua kiểm tra thiết bị');
await as('', null);
ok((await err('select public.fco_require_user()')).includes('Authentication required'), 'chưa đăng nhập: vẫn báo Authentication required');
ok((await val('select public.fco_session_superseded() as v')) === false, 'chưa đăng nhập: fco_session_superseded = false (không lộ gì)');

await db.exec(`update auth.users set banned_until = now() + interval '1 day' where id = '${A}'`);
await as(A, s1);
ok((await err('select public.fco_require_user()')).includes('FCO_ACCOUNT_LOCKED'), 'tài khoản bị khoá: vẫn báo FCO_ACCOUNT_LOCKED trước');

ok((await val("select has_function_privilege('anon', 'public.fco_session_claim()', 'execute') as v")) === false, 'anon không gọi được fco_session_claim');
ok((await val("select has_function_privilege('anon', 'public.fco_session_superseded()', 'execute') as v")) === false, 'anon không gọi được fco_session_superseded');
ok((await val("select has_function_privilege('authenticated', 'public.fco_session_claim()', 'execute') and has_function_privilege('authenticated', 'public.fco_session_superseded()', 'execute') as v")) === true, 'người đã đăng nhập gọi được cả hai hàm');
console.log(fails ? `${fails} FAIL` : 'ALL PASS');
process.exit(fails ? 1 : 0);
