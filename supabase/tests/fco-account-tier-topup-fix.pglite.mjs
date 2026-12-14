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
for (const f of readdirSync(dir).filter(f => f.endsWith('.sql') && f < '202612140001').sort()) {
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

// Mô phỏng máy chủ thật: 0025 chạy lại sau 0028 → hạng Premium / Luxury tự lên mất tác dụng.
const W = '00000000-0000-0000-0000-0000000000c3';
await db.query(`insert into auth.users(id, email) values ($1, 'tierfixlong@gmail.com')`, [W]);
await db.query('select public.fco_wallet_lock($1)', [W]);
await credit(60000, 'admin', W);
await credit(15000, 'admin', U);
assert.equal(await tier(W), 'luxury'); assert.equal(await tier(U), 'premium');
await db.exec(readFileSync(`${dir}/202612100025_fco_admin_full_tier.sql`, 'utf8'));
assert.equal(await tier(W), 'classic', 'tái hiện lỗi: 0025 chạy lại → Luxury tự lên thành Classic');
assert.equal(await tier(U), 'classic', 'tái hiện lỗi: Premium tự lên thành Classic');
// Sửa.
const fix = readFileSync(`${dir}/202612140001_fco_account_tier_topup_fix.sql`, 'utf8');
const res = await db.exec(fix);
assert.equal(await tier(W), 'luxury', 'sau sửa: Luxury');
assert.equal(await tier(U), 'premium', 'sau sửa: Premium');
assert.equal((await db.query('select public.fco_wallet_json($1) j', [W])).rows[0].j.tier, 'luxury', 'ví gửi về game hạng Luxury');
assert.equal((await db.query('select public.fco_wallet_json($1) j', [W])).rows[0].j.tierUntil, null, 'vĩnh viễn');
const last = res[res.length - 1].rows[0];
assert.equal(Number(last['nạp đủ mà vẫn Classic']), 0, 'dòng kết quả: không còn tài khoản lệch');
// Admin vẫn Supreme; Royal / Supreme giữ thứ tự; nạp tiếp vẫn tự lên.
await credit(40000, 'admin', W);
assert.equal(await tier(W), 'royal', 'nạp tiếp đủ 100.000 → Royal');
await db.exec(fix);
assert.equal(await tier(W), 'royal', 'chạy lại file không đổi gì');
console.log('ALL PASS (202612140001)');
