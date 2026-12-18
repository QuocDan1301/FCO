// Reset tài khoản xoá luôn tên trên mọi BXH (202612180003_fco_account_reset_boards.sql) + dọn tài khoản đã reset trước đây.
// Mô phỏng máy chủ thật: thân fco_admin_account_reset lưu xuống dòng CRLF trước khi chạy 0003.
// Chạy: node fco-account-reset-boards.pglite.mjs <thư mục dự án>  (từ thư mục có @electric-sql/pglite, ví dụ D:\FCOvv-tmp\pg)
import { PGlite } from '@electric-sql/pglite';
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto';
import { readFileSync, readdirSync } from 'node:fs';
import assert from 'node:assert/strict';

const root = process.argv[2];
const TARGET = '202612180003_fco_account_reset_boards.sql';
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
const one = async (sql, params) => Object.values((await db.query(sql, params)).rows[0])[0];
const apply = async f => {
  let text = readFileSync(`${dir}/${f}`, 'utf8');
  if (f.startsWith('202611220004')) text = text.replace(/if n > 0 then raise exception/, 'if false then raise exception');
  // Như fco-account-reset-events.pglite.mjs: máy thử không có gói / thẻ trong fco_cat_* nên bỏ các bước chặn đó để có đủ bảng sự kiện.
  const strip = s => s.replace(/do \$\$\nbegin\n  if \(select count\(\*\) from public\.fco_cat_packs[\s\S]*?end \$\$;\n/, '');
  text = text.replace(/\r\n/g, '\n');
  if (f.startsWith('20261122000') || f.startsWith('202612040002') || f.startsWith('202612040004') || f.startsWith('202612040006') || f.startsWith('202612040009') || f.startsWith('202612040011')) text = strip(text);
  if (f.startsWith('202612040011')) text = text.replace('if n < 59 then', 'if false then');
  if (f.startsWith('202612040014')) text = text.replace('if not exists (select 1 from public.fco_cat_players where id = 4684) then', 'if false then');
  if (f.startsWith('202612040016') || f.startsWith('202612040019')) text = text.replaceAll('if have < need then', 'if false then');
  if (f.startsWith('202612040021')) text = text.replace("if not exists (select 1 from public.fco_cat_packs where id = 'dcsst-tkl-c5-13') then", 'if false then');
  if (f.startsWith('202612040022')) text = text.replace("'dcsst-tkl-c5-13')) < 3 then", "'dcsst-tkl-c5-13')) < 0 then");
  try { await db.exec(text); } catch (e) { errs.push(f + ': ' + e.message.slice(0, 200)); try { await db.exec('rollback'); } catch {} }
};
for (const f of readdirSync(dir).filter(f => f.endsWith('.sql') && f < TARGET).sort()) await apply(f);
assert.equal(await one(`select to_regprocedure('public.fco_admin_account_reset(uuid, boolean)') is not null`), true);

const ADMIN = '00000000-0000-0000-0000-0000000000a1', P = '00000000-0000-0000-0000-0000000000a2', Q = '00000000-0000-0000-0000-0000000000a3', R = '00000000-0000-0000-0000-0000000000a4';
for (const [id, mail] of [[ADMIN, 'resetboardsadmin'], [P, 'resetboardsplayerp'], [Q, 'resetboardsplayerq'], [R, 'resetboardsplayerr']]) {
  await db.query('insert into auth.users(id, email) values ($1, $2)', [id, `${mail}@gmail.com`]);
  await db.query('insert into public.fco_wallets(user_id) values ($1) on conflict do nothing', [id]);
  await db.query('insert into public.fco_verified_accounts(user_id) values ($1) on conflict do nothing', [id]);
}
await db.query('insert into public.fco_admins(user_id) values ($1)', [ADMIN]);
await db.query(`insert into public.fco_bilac_races(round, starts_at, ends_at, settled_at) values (1, now() - interval '20 days', now() - interval '10 days', now() - interval '10 days'), (2, now() - interval '9 days', now() + interval '5 days', null)
  on conflict (round) do update set settled_at = excluded.settled_at`);
// Dữ liệu BXH; ago = ghi cách đây bao lâu.
const fill = async (u, ago) => {
  const t = `now() - interval '${ago}'`;
  await db.query(`insert into public.fco_ranks(user_id, best_ovr, best_player, best_level, best_at, squad_value, squad_at, penalty_best, penalty_at) values ($1, 140, 1, 8, ${t}, 5000, ${t}, 9, ${t}) on conflict (user_id) do nothing`, [u]);
  await db.query(`insert into public.fco_ranked(user_id, points, wins, updated_at) values ($1, 1200, 3, ${t}) on conflict (user_id) do update set updated_at = ${t}`, [u]);
  await db.query(`insert into public.fco_ranked_matches(user_id, at, opponent, goals_for, goals_against, delta, points) values ($1, ${t}, 'Đội máy', 1, 2, -10, 1190)`, [u]);
  await db.query(`insert into public.fco_custom_ranks(user_id, best_ovr, best_player, best_level, best_at) values ($1, 150, 4836, 8, ${t}) on conflict (user_id) do update set best_at = ${t}`, [u]);
  await db.query(`insert into public.fco_pvp_ranks(user_id, points, wins, updated_at) values ($1, 1100, 4, ${t}) on conflict (user_id) do update set updated_at = ${t}`, [u]);
  await db.query(`insert into public.fco_plus8(user_id, player_id, at) values ($1, ${100 + Math.floor(Math.random() * 1e6)}, ${t})`, [u]);
  await db.query(`insert into public.fco_bilac_race_round_points(round, user_id, points, at) values (1, $1, 70, ${t}), (2, $1, 40, ${t}) on conflict (round, user_id) do update set at = ${t}`, [u]);
};
const BOARDS = ['fco_ranks', 'fco_ranked', 'fco_ranked_matches', 'fco_custom_ranks', 'fco_pvp_ranks', 'fco_plus8'];
const count = async (table, u, extra = '') => Number(await one(`select count(*) from public.${table} where user_id = $1 ${extra}`, [u]));
for (const u of [P, Q]) await fill(u, '1 hour');
// R: đã reset 2 ngày trước; bảng ghi 3 ngày trước (trước reset) → dọn; trận GLXH 1 giờ trước (chơi lại sau reset) → giữ.
await db.query(`insert into public.fco_fc_ledger(user_id, delta, balance, reason, created_at) values ($1, 0, 0, 'reset', now() - interval '2 days')`, [R]);
await fill(R, '3 days');
await db.query(`insert into public.fco_ranked_matches(user_id, at, opponent, goals_for, goals_against, delta, points) values ($1, now() - interval '1 hour', 'Đội máy', 2, 0, 10, 1010)`, [R]);

// Máy chủ thật lưu thân hàm CRLF.
const def = await one(`select pg_get_functiondef('public.fco_admin_account_reset(uuid, boolean)'::regprocedure)`);
await db.exec(def.replace(/\r?\n/g, '\r\n'));
await apply(TARGET);
assert.ok(!errs.some(e => e.startsWith(TARGET)), errs.join(' | '));
assert.equal(await one(`select position('fco_reset_boards(p_user)' in pg_get_functiondef('public.fco_admin_account_reset(uuid, boolean)'::regprocedure)) > 0`), true);

// 1. Dọn tài khoản đã reset trước đây (R): dòng trước lúc reset xoá, trận chơi sau reset giữ; fco_ranks không đụng (không có cột thời gian).
for (const t of ['fco_ranked', 'fco_custom_ranks', 'fco_pvp_ranks', 'fco_plus8']) assert.equal(await count(t, R), 0, `R: ${t} trước reset đã dọn`);
assert.equal(await count('fco_ranked_matches', R), 1, 'R: trận chơi sau reset giữ');
assert.equal(await count('fco_bilac_race_round_points', R, 'and round = 2'), 0, 'R: đua Bi Lắc đợt chưa chốt đã dọn');
assert.equal(await count('fco_bilac_race_round_points', R, 'and round = 1'), 1, 'R: đợt đã chốt giữ');
for (const t of BOARDS) assert.ok(await count(t, P) > 0, `P chưa reset: ${t} giữ nguyên`);

// 2. Admin reset P: mọi BXH sạch, Q không ảnh hưởng.
await db.query(`select set_config('test.uid', $1, false)`, [ADMIN]);
assert.equal((await one('select public.fco_admin_account_reset($1, false)', [P])).reset, true);
for (const t of BOARDS) assert.equal(await count(t, P), 0, `P: ${t} đã xoá`);
assert.equal(await count('fco_bilac_race_round_points', P, 'and round = 2'), 0, 'P: đua Bi Lắc đợt chưa chốt đã xoá');
assert.equal(await count('fco_bilac_race_round_points', P, 'and round = 1'), 1, 'P: đợt đã chốt giữ');
for (const t of BOARDS) assert.ok(await count(t, Q) > 0, `Q: ${t} không bị ảnh hưởng`);
const lb = await (async () => { await db.query(`select set_config('test.uid', $1, false)`, [Q]); return one('select public.fco_ranked_state()'); })();
assert.ok(!lb.top.some(x => x.mine === false && x.name.includes('playerp')), 'P không còn trên BXH GLXH');

// 3. Chạy lại được, không chèn 2 lần; quyền: người chơi không gọi được fco_reset_boards.
await apply(TARGET);
assert.ok(!errs.some(e => e.startsWith(TARGET)), errs.join(' | '));
assert.equal(await one(`select (length(d) - length(replace(d, 'fco_reset_boards(p_user)', ''))) / length('fco_reset_boards(p_user)') from pg_get_functiondef('public.fco_admin_account_reset(uuid, boolean)'::regprocedure) d`), 1);
assert.equal(await one(`select has_function_privilege('authenticated', 'public.fco_reset_boards(uuid, timestamptz)', 'execute')`), false);
console.log('PASSED: reset tài khoản xoá luôn trên BXH');