// Reset tài khoản xoá MỌI tiến trình sự kiện: G.O.A.T + BXH / lịch sử Đường chuyền siêu sao (202612100014_fco_account_reset_events.sql).
// Chạy: node supabase/tests/fco-account-reset-events.pglite.mjs <thư mục dự án>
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
let fails = 0; const ok = (c, m) => { console.log(c ? 'PASS' : 'FAIL', m); if (!c) fails++; };
ok(!errs.some(e => e.startsWith('202612100014')), `Migration 202612100014 chạy được ${errs.filter(e => e.startsWith('202612100014')).join(' ')}`);
try { await db.exec(readFileSync(`${dir}/202612100014_fco_account_reset_events.sql`, 'utf8')); ok(true, 'chạy lại được'); } catch (e) { ok(false, 'chạy lại: ' + e.message); try { await db.exec('rollback'); } catch {} }
const ADMIN = '00000000-0000-0000-0000-0000000000b9', P = '00000000-0000-0000-0000-0000000000f9', Q = '00000000-0000-0000-0000-0000000000fa';
await db.query(`insert into auth.users(id, email) values ($1, 'accountreseteventsadmin@gmail.com'), ($2, 'accountreseteventsplayerp@gmail.com'), ($3, 'accountreseteventsplayerq@gmail.com')`, [ADMIN, P, Q]);
await db.query(`insert into public.fco_admins(user_id) values ($1)`, [ADMIN]);
const as = uid => db.query(`select set_config('test.uid', $1, false)`, [uid]);
const call = async (uid, sql, params = []) => { await as(uid); try { return { r: (await db.query(`select ${sql} as r`, params)).rows[0].r }; } catch (e) { return { e: e.message } } };
const count = async (table, uid, extra = '') => Number((await db.query(`select count(*)::int n from public.${table} where user_id = $1 ${extra}`, [uid])).rows[0].n);
for (const u of [P, Q]) {
  await call(u, `public.fco_wallet_lock(auth.uid())`); await db.query(`update public.fco_wallets set fc = 1000000 where user_id = $1`, [u]);
  await db.query(`insert into public.fco_game_saves(user_id, revision, data) values ($1, 1, '{"version":"1","cards":[],"balance":0,"inv":"1"}') on conflict (user_id) do nothing`, [u]);
}
await db.query(`update public.fco_goat_state set open = true where id = 1`);
// G.O.A.T: quay 100 lượt + đánh dấu đã nhận ô Ronaldo / Messi.
for (const u of [P, Q]) { const s = await call(u, `public.fco_goat_spin_many(100)`); ok(!s.e, 'quay G.O.A.T ' + (s.e ?? '')); }
await db.query(`update public.fco_goat_players set claimed = '{0,5}'`);
// Đường chuyền siêu sao: điểm BXH hôm qua (đã chốt) + hôm nay (chưa chốt), BXH tổng, lịch sử.
for (const u of [P, Q]) {
  await db.query(`insert into public.fco_dcss_day_points(day, user_id, points) values (current_date - 1, $1, 50), (current_date, $1, 30)`, [u]);
  await db.query(`insert into public.fco_dcss_all_points(user_id, points) values ($1, 80)`, [u]);
  await db.query(`insert into public.fco_dcss_log(user_id, kind, title) values ($1, 'shot', 'Sút'), ($1, 'wheel', 'Vòng quay')`, [u]);
}
await db.query(`insert into public.fco_dcss_rank_days(day, settled_at) values (current_date - 1, now()) on conflict (day) do update set settled_at = now()`);
ok(await count('fco_goat_players', P) === 1 && await count('fco_dcss_log', P) === 2 && await count('fco_dcss_day_points', P) === 2, 'Trước reset: có dữ liệu sự kiện');

const r = await call(ADMIN, `public.fco_admin_account_reset($1, false)`, [P]);
ok(r.r?.reset === true, 'Admin reset tài khoản ' + (r.e ?? ''));
ok(await count('fco_goat_players', P) === 0, 'G.O.A.T: dòng tiến trình (lượt, vòng, ô đã nhận) đã xoá');
ok(await count('fco_dcss_all_points', P) === 0, 'Đường chuyền siêu sao: BXH tổng đã xoá');
ok(await count('fco_dcss_day_points', P, 'and day = current_date') === 0, 'Đường chuyền siêu sao: điểm ngày chưa chốt đã xoá');
ok(await count('fco_dcss_day_points', P, 'and day = current_date - 1') === 1, 'Ngày đã chốt (quà đã phát) giữ nguyên');
ok(await count('fco_dcss_log', P) === 0, 'Đường chuyền siêu sao: lịch sử chơi đã xoá');
ok(await count('fco_dcss_players', P) === 0, 'Như cũ: dòng Đường chuyền siêu sao đã xoá');
ok(await count('fco_goat_players', Q) === 1 && await count('fco_dcss_all_points', Q) === 1 && await count('fco_dcss_log', Q) === 2 && await count('fco_dcss_day_points', Q) === 2, 'Tài khoản khác không bị ảnh hưởng');
ok(await count('fco_fc_ledger', P, "and reason = 'goat'") === 1, 'Sổ FC cũ (lý do goat) giữ để tra soát');
const v = await call(P, `public.fco_goat_config()`);
ok(!v.e && v.r.state.spins === 0 && v.r.state.round === 1 && (v.r.state.claimed ?? []).length === 0, 'G.O.A.T sau reset: lượt 0, vòng 1, ô Ronaldo / Messi quay ra lại được ' + JSON.stringify(v.r?.state ?? v.e));
const again = await call(P, `public.fco_goat_spin_many(10)`);
ok(!again.e && again.r.paid === 2000, 'Quay G.O.A.T lại được sau reset ' + (again.e ?? ''));
ok((await call(P, `public.fco_admin_account_reset($1, false)`, [Q])).e !== undefined, 'Người chơi thường không gọi reset được');
console.log(fails ? `${fails} FAIL` : 'ALL PASS'); process.exit(fails ? 1 : 0);
