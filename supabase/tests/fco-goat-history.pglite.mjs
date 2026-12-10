// Sự kiện G.O.A.T — lịch sử nhận quà (202612100016_fco_goat_history.sql): node fco-goat-history.pglite.mjs <thư mục dự án>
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
const MIG = '202612100016_fco_goat_history.sql';
ok(!errs.some(e => e.startsWith('202612100016')), `Migration ${MIG} chạy được ${errs.filter(e => e.startsWith('202612100016')).join(' ')}`);
try { await db.exec(readFileSync(`${dir}/${MIG}`, 'utf8')); ok(true, 'chạy lại được'); } catch (e) { ok(false, 'chạy lại: ' + e.message); try { await db.exec('rollback'); } catch {} }
const ADMIN = 'eeeeeeee-0000-0000-0000-0000000000a1', P = 'eeeeeeee-0000-0000-0000-000000000001', Q = 'eeeeeeee-0000-0000-0000-000000000002';
for (const [u, e] of [[P, 'goathistoryplayerone@gmail.com'], [Q, 'goathistoryplayertwo@gmail.com'], [ADMIN, 'goathistoryadminuser@gmail.com']]) await db.exec(`
  insert into auth.users(id, email) values ('${u}', '${e}');
  insert into public.fco_wallets(user_id) values ('${u}') on conflict (user_id) do nothing;
  update public.fco_wallets set fc = 1000000 where user_id = '${u}';
  insert into public.fco_game_saves(user_id, revision, data) values ('${u}', 1, '{"version":"1","cards":[],"balance":0,"inv":"1"}');
`);
await db.query(`insert into public.fco_admins(user_id) values ($1)`, [ADMIN]);
await db.exec(`update public.fco_goat_state set open = true where id = 1`);
const as = async uid => db.query(`select set_config('test.uid', $1, false)`, [uid]);
const call = async (uid, sql, params = []) => { await as(uid); try { return { r: (await db.query(`select ${sql} as r`, params)).rows[0].r }; } catch (e) { return { e: e.message } } };
const rules = (await db.query(`select public.fco_goat_rules() r`)).rows[0].r;

let h = await call(P, `public.fco_goat_history()`);
ok(!h.e && Array.isArray(h.r) && h.r.length === 0, 'chưa quay: lịch sử trống ' + (h.e ?? ''));
const s1 = await call(P, `public.fco_goat_spin()`);
const s10 = await call(P, `public.fco_goat_spin_many(10)`);
const s100 = await call(P, `public.fco_goat_spin_many(100)`);
ok(!s1.e && !s10.e && !s100.e, 'quay 1 / 10 / 100 ' + (s1.e ?? s10.e ?? s100.e ?? ''));
h = await call(P, `public.fco_goat_history()`);
ok(h.r.length === 3 && h.r.map(x => x.count).join() === '100,10,1', `3 dòng, mới nhất trước: ${h.r.map(x => x.count)}`);
ok(h.r[2].paid === 200 && JSON.stringify(h.r[2].cells) === JSON.stringify([s1.r.cell]) && JSON.stringify(h.r[2].rewards) === JSON.stringify([s1.r.reward ?? null]), 'dòng quay 1: giá, ô, quà đúng');
ok(h.r[1].paid === 2000 && JSON.stringify(h.r[1].cells) === JSON.stringify(s10.r.cells) && JSON.stringify(h.r[1].rewards) === JSON.stringify(s10.r.rewards), 'dòng quay 10: giá, ô, quà đúng');
ok(h.r[0].paid === 20000 && h.r[0].cells.length === 100 && JSON.stringify(h.r[0].rewards) === JSON.stringify(s100.r.rewards), 'dòng quay 100: giá, 100 ô, quà đúng');
ok(h.r[0].rewards.every((x, i) => JSON.stringify(x) === JSON.stringify(rules.prizes[h.r[0].cells[i]])), 'quà ghi đúng quà của ô lúc quay');
ok(typeof h.r[0].at === 'string' && !Number.isNaN(Date.parse(h.r[0].at)), 'có thời gian');
ok((await call(Q, `public.fco_goat_history()`)).r.length === 0, 'tài khoản khác không thấy lịch sử của người này');
// Lỗi (thiếu FC) không ghi lịch sử.
await db.query(`update public.fco_wallets set fc = 100 where user_id = $1`, [P]);
const bad = await call(P, `public.fco_goat_spin()`);
ok(/FCO_NOT_ENOUGH_FC/.test(bad.e ?? '') && (await call(P, `public.fco_goat_history()`)).r.length === 3, 'thiếu FC: không thêm dòng');
// Giữ 100 lần quay gần nhất.
await db.query(`update public.fco_wallets set fc = 1000000 where user_id = $1`, [P]);
for (let k = 0; k < 105; k++) { const r = await call(P, `public.fco_goat_spin()`); if (r.e) { ok(false, r.e); break; } }
ok(Number((await db.query(`select count(*)::int n from public.fco_goat_log where user_id = $1`, [P])).rows[0].n) === 100, 'giữ 100 lần quay gần nhất');
ok((await call(P, `public.fco_goat_history()`)).r.length === 100, 'đọc tối đa 100 dòng');
// Không đọc được bảng trực tiếp / không gọi được hàm ghi.
const priv = (await db.query(`select has_function_privilege('authenticated', 'public.fco_goat_log_add(uuid, integer, bigint, jsonb, jsonb)', 'execute') w,
  has_table_privilege('authenticated', 'public.fco_goat_log', 'select') t, has_function_privilege('authenticated', 'public.fco_goat_history()', 'execute') h`)).rows[0];
ok(!priv.w && !priv.t && priv.h, `người chơi không gọi được hàm ghi / không đọc thẳng bảng, chỉ đọc qua fco_goat_history: ${JSON.stringify(priv)}`);
// Reset tài khoản xoá lịch sử.
const rs = await call(ADMIN, `public.fco_admin_account_reset($1, false)`, [P]);
ok(rs.r?.reset === true && (await call(P, `public.fco_goat_history()`)).r.length === 0, 'reset tài khoản xoá lịch sử G.O.A.T ' + (rs.e ?? ''));
ok(Number((await db.query(`select count(*)::int n from public.fco_goat_players where user_id = $1`, [P])).rows[0].n) === 0, 'reset vẫn xoá tiến trình G.O.A.T như 0014');
console.log(fails ? `${fails} FAIL` : 'ALL PASS'); process.exit(fails ? 1 : 0);
