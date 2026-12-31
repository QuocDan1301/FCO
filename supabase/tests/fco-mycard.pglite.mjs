// Sự kiện Tạo thẻ cầu thủ của bạn (202612100021_fco_mycard.sql): node fco-mycard.pglite.mjs <thư mục dự án>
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
const MIG = '202612100021_fco_mycard.sql';
ok(!errs.some(e => e.startsWith('202612100021')), `Migration ${MIG} chạy được ${errs.filter(e => e.startsWith('202612100021')).join(' ')}`);
try { await db.exec(readFileSync(`${dir}/${MIG}`, 'utf8')); ok(true, 'chạy lại được'); } catch (e) { ok(false, 'chạy lại: ' + e.message); try { await db.exec('rollback'); } catch {} }
const ADMIN = 'eeeeeeee-0000-0000-0000-0000000000a1', P = 'eeeeeeee-0000-0000-0000-000000000001', Q = 'eeeeeeee-0000-0000-0000-000000000002', L = 'eeeeeeee-0000-0000-0000-000000000003';
for (const [u, e] of [[P, 'mycardplayeronetest@gmail.com'], [Q, 'mycardplayertwotest@gmail.com'], [L, 'mycardluxuryusertest@gmail.com'], [ADMIN, 'mycardadminusertest@gmail.com']]) await db.exec(`
  insert into auth.users(id, email) values ('${u}', '${e}');
  insert into public.fco_wallets(user_id) values ('${u}') on conflict (user_id) do nothing;
  insert into public.fco_verified_accounts(user_id) values ('${u}') on conflict do nothing;
`);
await db.query(`insert into public.fco_admins(user_id) values ($1)`, [ADMIN]);
const as = async uid => db.query(`select set_config('test.uid', $1, false)`, [uid]);
const call = async (uid, sql, params = []) => { await as(uid); try { return { r: (await db.query(`select ${sql} as r`, params)).rows[0].r }; } catch (e) { return { e: e.message } } };
const topup = (uid, fc, at) => db.query(`insert into public.fco_fc_ledger(user_id, delta, balance, reason, created_at) values ($1, $2, 0, 'admin', $3)`, [uid, fc, at]);

// Ngưỡng OVR: 10k → 130, mỗi 10k +2, tối đa 136.
const ovr = async fc => (await db.query(`select public.fco_mycard_max_ovr($1::bigint) as v`, [fc])).rows[0].v;
ok(await ovr(9999) === null && await ovr(10000) === 130 && await ovr(19999) === 130 && await ovr(20000) === 132 && await ovr(30000) === 134 && await ovr(40000) === 136 && await ovr(900000) === 136, 'mốc OVR 130/132/134/136');

// Chỉ tính nạp trong đợt (từ 00:00 10/12/2026 giờ VN), không tính lý do khác.
await topup(P, 5000, '2026-12-09 23:59:00+07');   // tổng nạp < 50.000 FC, kẻo tự lên Luxury (202612140001) và có vé vạn năng
await topup(P, 15000, '2026-12-10 00:00:00+07');
await db.query(`insert into public.fco_fc_ledger(user_id, delta, balance, reason, created_at) values ($1, 90000, 0, 'topup_bonus', now())`, [P]);
let me = await call(P, `public.fco_mycard_me()`);
ok(me.r && me.r.fc === 15000 && me.r.maxOvr === 130 && me.r.universal === false && me.r.normalUsed === null, 'chỉ tính nạp trong đợt: 15.000 FC → vé 130 ' + JSON.stringify(me.r ?? me.e));
ok(me.r?.startsAt === Date.parse('2026-12-10T00:00:00+07:00') && me.r?.endsAt === null, 'đợt bắt đầu 00:00 10/12/2026');
await topup(P, 20000, '2026-12-11 10:00:00+07');
me = await call(P, `public.fco_mycard_me()`);
ok(me.r?.fc === 35000 && me.r?.maxOvr === 134, '35.000 FC → 134');
await topup(P, -30000, '2026-12-11 11:00:00+07');
me = await call(P, `public.fco_mycard_me()`);
ok(me.r?.fc === 5000 && me.r?.maxOvr === null, 'thu hồi nạp → mất vé');
await topup(P, 40000, '2026-12-11 12:00:00+07');

