// Miễn phí bảo vệ thẻ đặc biệt + hoàn BP trong ngày (202612270008_fco_custom_protect_free.sql). Chạy: node fco-custom-protect-free.pglite.mjs <thư mục dự án>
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
for (const f of readdirSync(dir).filter(f => f.endsWith('.sql')).sort()) {
  let text = readFileSync(`${dir}/${f}`, 'utf8');
  if (f.startsWith('202611220004')) text = text.replace(/if n > 0 then raise exception/, 'if false then raise exception');
  if (f.startsWith('20261122000')) text = text.replace(/do \$\$\nbegin\n  if \(select count\(\*\) from public\.fco_cat_packs[\s\S]*?end \$\$;\n/, '');
  try { await db.exec(text); } catch (e) { errs.push(f + ': ' + e.message.slice(0, 160)); try { await db.exec('rollback'); } catch {} }
}
let fails = 0; const ok = (c, m) => { console.log(c ? 'PASS' : 'FAIL', m); if (!c) fails++; };
const NAME = '202612270008_fco_custom_protect_free.sql', SQL = readFileSync(`${dir}/${NAME}`, 'utf8');
ok(!errs.some(e => e.startsWith(NAME)), 'migration miễn phí bảo vệ thẻ đặc biệt chạy được ' + errs.filter(e => e.startsWith(NAME)).join(' | '));
const U = '00000000-0000-0000-0000-00000000000b', U2 = '00000000-0000-0000-0000-00000000000c';
await db.query(`insert into auth.users(id, email) values ($1, 'playerlog01@gmail.com'), ($2, 'playerlog02@gmail.com')`, [U, U2]);
await db.query(`insert into public.fco_verified_accounts(user_id) values ($1), ($2) on conflict do nothing`, [U, U2]);
const rules = { maxLevel: 16, chances: [0, 100, 90, 70, 60, 30, 20, 10, 7, 6, 5, 4, 3, 2, 1.5, 1], gaugeStep: .15, gaugeBelow: [1, .7, .45, .43, .41, .2, .02],
  dropWeights: { 12: [[1, 100]], 13: [[1, 100]], 14: [[1, 100]], 15: [[1, 100]] }, protectMin: 5, restoreMin: 2, protectPrices: { 4917: Array.from({ length: 16 }, (_, i) => i >= 4 && i < 15 ? 1000 * (i + 1) : 0) } };
await db.query(`update public.fco_inventory set version = 'v1', rules = $1::jsonb where id = 1`, [JSON.stringify(rules)]);
const cols = (await db.query(`select column_name n, data_type t from information_schema.columns where table_schema='public' and table_name='fco_cat_players'`)).rows;
const dflt = { jsonb: '[]', text: 'x', integer: 1, bigint: 1, numeric: 1, boolean: false, ARRAY: '{}', smallint: 1, 'double precision': 1 };
const ov = Array.from({ length: 16 }, (_, i) => 100 + i);
const row = Object.fromEntries(cols.map(c => [c.n, dflt[c.t]])); Object.assign(row, { id: 91, name: 'P91', pos: 'ST', season: 'UC', ovrs: `{${ov}}`, prices: `{${ov.map(() => 1000)}}` });
const ks = Object.keys(row).filter(k => row[k] !== undefined);
for (const id of [91, 92, 4917, 4918]) await db.query(`insert into public.fco_cat_players(${ks}) values (${ks.map((_, i) => '$' + (i + 1))})`, ks.map(k => k === 'id' ? id : k === 'name' ? 'P' + id : row[k]));
const as = async (role, id = '') => { await db.exec(`reset role; select set_config('test.uid', '${id}', false); set role ${role}`); };
const err = async f => { try { await f(); return null; } catch (e) { return e.message; } };
const uid = i => `00000000-0000-4000-8000-${String(i).padStart(12, '0')}`;
const one = async (sql, args) => { await db.exec('reset role'); return (await db.query(sql, args)).rows[0]; };

await db.exec('reset role');
await db.query(`update public.fco_cat_players set prices = array_fill(0::bigint, array[16]) where id in (4917, 4918)`);
await db.query(`update public.fco_cat_players set insurance = 0.6`);
await db.query(`delete from public.fco_custom_cards where player_id = 4918`); await db.query(`insert into public.fco_custom_cards(player_id, label) values (4918, 'x')`);
const hit = async (player, { level = 12, protect = 0, balance = 0 } = {}) => {
  await db.exec('reset role'); await db.query('delete from public.fco_protect_daily');
  const cards = [0, 1, 2, 3, 4, 5].map(i => ({ uid: uid(i), playerId: i ? 92 : player, level, received: 1 }));
  await db.query(`insert into public.fco_game_saves(user_id, data, revision) values ($1, $2::jsonb, 1) on conflict (user_id) do update set data = excluded.data`,
    [U, JSON.stringify({ version: 1, inv: 1, cards, balance, unopened: {}, history: [], opened: 0, upgrades: 0 })]);
  await as('authenticated', U);
  return (await db.query(`select public.fco_inv_upgrade('v1', $1, $2, $3) r`, [uid(0), [1, 2, 3, 4, 5].map(uid), protect])).rows[0].r;
};
const L = async (user, player, cost, at) => db.query(`insert into public.fco_upgrade_log(user_id, player_id, from_level, to_level, success, protect, cost, at) values ($1, $2, 8, 8, false, 100, $3, $4)`, [user, player, cost, at]);
await L(U, 4917, 1000, '2026-12-27 00:00:00+07'); await L(U, 4918, 500, '2026-12-27 15:00:00+07'); await L(U2, 4917, 70, '2026-12-27 09:00:00+07');
await L(U, 4917, 90000, '2026-12-26 23:59:59+07'); // hôm qua: không hoàn
await L(U, 91, 80000, '2026-12-27 10:00:00+07');   // thẻ thường: không hoàn
await L(U2, 4917, 0, '2026-12-27 10:00:00+07');    // không mua bảo vệ
const res = await db.exec(SQL), list = res.at(-1).rows;
ok(list.length === 2 && list[0]['BP hoàn lại'] === 1500 && list[0]['Số lượt đập được hoàn'] === 2 && list[1]['BP hoàn lại'] === 70, 'hoàn đúng người, đúng số BP ' + JSON.stringify(list));
await db.exec(SQL); // chạy lại
const gifts = (await db.query(`select user_id, rewards, note from public.fco_admin_gifts order by id`)).rows;
ok(gifts.length === 2, `chạy lại không hoàn trùng (${gifts.length} quà)`);
let r = await hit(4917, { protect: 100, balance: 0 });
ok(r.cost === 0 && (r.success || (r.shielded && r.card.level === 12)), 'thẻ đặc biệt +12 bảo vệ 100% với 0 BP: không trừ, thất bại giữ cấp');
r = await hit(4918, { protect: 100, balance: 0 }); ok(r.cost === 0, 'thẻ đặc biệt chưa có trong bộ dữ liệu đồng bộ cũng miễn phí');
r = await hit(91, { protect: 100, balance: 99999 }); ok(r.cost === 600, `thẻ thường vẫn trả phí (${r.cost})`);
ok(/FCO_NOT_ENOUGH_BP/.test(await err(() => hit(91, { protect: 100, balance: 599 }))), 'thẻ thường thiếu BP vẫn bị chặn');
await db.exec('reset role');
await db.query(`update public.fco_game_saves set data = jsonb_set(data, '{balance}', '10') where user_id = $1`, [U]);
await as('authenticated', U);
const got = (await db.query('select public.fco_inv_claim_gifts() r')).rows[0].r;
const bal = Number((await one('select data->>$2 b from public.fco_game_saves where user_id = $1', [U, 'balance'])).b);
ok(bal === 1510, `bấm nhận quà: cộng đúng 1.500 BP (${bal}) ${JSON.stringify(got.texts)}`);
await as('authenticated', U); ok(/permission denied/.test(await err(() => db.query('select * from public.fco_protect_refunds'))), 'người chơi không đọc được bảng hoàn BP');
console.log(fails ? `${fails} FAIL` : 'ALL PASS'); process.exit(fails ? 1 : 0);
