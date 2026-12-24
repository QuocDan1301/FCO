// Lệnh đặt mua hoàn lại mỗi kỳ giá (202612240025_fco_mkt_buys_expire.sql) trên PGlite, áp mọi migration tới file đó.
// MODE=crlf (mặc định): trước khi chạy 0025, viết lại 4 hàm với xuống dòng CRLF như máy chủ thật (memory: thân hàm lưu \r\n) để chắc regex vẫn vá được.
// Chạy: node fco-mkt-buys-expire.pglite.mjs <thư mục dự án>  (từ thư mục có @electric-sql/pglite, ví dụ D:\FCOvv-tmp\pg)
import { PGlite } from '@electric-sql/pglite';
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto';
import { readFileSync, readdirSync } from 'node:fs';
import assert from 'node:assert/strict';

const root = process.argv[2], MODE = process.env.MODE ?? 'crlf';
const TARGET = '202612240025_fco_mkt_buys_expire.sql';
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
const FNS = ['public.fco_mkt_settle()'];
// Dữ liệu có sẵn TRƯỚC khi chạy migration.
const U = ['00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000a2'];
const setPrices = a => db.query(`insert into public.fco_cat_players(id, name, ovrs, prices, fixed, insurance) values
  (900001, 'A', array_fill(100, array[13]), (select array_agg(g * $1::bigint) from generate_series(1, 13) g), true, 0) on conflict (id) do update set prices = excluded.prices`, [a]);
