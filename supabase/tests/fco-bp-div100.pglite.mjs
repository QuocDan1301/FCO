// BP giảm 32 → 100 lần, trừ quà sự kiện (202612240015_fco_bp_div100.sql) trên PGlite, áp mọi migration tới file đó.
// MODE=crlf (mặc định): trước khi chạy 0015, viết lại 4 hàm với xuống dòng CRLF như máy chủ thật (memory: thân hàm lưu \r\n) để chắc regex vẫn vá được.
// Chạy: node fco-bp-div100.pglite.mjs <thư mục dự án>  (từ thư mục có @electric-sql/pglite, ví dụ D:\FCOvv-tmp\pg)
import { PGlite } from '@electric-sql/pglite';
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto';
import { readFileSync, readdirSync } from 'node:fs';
import assert from 'node:assert/strict';

const root = process.argv[2], MODE = process.env.MODE ?? 'crlf';
const TARGET = '202612240015_fco_bp_div100.sql';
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
const FNS = ['public.fco_glxh_wheel_rules()', 'public.fco_tcdc_rules()', 'public.fco_tcss_rules()'];
// Dữ liệu có sẵn TRƯỚC khi chạy migration + ảnh chụp mọi luật / bảng quà để so sau khi chạy.
const U = '00000000-0000-0000-0000-0000000000d1', Z = '00000000-0000-0000-0000-0000000000d2';
const EVENT_FNS = ['fco_goat_rules', 'fco_tcss_data', 'fco_dcss_ms_quick_rules', 'fco_dcss_ms_rules', 'fco_vqtg_rules', 'fco_tcdc_data'];
const EVENT_TABLES = ['fco_bilac_rows', 'fco_bilac_milestones', 'fco_bilac_shop', 'fco_bilac_race_rewards', 'fco_vqtg_tiles', 'fco_vqtg_milestones', 'fco_vqtg_state', 'fco_ctp_rails', 'fco_ctp_milestones', 'fco_ctp_pending', 'fco_dcss_discs', 'fco_dcss_rank_rewards', 'fco_dcss_players', 'fco_tcss_race_rewards'];
const snap = async () => {
  const o = {};
  for (const f of [...EVENT_FNS, 'fco_glxh_wheel_rules', 'fco_tcdc_rules', 'fco_tcss_rules']) if (await one(`select to_regprocedure('public.${f}()')::text`)) o[f] = await one(`select public.${f}()`);
  o.vnd = Number(await one('select public.fco_bp_per_vnd()'));
  for (const t of EVENT_TABLES) if (await one(`select to_regclass('public.${t}')::text`)) o[t] = await one(`select coalesce(jsonb_agg(to_jsonb(x) order by to_jsonb(x)::text), '[]') from public.${t} x`);
  o.stp = await one('select jsonb_object_agg(id, items) from public.fco_stp_packages');
  return o;
};
let before;
const seed = async () => {
  for (const u of [U, Z]) { await db.query('insert into auth.users(id, email) values ($1, $2)', [u, `div100${u.slice(-1)}@gmail.com`]); await db.query('insert into public.fco_wallets(user_id) values ($1) on conflict do nothing', [u]); }
  for (const [u, bal] of [[U, 1000000000], [Z, 0]]) await db.query(`insert into public.fco_game_saves(user_id, revision, data) values ($1, 7, jsonb_build_object('version', '1', 'cards', '[]'::jsonb, 'balance', $2::bigint, 'unopened', '{}'::jsonb, 'inv', '1')) on conflict (user_id) do update set data = excluded.data, revision = 7`, [u, bal]);
  await db.query(`insert into public.fco_mkt_orders (user_id, side, player_id, level, price) values ($1, 'buy', 1, 1, 50000), ($1, 'buy', 1, 1, 1)`, [U]);
  await db.query(`insert into public.fco_mkt_deliveries (user_id, bp, kind, title, detail) values ($1, 2500, 'sell', 'a', 'a')`, [U]);
  await db.query(`insert into public.fco_mkt_deliveries (user_id, bp, kind, title, detail, claimed_at) values ($1, 2500, 'sell', 'b', 'b', now())`, [U]);
  await db.query(`insert into public.fco_ranks (user_id, squad_value, squad_at) values ($1, 1000000, now())`, [U]);
  before = await snap();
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
assert.ok(!errs.some(x => /^202611080001|^202611120002|^202611140017|^202612130012|^202612240015|^202612240012|^202612220002/.test(x)), 'migration BXH lỗi: ' + errs.filter(x => /^(202611080001|202611120002|202611140017|202612130012|202612240015|202612240012|202612220002)/.test(x)).join(' | '));
console.log('migrations áp xong (MODE=' + MODE + '), migration khác lỗi (bỏ qua):', errs.length);


const after = await snap();
const row = async (sql, p) => (await db.query(sql, p)).rows;
const mul = v => Array.isArray(v) ? v.map(mul) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, k === 'bp' && typeof x === 'number' ? Math.max(1, Math.round(x * .32)) : mul(x)])) : v;

