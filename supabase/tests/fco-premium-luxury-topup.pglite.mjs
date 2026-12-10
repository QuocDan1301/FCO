// Premium / Luxury tự lên theo tổng nạp (202612100028_fco_premium_luxury_topup.sql) trên PGlite. Chạy: node fco-premium-luxury-topup.pglite.mjs <thư mục dự án> (từ thư mục có @electric-sql/pglite)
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
assert.ok(!errs.some(x => x.startsWith('202612100028')), 'migration Premium / Luxury lỗi: ' + errs.join(' | '));
const U = '00000000-0000-0000-0000-0000000000c1';
await db.query(`insert into auth.users(id, email) values ($1, 'tiertopuplong@gmail.com')`, [U]);
await db.query(`insert into public.fco_verified_accounts(user_id) values ($1) on conflict do nothing`, [U]);
await as(U);
await db.query('select public.fco_wallet_lock($1)', [U]);
const credit = (delta, reason = 'admin', uid = U) => db.query(`insert into public.fco_fc_ledger(user_id, delta, balance, reason, detail) values ($1, $2, 0, $3, '{}'::jsonb)`, [uid, delta, reason]);
const tier = (uid = U) => one('select public.fco_account_tier($1)', [uid]);
const rules = { marketFee: 40, membership: { svip: 28, premium: 20 } };
const tax = () => one('select public.fco_inv_tax($1, $2::jsonb)', [U, JSON.stringify(rules)]);

assert.equal(await tier(), 'classic');
await credit(9999);
assert.equal(await tier(), 'classic', '9.999 FC chưa đủ');
await credit(50000, 'topup_bonus');
assert.equal(await tier(), 'classic', 'FC khuyến mãi không tính');
await credit(1);
assert.equal(await tier(), 'premium', 'nạp đủ 10.000 FC → Premium');
assert.ok(Math.abs(Number(await tax()) - 14) < 1e-9, 'Premium: thuế 40% → 14%');
assert.equal((await db.query('select public.fco_wallet_json($1) j', [U])).rows[0].j.tier, 'premium');
assert.equal((await db.query('select public.fco_wallet_json($1) j', [U])).rows[0].j.tierUntil, null, 'vĩnh viễn: tierUntil null');
await db.query(`select public.fco_set_name_effect('gold')`);
await assert.rejects(db.query(`select public.fco_set_name_effect('diamond')`), /FCO_LUXURY_ONLY/, 'Premium chưa đặt được hiệu ứng Luxury');
assert.equal(await one('select public.fco_mycard_universal($1)', [U]), false, 'Premium chưa có vé vạn năng');
await credit(40000);
assert.equal(await tier(), 'luxury', 'nạp đủ 50.000 FC → Luxury');
assert.ok(Math.abs(Number(await tax()) - 10) < 1e-9, 'Luxury: thuế 40% → 10%');
await db.query(`select public.fco_set_name_effect('diamond')`);
assert.equal(await one('select public.fco_mycard_universal($1)', [U]), true, 'Luxury có vé vạn năng');
await credit(50000);
assert.equal(await tier(), 'royal', '100.000 FC → Royal đứng trên Luxury');
await credit(100000);
assert.equal(await tier(), 'supreme', '200.000 FC → Supreme');
// Thu hồi tụt mốc → hạ theo.
await credit(-170000);
assert.equal(await tier(), 'premium', 'còn 30.000 FC → Premium');
await credit(-30000);
assert.equal(await tier(), 'classic', 'thu hồi hết → Classic');

// Hạng admin đặt tay vẫn giữ; tự lên không hạ hạng admin đặt.
const V = '00000000-0000-0000-0000-0000000000c2';
await db.query(`insert into auth.users(id, email) values ($1, 'tiermanuallong@gmail.com')`, [V]);
await db.query('select public.fco_wallet_lock($1)', [V]);
await db.query(`update public.fco_wallets set account_tier = 'luxury', account_tier_until = null where user_id = $1`, [V]);
await credit(20000, 'admin', V);
assert.equal(await tier(V), 'luxury', 'Luxury admin đặt + nạp 20.000 → vẫn Luxury');
await db.query(`update public.fco_wallets set account_tier = 'classic' where user_id = $1`, [V]);
assert.equal(await tier(V), 'premium', 'admin huỷ Luxury → còn Premium tự lên');

// Đã nạp đủ từ trước: chạy migration là lên ngay.
const W = '00000000-0000-0000-0000-0000000000c3';
await db.query(`insert into auth.users(id, email) values ($1, 'tierbackfilllong@gmail.com')`, [W]);
await db.query('select public.fco_wallet_lock($1)', [W]);
await db.query(`alter table public.fco_fc_ledger disable trigger fco_topup_tier_sync`);
await credit(60000, 'admin', W);
await db.query(`alter table public.fco_fc_ledger enable trigger fco_topup_tier_sync`);
await db.query(`update public.fco_wallets set premium_at = null, luxury_at = null where user_id = $1`, [W]);
assert.equal(await tier(W), 'classic');
await db.exec(readFileSync(`${dir}/202612100028_fco_premium_luxury_topup.sql`, 'utf8'));
assert.equal(await tier(W), 'luxury', 'nạp 60.000 từ trước: chạy migration → Luxury');

// Admin vẫn luôn Supreme (giữ nhánh 202612100025).
await db.query('insert into public.fco_admins(user_id) values ($1)', [W]);
assert.equal(await tier(W), 'supreme');
for (const f of ['fco_premium_topup_fc()', 'fco_luxury_topup_fc()', 'fco_topup_tier_sync()', 'fco_account_tier(uuid)'])
  assert.equal(await one(`select has_function_privilege('authenticated', 'public.${f}', 'execute')`), false, f);
console.log('premium/luxury topup OK');
