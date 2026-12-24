// Phiên trang nạp / Quản trị không đẩy game ra (202612240030_fco_session_pages.sql). Chạy: node fco-session-pages.pglite.mjs <thư mục dự án>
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
const target = '202612240030_fco_session_pages.sql';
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

const path = async fn => { await db.exec(`select set_config('request.path', '${fn ? `/rpc/${fn}` : ''}', false)`); };
const hint = async sql => { try { await db.query(sql); return ''; } catch (e) { return `${e.message}|${e.hint ?? ''}`; } };
const status = () => val('select public.fco_session_status() as v');
const login = (id, ago = '0 seconds') => db.exec(`insert into auth.sessions (id, user_id, created_at) values ('${id}', '${A}', now() - interval '${ago}')`);
const kind = async id => (await db.query(`select kind, replaced from public.fco_session_marks where session_id = '${id}'`)).rows[0];
const s4 = 'aaaaaaaa-0000-0000-0000-000000000004', s5 = 'aaaaaaaa-0000-0000-0000-000000000005', s6 = 'aaaaaaaa-0000-0000-0000-000000000006';
await db.exec(`update auth.users set email_confirmed_at = now() where id = '${A}'`);
await db.exec(`create or replace function public.fco_verify_ok(p uuid) returns boolean language sql stable as $$ select true $$`).catch(() => {});

// --- Game đang mở, chưa khai (game bản cũ) rồi khai
await as(A, s1); await path('fco_wallet_state');
ok(await status() === 'ok' && await err('select public.fco_require_account()') === '', 'phiên cũ chưa khai loại: chơi bình thường');
ok((await val("select (public.fco_session_claim() ->> 'closed')::int as v")) === 0 && (await kind(s1)).kind === 'game', 'mở game: khai phiên là game');

// --- Đăng nhập trang nạp trên cùng máy, khác tên miền
await login(s2);
ok(await status() === 'ok', 'vừa đăng nhập trang nạp (chưa kịp khai): game KHÔNG bị out');
await as(A, s2); await path('fco_session_page');
await db.query('select public.fco_session_page()');
ok((await kind(s2)).kind === 'page' && await status() === 'page', 'trang nạp khai phiên là page');
await path('fco_topup_my_orders'); ok(await err('select public.fco_require_account()') === '', 'phiên page gọi được hàm nạp');
await path('fco_admin_topup_decide'); ok(await err('select public.fco_require_account()') === '', 'phiên page gọi được hàm admin');
for (const fn of ['fco_inv_open', 'fco_commit_save', 'fco_mkt_buy', 'fco_ranked_play', 'fco_inv_upgrade', 'xfco_admin_x', 'fco_administer'])
  { await path(fn); ok((await err('select public.fco_require_account()')).includes('FCO_PAGE_SESSION'), `phiên page KHÔNG chơi được: ${fn}`); }
await db.exec(`update auth.sessions set created_at = now() - interval '1 hour' where id = '${s2}'`);
await db.exec(`update auth.sessions set created_at = now() - interval '3 hours' where id = '${s1}'`);
await as(A, s1); await path('fco_inv_open');
ok(await status() === 'ok' && await err('select public.fco_require_account()') === '', 'phiên page mới hơn game và đã lâu: game vẫn chơi được');
await db.query('select public.fco_session_claim()');
ok(JSON.stringify(await sessions(A)) === JSON.stringify([s1, s2]), 'game khai lại: không xoá phiên trang nạp');

// --- Hai máy cùng chơi game vẫn chỉ một máy được chơi
await login(s3); await as(A, s3); await path('fco_session_claim');
ok((await val("select (public.fco_session_claim() ->> 'closed')::int as v")) === 1, 'máy khác mở game: đóng đúng 1 phiên game cũ');
ok(JSON.stringify(await sessions(A)) === JSON.stringify([s2, s3]), 'giữ phiên trang nạp, bỏ phiên game cũ');
await as(A, s1); await path('fco_inv_open');
ok(await status() === 'other' && await hint('select public.fco_require_account()') === 'FCO_OTHER_DEVICE|other', "máy cũ: lý do 'other'");
ok((await val('select public.fco_session_superseded() as v')) === true, 'hàm cũ fco_session_superseded vẫn báo true cho game bản cũ');
ok((await hint('select public.fco_session_claim()')).startsWith('FCO_OTHER_DEVICE'), 'máy cũ không giành lại được bằng claim');
ok((await hint('select public.fco_session_page()')).startsWith('FCO_OTHER_DEVICE'), 'máy cũ không lách bằng cách khai page');

