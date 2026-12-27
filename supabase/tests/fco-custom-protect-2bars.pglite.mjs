// Thẻ riêng cần ít nhất 2 vạch mới được bảo vệ (202612270009_fco_custom_protect_2bars.sql). Chạy: node fco-custom-protect-2bars.pglite.mjs <thư mục dự án>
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
const NAME = '202612270009_fco_custom_protect_2bars.sql', SQL = readFileSync(`${dir}/${NAME}`, 'utf8');
ok(!errs.some(e => e.startsWith(NAME)), 'migration bảo vệ cần 2 vạch chạy được ' + errs.filter(e => e.startsWith(NAME)).join(' | '));
await db.exec(SQL); // chạy lại được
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
// OVR = 99 + cấp: thẻ chính +12; phôi +12 = 1 vạch, +11 = 0,7 vạch, +1 = không nạp được.
const hit = async (player, mats, protect = 100, level = 12) => {
  await db.exec('reset role');
  const cards = [{ uid: uid(0), playerId: player, level, received: 1 }, ...mats.map((lv, i) => ({ uid: uid(i + 1), playerId: 92, level: lv, received: 1 }))];
  await db.query(`insert into public.fco_game_saves(user_id, data, revision) values ($1, $2::jsonb, 1) on conflict (user_id) do update set data = excluded.data`,
    [U, JSON.stringify({ version: 1, inv: 1, cards, balance: 99999, unopened: {}, history: [], opened: 0, upgrades: 0 })]);
  await as('authenticated', U);
  return (await db.query(`select public.fco_inv_upgrade('v1', $1, $2, $3) r`, [uid(0), mats.map((_, i) => uid(i + 1)), protect])).rows[0].r;
};
for (const [m, name] of [[[12], '1 vạch'], [[12, 11], '1,7 vạch']]) ok(/FCO_PROTECT_BARS/.test(await err(() => hit(4917, m))), `thẻ riêng ${name} + bảo vệ: bị chặn`);
const d = (await one(`select data from public.fco_game_saves where user_id = $1`, [U])).data;
ok(d.cards.length === 3 && d.cards[0].level === 12 && Number(d.balance) === 99999, 'bị chặn thì giữ nguyên thẻ, phôi và BP');
ok((await err(() => hit(4917, [12], 0))) === null, 'thẻ riêng 1 vạch, không bảo vệ: vẫn đập được');
ok(/FCO_MIN_BARS/.test(await err(() => hit(4917, [11], 0))), 'dưới 1 vạch vẫn không đập được');
let r = await hit(4917, [12, 12]); ok(r.success || (r.shielded && r.card.level === 12), 'thẻ riêng đúng 2 vạch: được bảo vệ, thất bại giữ cấp');
ok(/FCO_PROTECT_BARS/.test(await err(() => hit(4918, [12]))), 'thẻ riêng thêm sau cũng áp dụng');
r = await hit(91, [12]); ok(r.success || r.shielded, 'thẻ thường 1 vạch: vẫn được bảo vệ');
const def = (await one(`select pg_get_functiondef(to_regprocedure('public.fco_inv_upgrade_core(text, text, text[], integer)')) d`)).d;
ok(def.split('202612270009').length === 2, 'chạy lại không vá hai lần');
ok(['202612240021', '202612240010', '202612240001', '202612230009', 'fco_upgrade_boost'].every(x => def.includes(x)), 'giữ luật 1 vạch, giá bảo vệ, nhật ký, nhảy bậc, hệ số riêng');
console.log(fails ? `${fails} FAIL` : 'ALL PASS'); process.exit(fails ? 1 : 0);
