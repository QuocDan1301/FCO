// Mã xác nhận tài khoản (202612100020_fco_account_verify.sql): node fco-account-verify.pglite.mjs <thư mục dự án>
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
const strip = text => text.replace(/do \$\$\nbegin\n  if \(select count\(\*\) from public\.fco_cat_packs[\s\S]*?end \$\$;\n/, '');
const files = readdirSync(dir).filter(f => f.endsWith('.sql')).sort();
for (const f of files) {
  let text = readFileSync(`${dir}/${f}`, 'utf8').replace(/\r\n/g, '\n');
  if (f.startsWith('202611220004')) text = text.replace(/if n > 0 then raise exception/, 'if false then raise exception');
  if (f.startsWith('20261122000') || f.startsWith('202612040002') || f.startsWith('202612040004') || f.startsWith('202612040006') || f.startsWith('202612040009') || f.startsWith('202612040011')) text = strip(text);
  if (f.startsWith('202612040011')) text = text.replace('if n < 59 then', 'if false then'); // máy thử không có thẻ NARUTO / TSUBASA
  if (f.startsWith('202612040014')) text = text.replace('if not exists (select 1 from public.fco_cat_players where id = 4684) then', 'if false then'); // máy thử không có G. Bale ML
  if (f.startsWith('202612040016') || f.startsWith('202612040019')) text = text.replaceAll('if have < need then', 'if false then'); // máy thử không có gói dcssm-* / thẻ EL của quà mốc
  if (f.startsWith('202612040021')) text = text.replace("if not exists (select 1 from public.fco_cat_packs where id = 'dcsst-tkl-c5-13') then", 'if false then'); // máy thử không có gói dcsst-tkl-c5-13
  if (f.startsWith('202612040022')) text = text.replace("'dcsst-tkl-c5-13')) < 3 then", "'dcsst-tkl-c5-13')) < 0 then"); // máy thử không có gói dcsst-ty26-all-12 / c4-11
  try { await db.exec(text); } catch (e) { errs.push(f + ': ' + e.message.slice(0, 200)); try { await db.exec('rollback'); } catch {} }
}
let fails = 0;
const ok = (cond, msg) => { console.log(cond ? 'PASS' : 'FAIL', msg); if (!cond) fails++; };
const MIG = '202612100020_fco_account_verify.sql';
ok(!errs.some(e => e.startsWith('202612100020')), `Migration ${MIG} chạy được ${errs.filter(e => e.startsWith('202612100020')).join(' ')}`);
try { await db.exec(readFileSync(`${dir}/${MIG}`, 'utf8')); ok(true, 'chạy lại được'); } catch (e) { ok(false, 'chạy lại: ' + e.message); try { await db.exec('rollback'); } catch {} }
const ADMIN = 'eeeeeeee-0000-0000-0000-0000000000a1', P = 'eeeeeeee-0000-0000-0000-000000000001', Q = 'eeeeeeee-0000-0000-0000-000000000002', R = 'eeeeeeee-0000-0000-0000-000000000003';
for (const [u, e] of [[P, 'verifyplayeronetest@gmail.com'], [Q, 'verifyplayertwotest@gmail.com'], [R, 'verifyplayerthreetest@gmail.com'], [ADMIN, 'verifyadminusertest@gmail.com']]) await db.exec(`
  insert into auth.users(id, email) values ('${u}', '${e}');
  insert into public.fco_wallets(user_id) values ('${u}') on conflict (user_id) do nothing;
  update public.fco_wallets set fc = 1000 where user_id = '${u}';
`);
await db.query(`insert into public.fco_admins(user_id) values ($1)`, [ADMIN]);
const as = async uid => db.query(`select set_config('test.uid', $1, false)`, [uid]);
const call = async (uid, sql, params = []) => { await as(uid); try { return { r: (await db.query(`select ${sql} as r`, params)).rows[0].r }; } catch (e) { return { e: e.message } } };

// Chưa xác nhận: bị chặn mọi thao tác game, trạng thái báo verified=false; admin không bị chặn.
let st = await call(P, `public.fco_maintenance_state()`);
ok(st.r && st.r.verified === false && st.r.bypass === false, 'người chơi mới: verified = false ' + JSON.stringify(st.r ?? st.e));
let w = await call(P, `public.fco_require_user()`);
ok(w.e && w.e.includes('FCO_NOT_VERIFIED'), 'chưa xác nhận: fco_require_user báo FCO_NOT_VERIFIED ' + (w.e ?? ''));
const wj = await call(P, `public.fco_wallet_json('${P}'::uuid)`);
st = await call(ADMIN, `public.fco_maintenance_state()`);
ok(st.r?.verified === true, 'admin: verified = true');
ok(!(await call(ADMIN, `public.fco_require_user()`)).e, 'admin không bị chặn');
// Tạm dừng / bảo trì vẫn báo trước (thứ tự lỗi cũ giữ nguyên).
await db.exec(`update public.fco_maintenance set enabled = true where id = 1`);
w = await call(P, `public.fco_require_user()`);
ok(w.e?.includes('FCO_MAINTENANCE'), 'đang bảo trì: vẫn báo FCO_MAINTENANCE trước');
await db.exec(`update public.fco_maintenance set enabled = false where id = 1`);

// Người chơi không gọi được lệnh admin.
ok((await call(P, `public.fco_admin_verify_create(3, '')`)).e, 'người chơi không tạo được mã');
ok((await call(P, `public.fco_admin_verify_codes()`)).e, 'người chơi không xem được danh sách mã');
// Admin tạo mã.
const c = await call(ADMIN, `public.fco_admin_verify_create(3, 'Đợt 1')`);
ok(!c.e && c.r.created.length === 3 && c.r.created.every(x => /^[A-HJ-NP-Z2-9]{5}-[A-HJ-NP-Z2-9]{5}$/.test(x)), 'admin tạo 3 mã XXXXX-XXXXX ' + (c.e ?? JSON.stringify(c.r?.created)));
ok(c.r.codes.length === 3 && c.r.codes.every(x => x.note === 'Đợt 1' && !x.usedBy && /^[0-9a-f]{64}$/.test(x.hash)) && c.r.unverified === 3 && c.r.required === true, 'danh sách: 3 mã chưa dùng, 3 tài khoản chưa xác nhận');
const raw = (await db.query(`select string_agg(code_hash || hint, ',') s from public.fco_verify_codes`)).rows[0].s;
ok(!c.r.created.some(x => raw.includes(x.replace('-', ''))), 'máy chủ không lưu mã nguyên văn');
const [c1, c2, c3] = c.r.created;
ok((await call(ADMIN, `public.fco_admin_verify_create(0, '')`)).e && (await call(ADMIN, `public.fco_admin_verify_create(101, '')`)).e, 'số mã ngoài 1–100 bị từ chối');

// Nhập sai → còn lần thử; nhập đúng (chữ thường, không gạch) → xác nhận.
let v = await call(P, `public.fco_verify_redeem($1)`, ['SAI-MA-NAY']);
ok(!v.e && v.r.ok === false && v.r.reason === 'wrong' && v.r.left === 4, 'sai mã: còn 4 lần ' + JSON.stringify(v.r ?? v.e));
v = await call(P, `public.fco_verify_redeem($1)`, [c1.replace('-', '').toLowerCase()]);
ok(v.r?.ok === true, 'đúng mã (chữ thường, không gạch nối): xác nhận ' + JSON.stringify(v.r ?? v.e));
ok((await call(P, `public.fco_maintenance_state()`)).r.verified === true && !(await call(P, `public.fco_require_user()`)).e, 'đã xác nhận: vào game được');
ok((await call(P, `public.fco_verify_redeem($1)`, ['bất kỳ'])).r.ok === true, 'đã xác nhận rồi: nhập lại không sao');
// Mã đã dùng: tài khoản khác nhập báo 'used'.
v = await call(Q, `public.fco_verify_redeem($1)`, [c1]);
ok(v.r?.ok === false && v.r.reason === 'used', 'mã đã dùng: tài khoản khác bị từ chối (used)');
// Danh sách ghi người dùng.
let L = (await call(ADMIN, `public.fco_admin_verify_codes()`)).r;
const used = L.codes.find(x => x.usedBy);
ok(used && used.usedBy && used.usedAt && L.verified === 1 && L.unverified === 2, 'danh sách: mã đã dùng ghi tên đăng nhập + giờ; 1 đã / 2 chưa xác nhận ' + JSON.stringify(used));
// Xoá: mã đã dùng không xoá được, mã chưa dùng xoá được → nhập không còn hiệu lực.
const unusedHash = L.codes.find(x => !x.usedBy).hash;
L = (await call(ADMIN, `public.fco_admin_verify_delete($1)`, [used.hash])).r;
ok(L.codes.length === 3, 'mã đã dùng không bị xoá');
L = (await call(ADMIN, `public.fco_admin_verify_delete($1)`, [unusedHash])).r;
ok(L.codes.length === 2, 'xoá mã chưa dùng');
const left2 = [c2, c3].filter(x => L.codes.some(k => k.hint.startsWith(x.slice(0, 3))));

// Sai 5 lần → khoá 15 phút, kể cả mã đúng cũng không nhận khi đang khoá.
for (let i = 0; i < 4; i++) await call(Q, `public.fco_verify_redeem($1)`, ['WRONG' + i]);
v = await call(Q, `public.fco_verify_redeem($1)`, ['WRONGX']);
ok(v.r?.ok === false && v.r.lockedUntil > Date.now() + 14 * 60e3, 'sai 5 lần: khoá ~15 phút ' + JSON.stringify(v.r));
const good = c2;   // có thể đã bị xoá ở trên → thử cả 2 mã còn lại
v = await call(Q, `public.fco_verify_redeem($1)`, [good]);
ok(v.r?.ok === false && v.r.reason === 'locked', 'đang khoá: mã đúng cũng chưa nhận');
await db.exec(`update public.fco_verify_fails set locked_until = now() - interval '1 second' where user_id = '${Q}'`);
let okQ = false;
for (const k of [c2, c3]) { const t = await call(Q, `public.fco_verify_redeem($1)`, [k]); if (t.r?.ok) { okQ = true; break; } }
ok(okQ, 'hết khoá: mã còn hiệu lực nhận được');

// Admin tắt yêu cầu → R (chưa xác nhận) vào được; bật lại → bị chặn lại.
ok((await call(P, `public.fco_admin_verify_required(false)`)).e, 'người chơi không tắt được yêu cầu');
L = (await call(ADMIN, `public.fco_admin_verify_required(false)`)).r;
ok(L.required === false && !(await call(R, `public.fco_require_user()`)).e && (await call(R, `public.fco_maintenance_state()`)).r.verified === true, 'tắt yêu cầu: tài khoản chưa xác nhận vào được');
await call(ADMIN, `public.fco_admin_verify_required(true)`);
ok((await call(R, `public.fco_require_user()`)).e?.includes('FCO_NOT_VERIFIED'), 'bật lại: chặn lại');
// Một lệnh game thật (đọc ví) bị chặn với R, chạy với P.
const gameFn = (await db.query(`select p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'fco_wallet_state'`)).rows.length ? 'public.fco_wallet_state()' : null;
if (gameFn) {
  ok((await call(R, gameFn)).e?.includes('FCO_NOT_VERIFIED'), `${gameFn}: chưa xác nhận bị chặn`);
  ok(!(await call(P, gameFn)).e, `${gameFn}: đã xác nhận chạy được`);
}
// Xoá tài khoản: dòng xác nhận xoá theo, mã giữ lại (used_by = null).
await db.exec(`delete from auth.users where id = '${P}'`);
L = (await call(ADMIN, `public.fco_admin_verify_codes()`)).r;
ok(!(await db.query(`select 1 from public.fco_verified_accounts where user_id = '${P}'`)).rows.length, 'xoá tài khoản: xoá dòng xác nhận');

console.log(fails ? `\n${fails} FAIL` : '\nALL PASS');
process.exit(fails ? 1 : 0);
