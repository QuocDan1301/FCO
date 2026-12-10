// Đường chuyền siêu sao · hết hạn 23h59 10/12 (202612100026_fco_dcss_deadline.sql): quá hạn không chơi được, quà chưa nhận vẫn nhận. Chạy: node supabase/tests/fco-dcss-deadline.pglite.mjs <thư mục dự án>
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
for (const f of readdirSync(dir).filter(f => f.endsWith('.sql')).sort()) {
  let text = readFileSync(`${dir}/${f}`, 'utf8').replace(/\r\n/g, '\n');
  if (f.startsWith('202611220004')) text = text.replace(/if n > 0 then raise exception/, 'if false then raise exception');
  if (f.startsWith('20261122000') || f.startsWith('202612040002') || f.startsWith('202612040004') || f.startsWith('202612040006') || f.startsWith('202612040009')) text = strip(text);
  if (f.startsWith('202612040011')) text = text.replace('if n < 59 then', 'if false then');
  if (f.startsWith('202612040014')) text = text.replace('if not exists (select 1 from public.fco_cat_players where id = 4684) then', 'if false then');
  if (f.startsWith('202612040016') || f.startsWith('202612040019')) text = text.replaceAll('if have < need then', 'if false then'); // máy thử không có gói dcssm-* / dcsst-* / thẻ EL
  if (f.startsWith('202612040021')) text = text.replace("if not exists (select 1 from public.fco_cat_packs where id = 'dcsst-tkl-c5-13') then", 'if false then'); // máy thử không có gói dcsst-tkl-c5-13
  if (f.startsWith('202612040022')) text = text.replace("'dcsst-tkl-c5-13')) < 3 then", "'dcsst-tkl-c5-13')) < 0 then"); // máy thử không có gói dcsst-ty26-all-12 / c4-11
  try { await db.exec(text); } catch (e) { errs.push(f + ': ' + e.message.slice(0, 200)); try { await db.exec('rollback'); } catch {} }
}
let fails = 0; const ok = (c, m) => { console.log(c ? 'PASS' : 'FAIL', m); if (!c) fails++; };
ok(!errs.some(e => e.startsWith('20261204')), `Migration DCSS chạy được ${errs.filter(e => e.startsWith('20261204')).join(' ')}`);
ok(!errs.some(e => e.startsWith('202612100026')), `Migration hết hạn chạy được ${errs.filter(e => e.startsWith('202612100026')).join(' ')}`);
const as = uid => db.query(`select set_config('test.uid', $1, false)`, [uid]);
const call = async (uid, sql, params = []) => { await as(uid); try { return { r: (await db.query(`select ${sql} as r`, params)).rows[0].r }; } catch (e) { return { e: e.message } } };
const id = n => `00000000-0000-0000-0000-0000000003${String(n).padStart(2, '0')}`;
const mk = async (n) => {
  await db.query(`insert into auth.users(id, email) values ($1, $2)`, [id(n), `dcssend${n}@gmail.com`]);
  await db.query(`insert into public.fco_verified_accounts(user_id) values ($1) on conflict do nothing`, [id(n)]).catch(() => null);
  await as(id(n)); await db.query(`select public.fco_wallet_lock(auth.uid())`);
  await db.query(`update public.fco_wallets set fc = 100000000 where user_id = $1`, [id(n)]);
  await db.query(`insert into public.fco_dcss_players (user_id, first_done) values ($1, true) on conflict do nothing`, [id(n)]);
  await db.query(`insert into public.fco_game_saves(user_id, revision, data) values ($1, 1, '{"version":"1","inv":"1","balance":0,"cards":[],"history":[]}')`, [id(n)]);
};
const one = async (sql, params = []) => Object.values((await db.query(sql, params)).rows[0])[0];
const ended = r => !!r.e && r.e.includes('FCO_EVENT_ENDED');
const closed = r => !!r.e && /FCO_EVENT_(ENDED|CLOSED)/.test(r.e);
await db.query(`update public.fco_dcss_state set open = true where id = 1`);
for (const n of [1, 2]) await mk(n);
await db.query(`insert into public.fco_admins(user_id) values ($1)`, [id(2)]);