const bid = (u, price, level = 1, player = 900001, extra = '') => one(`insert into public.fco_mkt_orders (user_id, side, player_id, level, price) values ($1, 'buy', $2, $3, $4) returning id`, [U[u], player, level, price]);
const o = {};
const seed = async () => {
  await setPrices(100000);
  for (const [i, u] of U.entries()) {
    await db.query('insert into auth.users(id, email) values ($1, $2)', [u, `stale${i}@gmail.com`]);
    await db.query('insert into public.fco_wallets(user_id) values ($1) on conflict do nothing', [u]);
    await db.query('insert into public.fco_verified_accounts(user_id) values ($1) on conflict do nothing', [u]);
    await db.query(`insert into public.fco_game_saves(user_id, revision, data) values ($1, 1, '{"version":"1","cards":[],"balance":1000,"unopened":{},"inv":"1"}') on conflict (user_id) do update set data = excluded.data`, [u]);
  }
  await db.exec(`insert into public.fco_inventory(id, rules, synced_at) values (1, '{}', now()) on conflict (id) do nothing;
    update public.fco_inventory set rules = coalesce(rules, '{}') || '{"priceEpoch":1794157200000,"pricePeriodMs":7200000,"sellBand":10}', synced_at = '2026-12-23' where id = 1`);
};
for (const f of readdirSync(dir).filter(f => f.endsWith('.sql') && f <= TARGET && !f.startsWith('202612240023') && !f.startsWith('202612240024')).sort()) {
  if (f === TARGET) await seed();
  if (f === TARGET && MODE === 'crlf') for (const fn of FNS) {
    const def = await one(`select pg_get_functiondef('${fn}'::regprocedure)`);
    await db.exec(def.replace(/\r?\n/g, '\r\n'));
    assert.match(await one(`select pg_get_functiondef('${fn}'::regprocedure)`), /\r\n/, `${fn} giả lập CRLF`);
  }
  let text = readFileSync(`${dir}/${f}`, 'utf8');
  if (f.startsWith('202611220004')) text = text.replace(/if n > 0 then raise exception/, 'if false then raise exception');
  if (f.startsWith('20261122000')) text = text.replace(/do \$\$\nbegin\n  if \(select count\(\*\) from public\.fco_cat_packs[\s\S]*?end \$\$;\n/, '');
  try { await db.exec(text); } catch (e) { errs.push(f + ': ' + e.message.slice(0, 200)); try { await db.exec('rollback'); } catch {} }
}
assert.ok(!errs.some(x => /^202611080001|^202611120002|^202611140017|^202612130012|^202612240014|^202612240025/.test(x)), 'migration BXH lỗi: ' + errs.filter(x => /^(202611080001|202611120002|202611140017|202612130012|202612240014|202612240025)/.test(x)).join(' | '));
console.log('migrations áp xong (MODE=' + MODE + '), migration khác lỗi (bỏ qua):', errs.length);


const status = async id => one('select status from public.fco_mkt_orders where id = $1', [id]);
const bal = async u => Number(await one("select (data->>'balance')::bigint from public.fco_game_saves where user_id = $1", [U[u]]));
const as = async (u, sql, params) => { await db.exec(`select set_config('test.uid', '${U[u]}', false); set role authenticated;`); try { return await one(sql, params); } finally { await db.exec('reset role'); } };
const claim = u => as(u, 'select public.fco_mkt_claim()');
const start = await one('select public.fco_mkt_period_start()');
await db.exec("update public.fco_mkt_price_sync set synced_at = (select synced_at from public.fco_inventory where id = 1) where id = 1");

// 1. Kỳ giá: đúng giờ chẵn Việt Nam, đang ở trong kỳ này; mốc 14:00 thuộc kỳ mới, 13:59:59 thuộc kỳ cũ.
assert.equal(await one("select extract(hour from public.fco_mkt_period_start() at time zone 'Asia/Ho_Chi_Minh')::int % 2"), 0);
assert.ok(start <= new Date() && Date.now() - start < 7200000);
const at = async t => (await one(`select to_char(public.fco_mkt_period_start('${t}+07') at time zone 'Asia/Ho_Chi_Minh', 'HH24:MI')`));
assert.deepEqual([await at('2026-12-24 13:59:59'), await at('2026-12-24 14:00:00'), await at('2026-12-25 00:30')], ['12:00', '14:00', '00:00']);

// 2. Lệnh kỳ trước (giá vẫn trong khung) hoàn đủ BP; lệnh kỳ này và lệnh bán treo giữ nguyên.
const old = await bid(0, 95000), now = await bid(0, 96000), edge = await bid(1, 97000);
await db.query("update public.fco_mkt_orders set created_at = public.fco_mkt_period_start() - interval '1 second' where id = $1", [old]);
await db.query('update public.fco_mkt_orders set created_at = public.fco_mkt_period_start() where id = $1', [edge]);
const hung = await one(`insert into public.fco_mkt_orders (user_id, side, player_id, level, price, card, hold, created_at) values ($1, 'sell', 900001, 1, 109000, '{"uid":"x","playerId":900001,"level":1}', true, now() - interval '9 hours') returning id`, [U[1]]);
await claim(1);  // người khác hỏi chợ cũng dọn
assert.deepEqual([await status(old), await status(now), await status(edge), await status(hung)], ['expired', 'open', 'open', 'open']);
const c = await claim(0);
assert.equal(await bal(0), 1000 + 95000); assert.match(JSON.stringify(c.texts), /Trả BP lệnh mua/);
await claim(0); assert.equal(await bal(0), 96000, 'không trả lần hai');
assert.deepEqual((await as(1, 'select public.fco_mkt_depth(900001, 1)')).bids.map(b => b.price), [97000, 96000]);

// 3. Chạy lại file: không vá chồng, vẫn giữ bước soát giá 0014. Người chơi không gọi thẳng được.
await db.exec(readFileSync(`${dir}/${TARGET}`, 'utf8'));
const def = await one("select pg_get_functiondef('public.fco_mkt_settle()'::regprocedure)");
assert.equal(def.match(/fco_mkt_expire_buys/g).length, 1); assert.equal(def.match(/fco_mkt_price_check/g).length, 1);
await db.exec('set role authenticated');
for (const f of ['fco_mkt_expire_buys', 'fco_mkt_period_start']) await assert.rejects(db.query(`select public.${f}()`), /permission denied/);
await db.exec('reset role');

// 4. 5.000 lệnh cũ: 2.000 mỗi lượt, ba lượt hết, tổng BP đúng.
await db.query(`insert into public.fco_mkt_orders (user_id, side, player_id, level, price, created_at) select $1, 'buy', 900001, 1, 95000, now() - interval '1 day' from generate_series(1, 5000)`, [U[0]]);
for (const left of [3000, 1000, 0]) {
  const t = Date.now(); await claim(1); console.log('một lượt dọn:', Date.now() - t, 'ms');
  assert.equal(Number(await one("select count(*) from public.fco_mkt_orders where status = 'open' and side = 'buy' and created_at < public.fco_mkt_period_start()")), left);
}
await claim(0); assert.equal(await bal(0), 96000 + 5000 * 95000);
await db.exec("set enable_seqscan = off");
const plan = (await db.query("explain select id from public.fco_mkt_orders where status = 'open' and side = 'buy' and created_at < now() order by created_at limit 2000 for update skip locked")).rows.map(r => r['QUERY PLAN']).join(' ');
assert.match(plan, /fco_mkt_orders_due/);
console.log('OK');
process.exit(0);
