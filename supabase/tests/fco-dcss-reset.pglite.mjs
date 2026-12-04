// Reset tài khoản xoá tiến trình Đường chuyền siêu sao (202612040013_fco_dcss_account_reset.sql). Chạy: node supabase/tests/fco-dcss-reset.pglite.mjs <thư mục dự án>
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
ok(!errs.some(e => e.startsWith('20261204')), `Migration DCSS chạy được ${errs.filter(e => e.startsWith('20261204')).join(' ')}`);
const ADMIN = '00000000-0000-0000-0000-0000000000a9', P = '00000000-0000-0000-0000-0000000000e9', Q = '00000000-0000-0000-0000-0000000000ea';
await db.query(`insert into auth.users(id, email) values ($1, 'dcssresetadmin@gmail.com'), ($2, 'dcssresetp@gmail.com'), ($3, 'dcssresetq@gmail.com')`, [ADMIN, P, Q]);
await db.query(`insert into public.fco_admins(user_id) values ($1)`, [ADMIN]);
const as = uid => db.query(`select set_config('test.uid', $1, false)`, [uid]);
const call = async (uid, sql, params = []) => { await as(uid); try { return { r: (await db.query(`select ${sql} as r`, params)).rows[0].r }; } catch (e) { return { e: e.message } } };
for (const u of [P, Q]) { await call(u, `public.fco_wallet_lock(auth.uid())`); await db.query(`update public.fco_wallets set fc = 100000 where user_id = $1`, [u]); }
await db.query(`update public.fco_dcss_state set open = true where id = 1`);
for (const u of [P, Q]) await call(u, `public.fco_dcss_play(100)`);
await db.query(`update public.fco_dcss_players set special = 5, x2 = 3, coupons = '{15,25}', card_chance = 1, card_luck = 1, badges = 2, draft_count = 4, wheel_tickets = 3, missions = '[{"tier":"pro","need":15,"done":3,"packs":["dcssq-cuut-all-10"]}]'`);
const before = (await call(P, `public.fco_dcss_config()`)).r.state;
ok(before.points > 0 && before.plays === 100 && before.wheel.plays === 100 && before.badges === 2 && before.draftOpened === 4 && before.special === 5, 'Trước reset: có điểm, lượt, huy hiệu, lượt đặc biệt…');
const fcBefore = Number((await db.query(`select fc from public.fco_wallets where user_id = $1`, [P])).rows[0].fc);
const r = await call(ADMIN, `public.fco_admin_account_reset($1, false)`, [P]);
ok(r.r?.reset === true, 'Admin reset tài khoản (giữ FC) ' + (r.e ?? ''));
ok(!(await db.query(`select 1 from public.fco_dcss_players where user_id = $1`, [P])).rows.length, 'Dòng sự kiện Đường chuyền siêu sao của tài khoản đã xoá');
const after = (await call(P, `public.fco_dcss_config()`)).r.state;
ok(after.points === 0 && after.plays === 0 && !after.firstDone && after.boards === 0 && after.special === 0 && after.x2 === 0 && after.coupons.length === 0
  && after.cards.chance === 0 && after.cards.luck === 0 && after.missions.length === 0 && after.wheel.plays === 0 && after.wheel.tickets === 0 && after.wheel.claimed.length === 0
  && after.pending === null && after.badges === 0 && after.draftOpened === 0, 'Sau reset: mọi số sự kiện về 0 ' + JSON.stringify(after));
ok(Number((await db.query(`select fc from public.fco_wallets where user_id = $1`, [P])).rows[0].fc) === fcBefore, 'Reset không xoá FC thì FC giữ nguyên');
const q = (await call(Q, `public.fco_dcss_config()`)).r.state;
ok(q.points > 0 && q.badges === 2, 'Tài khoản khác không bị ảnh hưởng');
const p1 = await call(P, `public.fco_dcss_play(1)`);
ok(p1.r?.paid === 10 && p1.r.state.plays === 1, 'Chơi lại sau reset được, lượt đầu tiên lại giá 10 FC ' + (p1.e ?? ''));
ok((await call(P, `public.fco_admin_account_reset($1, false)`, [Q])).e !== undefined, 'Người chơi thường không gọi reset được');
console.log(fails ? `${fails} FAIL` : 'ALL PASS'); process.exit(fails ? 1 : 0);