ok(new Date(await one(`select ends_at from public.fco_dcss_rank_cfg where id = 1`)).getTime() === Date.parse('2026-12-11T00:00:00+07:00'), 'Hạn = 0h 11/12 giờ VN (hết 23h59 ngày 10/12)');
// Máy thử chạy trước hạn thật: đẩy hạn ra xa để thử phần "còn hạn".
await db.query(`update public.fco_dcss_rank_cfg set ends_at = now() + interval '1 day' where id = 1`);
let r = await call(id(1), `public.fco_dcss_play_cards(10, null, false, false, null)`);
ok(!r.e && r.r.plays.length === 10, 'Còn hạn: chơi bình thường ' + (r.e ?? ''));
await db.query(`update public.fco_dcss_players set card_chance = 1, points = 430, boards_used = 0, board = null where user_id = $1`, [id(1)]);
r = await call(id(1), `public.fco_dcss_play_cards(10, null, false, true, null)`);
ok(!r.e && r.r.pending, 'Còn hạn: bấm chơi với Thẻ Cơ Hội → bộ quà chờ chọn');

// Hết hạn.
await db.query(`update public.fco_dcss_rank_cfg set ends_at = now() - interval '1 second' where id = 1`);
const allBefore = Number(await one(`select coalesce((select points from public.fco_dcss_all_points where user_id = $1), 0)`, [id(1)]));
const fcBefore = Number(await one(`select fc from public.fco_wallets where user_id = $1`, [id(1)]));
for (const sql of ['public.fco_dcss_play_cards(10, null, false, false, null)', 'public.fco_dcss_play(1)', 'public.fco_dcss_play_ex(1, null, false)', 'public.fco_dcss_play_ex(1, null, true)'])
  ok(ended(await call(id(1), sql)), `Hết hạn: ${sql} báo FCO_EVENT_ENDED`);
ok(Number(await one(`select fc from public.fco_wallets where user_id = $1`, [id(1)])) === fcBefore, 'Hết hạn: không bị trừ FC');
ok(ended(await call(id(2), 'public.fco_dcss_play_cards(1, null, false, false, null)')), 'Hết hạn: admin (mã 2 lớp) cũng không chơi được');
// Quà chưa nhận vẫn nhận.
r = await call(id(1), `public.fco_dcss_choose(0)`);
ok(!r.e && r.r.plays.length === 10, 'Hết hạn: vẫn chọn được bộ quà Thẻ Cơ Hội đã quay ' + (r.e ?? ''));
ok(Number(await one(`select coalesce((select points from public.fco_dcss_all_points where user_id = $1), 0)`, [id(1)])) === allBefore, 'Điểm sau hạn không vào BXH tổng');
r = await call(id(1), `public.fco_dcss_tactic_draw()`);
ok(!r.e, 'Hết hạn: vẫn mở được Bảng chiến thuật ' + (r.e ?? ''));
r = await call(id(1), `public.fco_dcss_tactic_pick(0)`);
ok(!r.e, 'Hết hạn: vẫn chọn được thẻ chiến thuật ' + (r.e ?? ''));
for (const sql of ['public.fco_dcss_wheel_claim(null)', 'public.fco_dcss_wheel_spin(1)', 'public.fco_dcss_ms_pick(100, 0)', 'public.fco_dcss_ms_spin(\'mid\')', 'public.fco_dcss_ms_shop(0)']) {
  r = await call(id(1), sql);
  ok(!closed(r), `Hết hạn: ${sql} không bị chặn vì hết hạn${r.e ? ' (lỗi khác: ' + r.e.slice(0, 60) + ')' : ''}`);
}
r = await call(id(1), `public.fco_dcss_config()`);
ok(!r.e, 'Hết hạn: vẫn xem được trang sự kiện');
ok(await one(`select has_function_privilege('authenticated', 'public.fco_dcss_ended()', 'execute')`) === false, 'fco_dcss_ended là hàm nội bộ');
console.log(fails ? `${fails} FAIL` : 'ALL PASS');
process.exit(fails ? 1 : 0);
