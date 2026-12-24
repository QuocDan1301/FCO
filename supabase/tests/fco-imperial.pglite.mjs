// Hạng Imperial (migration 202612230004_fco_imperial.sql) trên PGlite, áp mọi migration của dự án theo thứ tự.
// Chạy: node fco-imperial.pglite.mjs <thư mục dự án>  (từ thư mục có @electric-sql/pglite, ví dụ D:\FCOvv-tmp\pg)
import { PGlite } from '@electric-sql/pglite';
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto';
import { readFileSync, readdirSync } from 'node:fs';
import assert from 'node:assert/strict';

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
const dir = `${root}/supabase/migrations`, FILE = '202612230004_fco_imperial.sql';
const errs = [];
for (const f of readdirSync(dir).filter(f => f.endsWith('.sql')).sort()) {
  let text = readFileSync(`${dir}/${f}`, 'utf8');
  if (f.startsWith('202611220004')) text = text.replace(/if n > 0 then raise exception/, 'if false then raise exception');
  if (f.startsWith('20261122000')) text = text.replace(/do \$\$\nbegin\n  if \(select count\(\*\) from public\.fco_cat_packs[\s\S]*?end \$\$;\n/, '');
  try { await db.exec(text); } catch (e) { errs.push(f + ': ' + e.message.slice(0, 160)); try { await db.exec('rollback'); } catch {} }
}
assert.ok(!errs.some(x => x.startsWith('202612230004')), 'migration Imperial lỗi: ' + errs.filter(x => x.startsWith('202612230004')).join(' | '));
console.log('migrations áp xong, migration khác lỗi (bỏ qua):', errs.length);
const one = async (sql, params) => Object.values((await db.query(sql, params)).rows[0])[0];
const as = uid => db.query(`select set_config('test.uid', $1, false)`, [uid]);
const user = async (id, email, name) => {
  await db.query(`insert into auth.users(id, email) values ($1, $2)`, [id, email]);
  await db.query(`insert into public.fco_verified_accounts(user_id) values ($1) on conflict do nothing`, [id]);
  await db.query('select public.fco_wallet_lock($1)', [id]);
  if (name) await db.query(`insert into public.fco_display_names(user_id, name, name_key) values ($1, $2, lower($2)) on conflict (user_id) do update set name = excluded.name, name_key = excluded.name_key`, [id, name]);
};
const credit = (uid, delta, reason = 'admin') => db.query(`insert into public.fco_fc_ledger(user_id, delta, balance, reason, detail) values ($1, $2, 0, $3, '{}'::jsonb)`, [uid, delta, reason]);
const tier = uid => one('select public.fco_account_tier($1)', [uid]);
const rules = { marketFee: 40, membership: { svip: 28, premium: 20 } };
const tax = (uid, fee = 40) => one('select public.fco_inv_tax($1, $2::jsonb)', [uid, JSON.stringify({ ...rules, marketFee: fee })]);
const near = (a, b) => Math.abs(Number(a) - b) < 1e-9;

const U = '00000000-0000-0000-0000-0000000000c1';
await user(U, 'imperialtesterlong@gmail.com', 'Hoang De');
await as(U);

// Supreme ở 200.000 FC; Imperial cần 500.000 FC nạp thật (FC khuyến mãi không tính).
await credit(U, 250000);
assert.equal(await tier(U), 'supreme');
await assert.rejects(db.query(`select public.fco_set_name_effect('kimlong')`), /FCO_IMPERIAL_ONLY/, 'Supreme không đặt được hiệu ứng Imperial');
await credit(U, 400000, 'topup_bonus');
assert.equal(await tier(U), 'supreme', 'KM không tính vào mốc Imperial');
await credit(U, 249999);
assert.equal(await tier(U), 'supreme', '499.999 FC chưa đủ');
assert.equal(await one(`select count(*)::int from public.fco_live_feed where kind = 'imperial'`), 0);
await credit(U, 1);
assert.equal(await tier(U), 'imperial', 'nạp đủ 500.000 FC → Imperial');
assert.ok(near(await tax(U), 2), 'Imperial: thuế 40% → 2%');
assert.ok(near(await tax(U, 50), 2.5), 'Imperial: bán hệ thống 50% → 2,5%');
assert.equal((await db.query('select public.fco_wallet_json($1) j', [U])).rows[0].j.tier, 'imperial', 'ví trả tier imperial');
assert.equal(await one('select public.fco_mycard_universal($1)', [U]), true, 'Imperial giữ vé vạn năng Tạo thẻ');

// Tin LIVE chúc mừng: đúng 1 tin, có tên HLV; nạp thêm không đăng lại.
const live = (await db.query(`select text from public.fco_live_feed where kind = 'imperial'`)).rows;
assert.equal(live.length, 1); assert.match(live[0].text, /Chúc mừng HLV Hoang De đạt hạng IMPERIAL/);
await credit(U, 1000);
assert.equal(await one(`select count(*)::int from public.fco_live_feed where kind = 'imperial'`), 1);
assert.deepEqual(await one('select public.fco_imperial_names()'), ['Hoang De'], 'danh sách tên Imperial');

// Imperial đặt được mọi hiệu ứng.
for (const fx of ['kimlong', 'xichlong', 'thanhlong', 'tulong', 'seraph', 'emperor', 'diamond', 'gold']) {
  await db.query('select public.fco_set_name_effect($1)', [fx]);
  assert.equal(await one('select public.fco_name_effect($1)', [U]), fx);
}
await db.query(`select public.fco_set_name_effect('tulong')`);

// Bảo vệ nâng cấp bằng BP: gốc 10 lượt / ngày + phần thêm theo hạng (202612230006_fco_protect_tier_bonus.sql, áp sau migration Imperial):
// Classic 10 · Premium 20 · Luxury 30 · Royal 40 · Supreme 50 · Imperial 70. Hết lượt thì chặn TRƯỚC khi gọi hàm đập thật.
const C = '00000000-0000-0000-0000-0000000000c2';
await user(C, 'imperialclassiclong@gmail.com', 'Thuong Dan');
assert.ok(!errs.some(x => /^20261223000[56]/.test(x)), 'migration lượt bảo vệ lỗi: ' + errs.filter(x => /^20261223000[56]/.test(x)).join(' | '));
assert.equal(await one('select public.fco_protect_limit_for($1)', [U]), 70);
assert.equal(await one('select public.fco_protect_limit_for($1)', [C]), 10);
assert.deepEqual(await one('select public.fco_protect_today()'), { used: 0, limit: 70, bonus: 60 });
assert.deepEqual(await one(`select jsonb_agg(public.fco_protect_tier_bonus(t) order by o) from unnest(array['classic','premium','luxury','royal','supreme','imperial','la']) with ordinality x(t, o)`), [0, 10, 20, 30, 40, 60, 0]);
// Mỗi hạng một tài khoản: nạp đúng mốc thì số lượt theo hạng đang có (không cộng dồn hạng dưới).
for (const [k, fc, want, tierName] of [[5, 10000, 20, 'premium'], [6, 50000, 30, 'luxury'], [7, 100000, 40, 'royal'], [8, 200000, 50, 'supreme']]) {
  const id = `00000000-0000-0000-0000-0000000000d${k}`;
  await user(id, `imperialtier${k}long@gmail.com`, null);
  await credit(id, fc);
  assert.equal(await tier(id), tierName);
  assert.equal(await one('select public.fco_protect_limit_for($1)', [id]), want, `${tierName}: ${want} lượt`);
}
const fill = (uid, used) => db.query(`insert into public.fco_protect_daily(user_id, day, used) values ($1, public.fco_protect_day(), $2) on conflict (user_id, day) do update set used = excluded.used`, [uid, used]);
const upgrade = protect => db.query(`select public.fco_inv_upgrade('x', 'khong-co', array['a'], $1)`, [protect]);
const errOf = async f => { try { await f(); return ''; } catch (e) { return e.message; } };
await fill(U, 70);
assert.match(await errOf(() => upgrade(50)), /FCO_PROTECT_DAILY_LIMIT/, 'Imperial hết 70 lượt thì bị chặn');
assert.doesNotMatch(await errOf(() => upgrade(0)), /FCO_PROTECT_DAILY_LIMIT/, 'đập không bảo vệ không tính lượt');
await fill(U, 69);
const e29 = await errOf(() => upgrade(50));
assert.ok(e29 && !/FCO_PROTECT_DAILY_LIMIT/.test(e29), 'lượt 70 của Imperial qua được cổng đếm (lỗi còn lại là của hàm đập: ' + e29 + ')');
assert.equal((await one('select public.fco_protect_today()')).used, 69, 'đập lỗi không mất lượt');
await as(C);
await fill(C, 9);
const e9 = await errOf(() => upgrade(50));
assert.ok(e9 && !/FCO_PROTECT_DAILY_LIMIT/.test(e9), 'lượt 10 của tài khoản thường qua được cổng đếm');
await fill(C, 10);
assert.match(await errOf(() => upgrade(50)), /FCO_PROTECT_DAILY_LIMIT/, 'tài khoản thường hết 10 lượt thì bị chặn');
assert.deepEqual(await one('select public.fco_protect_today()'), { used: 10, limit: 10, bonus: 0 });
await assert.rejects(db.query(`select public.fco_set_name_effect('kimlong')`), /FCO_PREMIUM_ONLY/);
await as(U);

// Thu hồi xuống dưới mốc Imperial → về Supreme, hiệu ứng Imperial không hiện, mất 10 lượt thêm; nạp lại → Imperial, không đăng tin lần nữa trong 7 ngày.
await credit(U, -100000);
assert.equal(await tier(U), 'supreme');
assert.equal(await one('select public.fco_name_effect($1)', [U]), null, 'Supreme không hiện hiệu ứng Imperial');
assert.ok(near(await tax(U), 4), 'về Supreme: thuế 4%');
assert.equal(await one('select public.fco_protect_limit_for($1)', [U]), 50);
assert.deepEqual(await one('select public.fco_imperial_names()'), []);
await credit(U, 100000);
assert.equal(await tier(U), 'imperial');
assert.equal(await one('select public.fco_name_effect($1)', [U]), 'tulong');
assert.equal(await one(`select count(*)::int from public.fco_live_feed where kind = 'imperial'`), 1);

// Tài khoản đã nạp đủ từ trước khi chạy migration: chạy lại migration thì lên Imperial ngay (backfill); chạy lại được.
const V = '00000000-0000-0000-0000-0000000000c3';
await user(V, 'imperialbackfilllong@gmail.com', 'Nap Truoc');
await db.query(`alter table public.fco_fc_ledger disable trigger fco_imperial_ledger_sync`);
await credit(V, 600000);
await db.query(`alter table public.fco_fc_ledger enable trigger fco_imperial_ledger_sync`);
assert.equal(await tier(V), 'supreme');
const sql = readFileSync(`${dir}/${FILE}`, 'utf8');
await db.exec(sql); await db.exec(sql);
// Chạy lại migration Imperial đặt lại mức gốc 20, chỉ Imperial +10 → phải chạy lại file lượt theo hạng (ghi rõ ở đầu file đó); file này cũng chạy lại được.
assert.equal(await one('select public.fco_protect_limit()'), 20);
const sqlTier = readFileSync(`${dir}/202612230006_fco_protect_tier_bonus.sql`, 'utf8');
await db.exec(sqlTier); await db.exec(sqlTier);
assert.equal(await one('select public.fco_protect_limit()'), 10);
assert.equal(await one('select public.fco_protect_limit_for($1)', [U]), 70);
assert.equal(await one(`select has_function_privilege('authenticated', 'public.fco_protect_tier_bonus(text)', 'execute')`), false);
assert.equal(await tier(V), 'imperial', 'nạp 600.000 FC từ trước: chạy migration thì lên Imperial ngay');
assert.equal(await tier(U), 'imperial');
assert.ok(near(await tax(U), 2), 'chạy lại migration: thuế Imperial vẫn 2% (không chèn nhánh hai lần)');
assert.equal((await one(`select pg_get_functiondef('public.fco_inv_tax(uuid, jsonb)'::regprocedure)`)).split("when 'imperial' then").length, 2);
assert.equal(await one(`select to_regprocedure('public.fco_inv_upgrade_core(text, text, text[], integer)') is not null`), true);

// Admin luôn đủ đặc quyền: chưa nạp đồng nào vẫn là Imperial (không vào danh sách vương miện); thôi làm admin thì về hạng thật.
const A = '00000000-0000-0000-0000-0000000000c4';
await user(A, 'imperialadminlong@gmail.com', 'Quan Tri');
assert.equal(await tier(A), 'classic');
await db.query('insert into public.fco_admins(user_id) values ($1)', [A]);
assert.equal(await tier(A), 'imperial', 'admin luôn Imperial');
assert.ok(near(await tax(A), 2));
assert.equal(await one('select public.fco_protect_limit_for($1)', [A]), 70);
assert.ok(!(await one('select public.fco_imperial_names()')).includes('Quan Tri'));
await db.query('delete from public.fco_admins where user_id = $1', [A]);
assert.equal(await tier(A), 'classic');

// Quyền: người chơi không gọi được hàm nội bộ; gọi được danh sách tên + lượt hôm nay.
for (const f of ['fco_imperial_topup_fc()', 'fco_imperial_ledger_sync()', 'fco_imperial_effect(text)', 'fco_protect_limit_for(uuid)', 'fco_inv_upgrade_core(text, text, text[], integer)', 'fco_account_tier(uuid)'])
  assert.equal(await one(`select has_function_privilege('authenticated', 'public.${f}', 'execute')`), false, f);
for (const f of ['fco_imperial_names()', 'fco_protect_today()', 'fco_inv_upgrade(text, text, text[], integer)']) {
  assert.equal(await one(`select has_function_privilege('authenticated', 'public.${f}', 'execute')`), true, f);
  assert.equal(await one(`select has_function_privilege('anon', 'public.${f}', 'execute')`), false, 'anon ' + f);
}
// Không còn hàm nào nhắc 'supreme' mà chưa biết 'imperial'.
assert.equal(await one(`select count(*)::int from pg_proc p join pg_namespace s on s.oid = p.pronamespace where s.nspname = 'public' and p.prokind = 'f' and p.prosrc like '%''supreme''%' and p.prosrc not like '%''imperial''%'`), 0);
console.log('imperial OK');
