// Hạng Supreme (migration 202612100017_fco_supreme.sql) trên PGlite, áp mọi migration của dự án theo thứ tự.
// Chạy: node fco-supreme.pglite.mjs <thư mục dự án>  (từ thư mục có @electric-sql/pglite, ví dụ D:FCOvv-tmppg)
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
const dir = `${root}/supabase/migrations`;
const errs = [];
for (const f of readdirSync(dir).filter(f => f.endsWith('.sql')).sort()) {
  let text = readFileSync(`${dir}/${f}`, 'utf8');
  if (f.startsWith('202611220004')) text = text.replace(/if n > 0 then raise exception/, 'if false then raise exception');
  if (f.startsWith('20261122000')) text = text.replace(/do \$\$\nbegin\n  if \(select count\(\*\) from public\.fco_cat_packs[\s\S]*?end \$\$;\n/, '');
  try { await db.exec(text); } catch (e) { errs.push(f + ': ' + e.message.slice(0, 120)); try { await db.exec('rollback'); } catch {} }
}
assert.ok(!errs.some(x => x.startsWith('20261124000')), 'migration mới lỗi: ' + errs.join(' | '));
assert.ok(!errs.some(x => x.startsWith('202612100017')), 'migration Supreme lỗi: ' + errs.join(' | '));
console.log('migrations áp xong, migration khác lỗi (bỏ qua):', errs.length);
const one = async (sql, params) => Object.values((await db.query(sql, params)).rows[0])[0];
const as = uid => db.query(`select set_config('test.uid', $1, false)`, [uid]);

const U = '00000000-0000-0000-0000-0000000000b7';
await db.query(`insert into auth.users(id, email) values ($1, 'supremetesterlong@gmail.com')`, [U]);
// Từ 202612100020_fco_account_verify.sql tài khoản thường phải được xác nhận mới gọi được lệnh người chơi.
await db.query(`insert into public.fco_verified_accounts(user_id) values ($1) on conflict do nothing`, [U]);
await as(U);
await db.query('select public.fco_wallet_lock($1)', [U]);
const credit = async (delta, reason = 'admin') => db.query(`insert into public.fco_fc_ledger(user_id, delta, balance, reason, detail) values ($1, $2, 0, $3, '{}'::jsonb)`, [U, delta, reason]);
const tier = () => one('select public.fco_account_tier($1)', [U]);
const rules = { marketFee: 40, membership: { svip: 28, premium: 20 } };
const tax = (fee = 40) => one('select public.fco_inv_tax($1, $2::jsonb)', [U, JSON.stringify({ ...rules, marketFee: fee })]);

// Royal ở 100.000 FC; Supreme cần 200.000 FC nạp thật (FC khuyến mãi không tính; hạ từ 500.000 ở 202612100024_fco_supreme_200k.sql).
await credit(150000);
assert.equal(await tier(), 'royal');
await assert.rejects(db.query(`select public.fco_set_name_effect('seraph')`), /FCO_SUPREME_ONLY/, 'Royal không đặt được hiệu ứng Supreme');
await credit(300000, 'topup_bonus');
assert.equal(await tier(), 'royal', 'KM không tính vào mốc Supreme');
await credit(49999);
assert.equal(await tier(), 'royal', '199.999 FC chưa đủ');
await credit(1);
assert.equal(await tier(), 'supreme', 'nạp đủ 200.000 FC → Supreme');
assert.ok(Math.abs(Number(await tax()) - 4) < 1e-9, 'Supreme: thuế 40% → 4%');
assert.ok(Math.abs(Number(await tax(50)) - 5) < 1e-9, 'Supreme: bán hệ thống 50% → 5%');
assert.equal((await db.query('select public.fco_wallet_json($1) j', [U])).rows[0].j.tier, 'supreme', 'ví trả tier supreme');

// Supreme đặt được mọi hiệu ứng.
for (const fx of ['seraph', 'astral', 'inferno', 'abyss', 'emperor', 'diamond', 'gold']) {
  await db.query('select public.fco_set_name_effect($1)', [fx]);
  assert.equal(await one('select public.fco_name_effect($1)', [U]), fx);
}
await db.query(`select public.fco_set_name_effect('abyss')`);

// Thu hồi xuống dưới mốc Supreme → về Royal, hiệu ứng Supreme không hiện; xuống dưới Royal → Classic.
await credit(-100000);
assert.equal(await tier(), 'royal');
assert.equal(await one('select public.fco_name_effect($1)', [U]), null, 'Royal không hiện hiệu ứng Supreme');
await credit(100000);
assert.equal(await tier(), 'supreme', 'nạp lại đủ mốc → Supreme');
assert.equal(await one('select public.fco_name_effect($1)', [U]), 'abyss');

// Tài khoản đã nạp đủ từ trước khi chạy migration: chạy lại migration thì lên Supreme ngay (backfill).
const V = '00000000-0000-0000-0000-0000000000b8';
await db.query(`insert into auth.users(id, email) values ($1, 'supremebackfilllong@gmail.com')`, [V]);
await db.query('select public.fco_wallet_lock($1)', [V]);
await db.query(`alter table public.fco_fc_ledger disable trigger fco_supreme_ledger_sync`);
await db.query(`insert into public.fco_fc_ledger(user_id, delta, balance, reason, detail) values ($1, 250000, 0, 'admin', '{}'::jsonb)`, [V]);
await db.query(`alter table public.fco_fc_ledger enable trigger fco_supreme_ledger_sync`);
assert.equal(await one('select public.fco_account_tier($1)', [V]), 'royal');
await db.exec(readFileSync(`${dir}/202612100024_fco_supreme_200k.sql`, 'utf8'));
assert.equal(await one('select public.fco_account_tier($1)', [V]), 'supreme', 'nạp 250.000 FC từ trước: chạy migration hạ mốc thì lên Supreme ngay');

// Admin luôn đủ đặc quyền (202612100025_fco_admin_full_tier.sql): chưa nạp đồng nào vẫn là Supreme; thôi làm admin thì về hạng thật.
const A = '00000000-0000-0000-0000-0000000000b9';
await db.query(`insert into auth.users(id, email) values ($1, 'supremeadminlong@gmail.com')`, [A]);
await db.query('select public.fco_wallet_lock($1)', [A]);
assert.equal(await one('select public.fco_account_tier($1)', [A]), 'classic');
await db.query('insert into public.fco_admins(user_id) values ($1)', [A]);
assert.equal(await one('select public.fco_account_tier($1)', [A]), 'supreme', 'admin luôn Supreme');
assert.ok(Math.abs(Number(await one('select public.fco_inv_tax($1, $2::jsonb)', [A, JSON.stringify(rules)])) - 4) < 1e-9, 'admin: thuế 40% → 4%');
assert.equal(await one('select public.fco_mycard_universal($1)', [A]), true, 'admin có vé vạn năng');
await as(A);
await db.query(`select public.fco_set_name_effect('seraph')`);
assert.equal(await one('select public.fco_name_effect($1)', [A]), 'seraph', 'admin đặt được hiệu ứng Supreme');
assert.equal((await db.query('select public.fco_wallet_json($1) j', [A])).rows[0].j.tier, 'supreme', 'ví admin trả tier supreme');
await db.query('delete from public.fco_admins where user_id = $1', [A]);
assert.equal(await one('select public.fco_account_tier($1)', [A]), 'classic', 'thôi làm admin → về Classic');
assert.equal(await one('select public.fco_name_effect($1)', [A]), null);
await as(U);

// Quyền: người chơi không gọi được hàm nội bộ.
for (const f of ['fco_supreme_topup_fc()', 'fco_supreme_ledger_sync()', 'fco_supreme_effect(text)'])
  assert.equal(await one(`select has_function_privilege('authenticated', 'public.${f}', 'execute')`), false, f);
console.log('supreme OK');