// 1. Giảm.
const saves = await row('select user_id, revision, data from public.fco_game_saves where user_id = any($1) order by user_id', [[U, Z]]);
assert.deepEqual(saves.map(s => [Number(s.data.balance), Number(s.revision)]), [[320000000, 8], [0, 7]]);
assert.deepEqual((await row('select price from public.fco_mkt_orders order by id')).map(r => Number(r.price)), [16000, 1]);
assert.deepEqual((await row('select bp from public.fco_mkt_deliveries order by id')).map(r => Number(r.bp)), [800, 2500], 'đã nhận thì giữ');
assert.equal(Number(await one('select squad_value from public.fco_ranks where user_id = $1', [U])), 320000);
assert.deepEqual(after.stp, mul(before.stp)); assert.equal(after.stp.ultimate.at(-1).bp, 750000);
assert.deepEqual(after.fco_glxh_wheel_rules, mul(before.fco_glxh_wheel_rules)); assert.deepEqual(after.fco_glxh_wheel_rules.prizes.filter(p => p.bp).map(p => p.bp), [1e9, 1.5e9, 2.5e9, 1e10]);
assert.equal(after.vnd, 100000);
assert.deepEqual([after.fco_tcdc_rules.draft.cap, after.fco_tcss_rules.draft.cap], [96000000, 70000000]);
for (const f of ['fco_tcdc_rules', 'fco_tcss_rules']) assert.deepEqual({ ...after[f], draft: { ...after[f].draft, cap: 0 } }, { ...before[f], draft: { ...before[f].draft, cap: 0 } }, f);
assert.equal(Number(await one('select count(*) from public.fco_mkt_sys_buy')), 2985);

// 2. Sự kiện: không một số nào đổi.
for (const k of [...EVENT_FNS, ...EVENT_TABLES]) assert.deepEqual(after[k], before[k], k + ' phải giữ nguyên');
assert.equal(after.fco_tcdc_data.ring[7][3].reward.bp, 120000000);
console.log('bảng sự kiện đã so:', EVENT_TABLES.filter(t => before[t]).length, '/', EVENT_TABLES.length, '+', EVENT_FNS.filter(f => before[f]).length, '/', EVENT_FNS.length, 'hàm; thiếu:', EVENT_FNS.concat(EVENT_TABLES).filter(k => !before[k]).join(' ') || 'không');

// 3. Chạy lại không giảm lần hai.
await db.exec(readFileSync(`${dir}/${TARGET}`, 'utf8'));
assert.deepEqual(await snap(), after); assert.equal(Number(await one(`select data->>'balance' from public.fco_game_saves where user_id = $1`, [U])), 320000000);
await db.exec('set role authenticated'); await assert.rejects(db.query(`select public.fco_bp_mul('{}', 1)`), /permission denied/); await db.exec('reset role');
console.log('OK');
