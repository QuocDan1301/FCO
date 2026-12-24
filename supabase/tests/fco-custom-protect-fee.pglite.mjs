// Thu phí bảo vệ thẻ riêng (202612240010_fco_custom_protect_fee.sql). Chạy: node fco-custom-protect-fee.pglite.mjs <thư mục dự án>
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
const NAME = '202612240010_fco_custom_protect_fee.sql', SQL = readFileSync(`${dir}/${NAME}`, 'utf8');
ok(!errs.some(e => e.startsWith(NAME)), 'migration thu phí bảo vệ thẻ riêng chạy được ' + errs.filter(e => e.startsWith(NAME)).join(' | '));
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
const hit = async (player, { level = 12, protect = 0, balance = 0 } = {}) => {
  await db.exec('reset role'); await db.query('delete from public.fco_protect_daily');
  const cards = [0, 1, 2, 3, 4, 5].map(i => ({ uid: uid(i), playerId: i ? 92 : player, level: i ? 1 : level, received: 1 }));
  await db.query(`insert into public.fco_game_saves(user_id, data, revision) values ($1, $2::jsonb, 1) on conflict (user_id) do update set data = excluded.data`,
    [U, JSON.stringify({ version: 1, inv: 1, cards, balance, unopened: {}, history: [], opened: 0, upgrades: 0 })]);
  await as('authenticated', U);
  return (await db.query(`select public.fco_inv_upgrade('v1', $1, $2, $3) r`, [uid(0), [1, 2, 3, 4, 5].map(uid), protect])).rows[0].r;
};
let r = await hit(4917, { protect: 100, balance: 7200 });
ok(r.cost === 7200 && Number(r.save.data?.balance ?? r.save.balance) === 0, `thẻ riêng +12, bảo vệ 100%: trừ 7.200 = 12.000 × 60% (cost ${r.cost})`);
ok(r.success || (r.shielded && r.card.level === 12), 'thất bại vẫn giữ cấp như cũ');
r = await hit(4917, { protect: 50, balance: 99999 }); ok(r.cost === 3600, `bảo vệ 50% trừ một nửa (${r.cost})`);
r = await hit(4917, { level: 5, protect: 100, balance: 99999 }); ok(r.cost === 3000, `+5 lấy đúng giá cấp +5 (${r.cost})`);
ok(/FCO_NOT_ENOUGH_BP/.test(await err(() => hit(4917, { protect: 100, balance: 7199 }))), 'thiếu 1 BP thì không đập được');
ok(/FCO_NO_PRICE/.test(await err(() => hit(4918, { protect: 100, balance: 99999 }))), 'thẻ riêng chưa có giá tham chiếu: không cho bảo vệ (không còn miễn phí)');
r = await hit(4918, { protect: 0 }); ok(r.cost === 0, 'thẻ riêng không bảo vệ: đập bình thường với 0 BP');
r = await hit(91, { protect: 100, balance: 99999 }); ok(r.cost === 600, `thẻ thường không đổi: 1.000 × 60% (${r.cost})`);
await db.exec('reset role');
const def = (await one(`select pg_get_functiondef(coalesce(to_regprocedure('public.fco_inv_upgrade_core(text, text, text[], integer)'), to_regprocedure('public.fco_inv_upgrade(text, text, text[], integer)'))) d`)).d;
ok(def.split('202612240010').length === 2, 'chạy lại không vá hai lần');
ok(def.includes('202612240001') && def.includes('202612230009') && def.includes('fco_upgrade_boost'), 'giữ nhật ký đập, luật nhảy bậc, hệ số riêng');
await as('authenticated', U); ok(/permission denied/.test(await err(() => db.query(`select public.fco_protect_price('{}', 4917, 12)`))), 'người chơi không gọi được hàm giá');
console.log(fails ? `${fails} FAIL` : 'ALL PASS'); process.exit(fails ? 1 : 0);