// --- Phiên page mở game: đổi thành game, đẩy máy đang chơi
await as(A, s2); await path('fco_session_claim'); await db.query('select public.fco_session_claim()');
await path('fco_inv_open');
ok((await kind(s2)).kind === 'game' && await err('select public.fco_require_account()') === '', 'mở game bằng phiên của trang nạp: thành phiên game, chơi được');
await as(A, s3); ok(await status() === 'other', 'máy đang chơi bị out vì nơi kia vừa vào game');
await as(A, s2); await path('fco_session_page'); await db.query('select public.fco_session_page()');
ok((await kind(s2)).kind === 'game', 'mở Quản trị cùng trình duyệt với game: phiên vẫn là game');

// --- Cố ý không khai loại để chơi hai máy
await login(s4, '1 minute'); await path('fco_inv_open'); ok(await status() === 'ok', 'phiên lạ chưa khai dưới 2 phút: chưa đẩy ai');
await db.exec(`update auth.sessions set created_at = now() - interval '121 seconds' where id = '${s4}'`);
await db.exec(`update public.fco_session_marks set game_since = now() - interval '1 hour' where session_id = '${s2}'`);
ok(await status() === 'other', 'quá 2 phút không khai: tính là game, máy cũ hơn bị out (không chơi được hai máy)');
await as(A, s4); ok(await status() === 'ok', 'phiên không khai đó là phiên được chơi');

// --- Phiên bị đóng vì lý do khác
await db.query('select public.fco_session_claim()');
await db.exec(`delete from auth.sessions where id = '${s4}'`);
ok(await status() === 'closed' && await hint('select public.fco_require_account()') === 'FCO_OTHER_DEVICE|closed', "phiên bị xoá (đổi mật khẩu…): lý do 'closed'");
ok(await hint('select public.fco_session_claim()') === 'FCO_OTHER_DEVICE|closed', 'claim trên phiên đã đóng: cùng lý do');
ok(await hint('select public.fco_session_page()') === 'FCO_OTHER_DEVICE|closed', 'page trên phiên đã đóng: cùng lý do');

// --- Trùng thời điểm, tài khoản khác, khoá, quyền, dọn dấu
await login(s5, '10 minutes'); await db.exec(`update auth.sessions set created_at = '2026-12-24 10:00+07' where user_id = '${A}'`); await login(s6); await db.exec(`update auth.sessions set created_at = '2026-12-24 10:00+07' where id = '${s6}'`);
await as(A, s5); const t1 = await status(); await as(A, s6); const t2 = await status();
ok(t1 === 'other' && t2 === 'ok', 'trùng thời điểm: đúng một phiên được chơi');
await as(B, sB); ok(await status() === 'ok' && await err('select public.fco_require_account()') === '', 'tài khoản khác không bị ảnh hưởng');
await as(B, s6); ok(await status() === 'closed', 'mã phiên của người khác không dùng được');
await as(A, s6); await path('fco_session_claim'); await db.exec(`update public.fco_session_marks set at = now() - interval '8 days'`);
await db.query('select public.fco_session_claim()');
ok((await db.query('select 1 from public.fco_session_marks')).rows.length <= 2, 'dấu phiên cũ hơn 7 ngày được dọn');
await as(A, null); ok(await status() === 'ok', 'JWT không có session_id: bỏ qua');
await as('', null); ok(await status() === 'ok' && (await err('select public.fco_require_account()')).includes('Authentication required'), 'chưa đăng nhập: vẫn báo như cũ');
await db.exec(`update auth.users set banned_until = now() + interval '1 day' where id = '${A}'`); await as(A, s6);
ok((await err('select public.fco_require_account()')).includes('FCO_ACCOUNT_LOCKED'), 'tài khoản bị khoá: vẫn báo khoá');
for (const f of ['fco_session_status', 'fco_session_superseded', 'fco_session_claim', 'fco_session_page', 'fco_page_fn'])
  ok((await val(`select not has_function_privilege('anon','public.${f}()','execute') and has_function_privilege('authenticated','public.${f}()','execute') as v`)) === true, `quyền ${f}: chỉ người đã đăng nhập`);
ok((await val("select not has_table_privilege('authenticated','public.fco_session_marks','select') and not has_table_privilege('authenticated','public.fco_session_marks','insert') and (select relrowsecurity from pg_class where oid='public.fco_session_marks'::regclass) as v")) === true, 'người chơi không đọc / ghi được bảng loại phiên');
console.log(fails ? `${fails} FAIL` : 'ALL PASS');
process.exit(fails ? 1 : 0);
