// Chạy lại file gộp 0026 sau 0030 làm trang nạp đẩy game ra; 202612250002 sửa. Chạy: node fco-session-pages-fix.pglite.mjs <thư mục dự án>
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
for (const f of readdirSync(dir).filter(f => f.endsWith('.sql') && f < '202612250002').sort()) {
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

const FIX = readFileSync(`${dir}/202612250002_fco_session_pages_fix.sql`, 'utf8'), OLD = readFileSync(`${dir}/202612240026_fco_missing_bundle.sql`, 'utf8');
const origin = o => db.exec(`select set_config('request.headers', '${o ? JSON.stringify({ origin: o }) : ''}', false)`);
const GAME = 'https://tfcvip.com', NAP = 'https://napthe.tfcvip.com';
const report = async () => { const all = await db.exec(FIX); return Object.values(all[all.length - 1].rows[0]); };
const gameCall = async () => { await origin(GAME); await as(A, s1); await path('fco_inv_open'); return hint('select public.fco_require_account()'); };
const reset = async () => { await db.exec(`delete from public.fco_session_marks; delete from auth.sessions where user_id = '${A}'`); await login(s1, '2 hours'); await origin(GAME); await as(A, s1); await path('fco_session_claim'); await db.query('select public.fco_session_claim()'); };

// --- 1. Tái hiện: chạy 0026 (đúng đoạn hàm phiên) sau 0030 rồi đăng nhập trang nạp
await db.exec(OLD.slice(OLD.indexOf('create or replace function public.fco_session_superseded()', OLD.indexOf('-- Phiên đang gọi có còn')), OLD.indexOf('-- ══════════ 202612040012')));
await reset(); await login(s2); await origin(NAP); await as(A, s2); await path('fco_session_page'); await db.query('select public.fco_session_page()');
ok((await gameCall()).startsWith('FCO_OTHER_DEVICE'), 'TÁI HIỆN: 0026 chạy sau 0030 → vào trang nạp là game bị out');

// --- 2. Sửa: cùng hai phiên đó, game chơi tiếp được ngay
let rep = await report(); ok(rep[0].startsWith('BỊ FILE CŨ ĐÈ') && rep[1] === 'ĐÚNG', `bảng kết quả báo đúng nguyên nhân: ${rep.join(' | ')}`);
ok(await gameCall() === '', 'sau khi sửa: game chơi được, trang nạp vẫn mở');
rep = await report(); ok(rep[0].startsWith('ĐÚNG') && rep[1] === 'ĐÚNG', 'chạy lại: báo luật đã đúng từ trước');

// --- 3. Tab trang nạp còn bản cũ (gọi fco_session_claim như game)
await reset(); await login(s2); await origin(NAP); await as(A, s2); await path('fco_session_claim'); await db.query('select public.fco_session_claim()');
ok((await kind(s2)).kind === 'page' && await gameCall() === '', 'trang nạp bản cũ: vẫn tính là page, game không bị out');
await db.exec(`update public.fco_session_marks set kind = 'game', game_since = now() where session_id = '${s2}'`);
ok((await gameCall()).startsWith('FCO_OTHER_DEVICE'), '(phiên trang nạp lỡ mang loại game thì game bị out)');
await origin(NAP); await as(A, s2); await path('fco_session_page'); await db.query('select public.fco_session_page()');
ok((await kind(s2)).kind === 'page' && await gameCall() === '', 'mở lại trang nạp: trả về page, game chơi được');
await origin(NAP); await as(A, s2); await path('fco_topup_my_orders'); ok(await err('select public.fco_require_account()') === '', 'trang nạp vẫn tạo / xem đơn được');
await path('fco_inv_open'); ok((await err('select public.fco_require_account()')).includes('FCO_PAGE_SESSION'), 'phiên trang nạp không chơi được');

// --- 4. Hai máy cùng chơi vẫn chỉ một; Quản trị cùng trình duyệt với game vẫn là game; địa chỉ lạ không được coi là trang nạp
await login(s3); await origin(GAME); await as(A, s3); await path('fco_session_claim'); await db.query('select public.fco_session_claim()');
ok(await gameCall() === 'FCO_OTHER_DEVICE|other', 'máy thứ hai vào game: máy cũ bị out như cũ');
await origin(GAME); await as(A, s3); await path('fco_session_page'); await db.query('select public.fco_session_page()'); ok((await kind(s3)).kind === 'game', 'mở Quản trị cùng trình duyệt: phiên vẫn là game');
for (const [o, want] of [[NAP, true], ['https://fco-nap.abc.workers.dev', true], ['https://1a2b-fco-nap.abc.workers.dev', true], [GAME, false], ['https://napthe.tfcvip.com.xau.vn', false], ['https://xau.vn/fco-nap.a.workers.dev', false], ['', false]])
  { await origin(o); ok((await val('select public.fco_page_origin() as v')) === want, `địa chỉ ${o || '(trống)'}: ${want ? 'trang nạp' : 'không phải'}`); }
ok((await val("select not has_function_privilege('anon','public.fco_page_origin()','execute') as v")) === true, 'quyền fco_page_origin');
const miss = JSON.stringify((await db.query(readFileSync(`${root}/supabase/queries/kiem-tra-thieu-migration.sql`, 'utf8'))).rows);
ok(!/202612250002|202612240030/.test(miss), 'câu kiểm tra thiếu migration: 0030 và file này đều có');
console.log(fails ? `${fails} FAIL` : 'ALL PASS');
process.exit(fails ? 1 : 0);
