// Lệnh đặt mua lệch giá tự huỷ, trả BP (202612240014_fco_mkt_stale_buys.sql) trên PGlite, áp mọi migration tới file đó.
// MODE=crlf (mặc định): trước khi chạy 0014, viết lại 4 hàm với xuống dòng CRLF như máy chủ thật (memory: thân hàm lưu \r\n) để chắc regex vẫn vá được.
// Chạy: node fco-mkt-stale-buys.pglite.mjs <thư mục dự án>  (từ thư mục có @electric-sql/pglite, ví dụ D:\FCOvv-tmp\pg)
import { PGlite } from '@electric-sql/pglite';
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto';
import { readFileSync, readdirSync } from 'node:fs';
import assert from 'node:assert/strict';

const root = process.argv[2], MODE = process.env.MODE ?? 'crlf';
const TARGET = '202612240014_fco_mkt_stale_buys.sql';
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
  o.low = await bid(0, 40000); o.high = await bid(0, 150000); o.edgeLow = await bid(0, 90000); o.edgeHigh = await bid(1, 110000); o.l2 = await bid(1, 100000, 2); o.gone = await bid(1, 5, 1, 1234567);
  await db.exec("update public.fco_inventory set synced_at = '2026-12-23' where id = 1");
};
for (const f of readdirSync(dir).filter(f => f.endsWith('.sql') && f <= TARGET).sort()) {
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
assert.ok(!errs.some(x => /^202611080001|^202611120002|^202611140017|^202612130012|^202612240014/.test(x)), 'migration BXH lỗi: ' + errs.filter(x => /^(202611080001|202611120002|202611140017|202612130012|202612240014)/.test(x)).join(' | '));
console.log('migrations áp xong (MODE=' + MODE + '), migration khác lỗi (bỏ qua):', errs.length);


const status = async id => one('select status from public.fco_mkt_orders where id = $1', [id]);
const bal = async u => Number(await one("select (data->>'balance')::bigint from public.fco_game_saves where user_id = $1", [U[u]]));
const as = async (u, sql, params) => { await db.exec(`select set_config('test.uid', '${U[u]}', false); set role authenticated;`); try { return await one(sql, params); } finally { await db.exec('reset role'); } };

// 1. Chạy migration: huỷ lệnh lệch, giữ lệnh trong khung và lệnh của cầu thủ không có giá.
assert.deepEqual([await status(o.low), await status(o.high), await status(o.l2)], ['cancelled', 'cancelled', 'cancelled']);
assert.deepEqual([await status(o.edgeLow), await status(o.edgeHigh), await status(o.gone)], ['open', 'open', 'open']);
await db.exec(readFileSync(`${dir}/${TARGET}`, 'utf8')); // chạy lại được, không trả BP lần hai
assert.equal(Number(await one("select count(*) from public.fco_mkt_deliveries where kind = 'refund'")), 3);
assert.equal((await one("select pg_get_functiondef('public.fco_mkt_settle()'::regprocedure)")).match(/fco_mkt_price_check/g).length, 1);

// 2. BP về số dư khi game hỏi chợ (30 giây/lần), đúng một lần.
const c = await as(0, 'select public.fco_mkt_claim()');
assert.equal(await bal(0), 1000 + 40000 + 150000); assert.match(JSON.stringify(c.texts), /Trả BP lệnh mua|lệnh giá cũ tự huỷ/);
await as(0, 'select public.fco_mkt_claim()'); assert.equal(await bal(0), 191000);

// 3. Giá đổi mà chưa Đồng bộ dữ liệu: không đụng. Đồng bộ xong: thao tác chợ đầu tiên của bất kỳ ai dọn hết.
await setPrices(300000);
await as(1, 'select public.fco_mkt_claim()'); assert.equal(await status(o.edgeLow), 'open'); assert.equal(await bal(1), 101000);
await db.exec('update public.fco_inventory set synced_at = now() where id = 1');
const fresh = await bid(0, 290000);
await as(1, 'select public.fco_mkt_claim()');
assert.deepEqual([await status(o.edgeLow), await status(o.edgeHigh), await status(fresh)], ['cancelled', 'cancelled', 'open']);
assert.equal(await bal(1), 101000 + 110000);
await as(0, 'select public.fco_mkt_claim()'); assert.equal(await bal(0), 191000 + 90000);
assert.equal(await one('select (select synced_at from public.fco_mkt_price_sync) = (select synced_at from public.fco_inventory)'), true);
const depth = await as(1, 'select public.fco_mkt_depth(900001, 1)');
assert.deepEqual(depth.bids, [{ price: 290000, count: 1 }], 'sổ lệnh chỉ còn giá mới');

// 4. Người chơi không gọi thẳng được.
await db.exec('set role authenticated');
for (const f of ['fco_mkt_drop_stale_buys', 'fco_mkt_price_check']) await assert.rejects(db.query(`select public.${f}()`), /permission denied/);
await assert.rejects(db.query('select * from public.fco_mkt_price_sync'), /permission denied/);
await db.exec('reset role');

// 5. 5.000 lệnh lệch dọn trong một lượt.
await db.query(`insert into public.fco_mkt_orders (user_id, side, player_id, level, price) select $1, 'buy', 900001, 1 + g % 13, 1 from generate_series(1, 5000) g`, [U[0]]);
await db.exec("update public.fco_inventory set synced_at = now() + interval '1 second' where id = 1");
const t0 = Date.now(); await as(1, 'select public.fco_mkt_claim()'); console.log('dọn 5.000 lệnh:', Date.now() - t0, 'ms');
const t1 = Date.now(); await as(1, 'select public.fco_mkt_claim()'); console.log('lượt thường:', Date.now() - t1, 'ms');
await as(0, 'select public.fco_mkt_claim()'); assert.equal(await bal(0), 281000 + 5000);
console.log('OK');