// Luxury trở lên: vé vạn năng.
await db.exec(`update public.fco_wallets set account_tier = 'luxury', account_tier_until = null where user_id = '${L}'`);
me = await call(L, `public.fco_mycard_me()`);
ok(me.r?.universal === true && me.r?.maxOvr === null && me.r?.tier === 'luxury', 'Luxury có vé vạn năng ' + JSON.stringify(me.r ?? me.e));
await db.exec(`update public.fco_wallets set account_tier = 'premium' where user_id = '${Q}'`);
ok((await call(Q, `public.fco_mycard_me()`)).r?.universal === false, 'Premium không có vé vạn năng');

// Quyền: người chơi không gọi được lệnh admin; chưa xác nhận tài khoản thì bị chặn.
ok(!!(await call(P, `public.fco_admin_mycard_list()`)).e, 'người chơi không xem được danh sách admin');
ok(!!(await call(P, `public.fco_admin_mycard_use($1::uuid, 'normal', true, 130, '')`, [P])).e, 'người chơi không tự đánh dấu vé');
await db.exec(`delete from public.fco_verified_accounts where user_id = '${Q}'`);
ok(((await call(Q, `public.fco_mycard_me()`)).e ?? '').includes('FCO_NOT_VERIFIED'), 'chưa xác nhận tài khoản thì bị chặn');

// Admin: danh sách gồm P (đủ nạp) và L (Luxury), không có Q.
let list = await call(ADMIN, `public.fco_admin_mycard_list()`);
const ids = (list.r?.players ?? []).map(p => p.id);
ok(ids.includes(P) && ids.includes(L) && !ids.includes(Q), 'danh sách admin: người có vé ' + JSON.stringify(list.r ?? list.e).slice(0, 300));
ok(list.r?.players.find(p => p.id === P)?.name === 'mycardplayeronetest@gmail.com' || typeof list.r?.players.find(p => p.id === P)?.name === 'string', 'có tên đăng nhập');
// Đánh dấu dùng vé.
let u = await call(ADMIN, `public.fco_admin_mycard_use($1::uuid, 'normal', true, 137, '')`, [P]);
ok((u.e ?? '').includes('FCO_MYCARD_OVR'), 'vé thường không cho OVR vượt mức (137 > 136)');
u = await call(ADMIN, `public.fco_admin_mycard_use($1::uuid, 'universal', true, 150, '')`, [Q]);
ok((u.e ?? '').includes('FCO_MYCARD_NO_TICKET'), 'không có vé vạn năng thì không đánh dấu được');
u = await call(ADMIN, `public.fco_admin_mycard_use($1::uuid, 'normal', true, 136, 'Thẻ ST 136')`, [P]);
ok(!u.e && u.r.players.find(p => p.id === P)?.normalUsed?.ovr === 136, 'đánh dấu vé thường đã dùng ' + (u.e ?? ''));
u = await call(ADMIN, `public.fco_admin_mycard_use($1::uuid, 'universal', true, 150, '')`, [L]);
ok(!u.e, 'đánh dấu vé vạn năng Luxury');
me = await call(P, `public.fco_mycard_me()`);
ok(me.r?.normalUsed?.ovr === 136 && typeof me.r?.normalUsed?.at === 'number', 'người chơi thấy vé đã dùng');
u = await call(ADMIN, `public.fco_admin_mycard_use($1::uuid, 'normal', false)`, [P]);
ok(!u.e && (await call(P, `public.fco_mycard_me()`)).r?.normalUsed === null, 'trả lại vé');
// Đổi khung giờ đợt.
u = await call(ADMIN, `public.fco_admin_mycard_event('2026-12-11 11:30:00+07'::timestamptz, null)`);
ok(!u.e && (await call(P, `public.fco_mycard_me()`)).r?.fc === 40000, 'đổi giờ bắt đầu → tính lại');
ok(!!(await call(ADMIN, `public.fco_admin_mycard_event('2026-12-11'::timestamptz, '2026-12-10'::timestamptz)`)).e, 'giờ kết thúc phải sau giờ bắt đầu');
// Xoá tài khoản → xoá sổ vé.
await db.exec(`delete from auth.users where id = '${L}'`);
ok((await db.query(`select count(*)::int n from public.fco_mycard_uses where user_id = $1`, [L])).rows[0].n === 0, 'xoá tài khoản xoá sổ vé');

console.log(fails ? `CÓ ${fails} LỖI` : 'TẤT CẢ ĐẠT');
process.exit(fails ? 1 : 0);
