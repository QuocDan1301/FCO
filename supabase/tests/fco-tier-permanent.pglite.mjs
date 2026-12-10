// Premium / Luxury vĩnh viễn (migration 202612100018_fco_tier_permanent.sql) trên PGlite, áp mọi migration của dự án theo thứ tự.
// Chạy: node fco-tier-permanent.pglite.mjs <thư mục dự án>  (từ thư mục có @electric-sql/pglite, ví dụ D:FCOvv-tmppg)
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
assert.ok(!errs.some(x => x.startsWith('202612100018')), 'migration lỗi: ' + errs.join(' | '));
console.log('migrations áp xong, migration khác lỗi (bỏ qua):', errs.length);
const one = async (sql, params) => Object.values((await db.query(sql, params)).rows[0])[0];
const as = uid => db.query(`select set_config('test.uid', $1, false)`, [uid]);
const tier = uid => one('select public.fco_account_tier($1)', [uid]);
const until = uid => one('select account_tier_until from public.fco_wallets where user_id = $1', [uid]);
const mk = async (n, email) => { const id = `00000000-0000-0000-0000-0000000001${n}`; await db.query(`insert into auth.users(id, email) values ($1, $2)`, [id, email]); await db.query('select public.fco_wallet_lock($1)', [id]); return id; };
const A = await mk('a1', 'permanentactivepremium@gmail.com'), B = await mk('b1', 'permanentexpiredluxury@gmail.com'),
      C = await mk('c1', 'permanentrenewpremium@gmail.com'), ADM = await mk('d1', 'permanenttieradmin@gmail.com'), E = await mk('e1', 'permanenttiertarget@gmail.com');
// Trạng thái theo luật cũ trước khi chạy 0018: A Premium còn 3 ngày; B Luxury hết hạn 2 ngày, không nạp; C Premium hết hạn 1 ngày, đã nạp 10.000 FC trong 7 ngày trước hạn.
await db.query(`update public.fco_wallets set account_tier = 'premium', account_tier_until = now() + interval '3 days' where user_id = $1`, [A]);
await db.query(`update public.fco_wallets set account_tier = 'luxury', account_tier_until = now() - interval '2 days' where user_id = $1`, [B]);
await db.query(`update public.fco_wallets set account_tier = 'premium', account_tier_until = now() - interval '1 day' where user_id = $1`, [C]);
await db.query(`insert into public.fco_fc_ledger(user_id, delta, balance, reason, detail, created_at) values ($1, 10000, 0, 'admin', '{}'::jsonb, now() - interval '3 days')`, [C]);
await db.exec(readFileSync(`${dir}/202612100018_fco_tier_permanent.sql`, 'utf8'));
assert.deepEqual([await tier(A), await until(A)], ['premium', null], 'đang còn hạn → vĩnh viễn');
assert.deepEqual([await tier(B), await until(B)], ['classic', null], 'đã hết hạn, không nạp → Classic');
assert.deepEqual([await tier(C), await until(C)], ['premium', null], 'hết hạn nhưng đủ điều kiện tự gia hạn → giữ, vĩnh viễn');
assert.equal((await db.query('select public.fco_wallet_json($1) j', [A])).rows[0].j.tierUntil, null, 'ví gửi hạn null');
assert.ok(Math.abs(Number(await one('select public.fco_inv_tax($1, $2::jsonb)', [A, JSON.stringify({ marketFee: 40, membership: { svip: 28, premium: 20 } })])) - 14) < 1e-9, 'Premium vĩnh viễn vẫn giảm 65%');

// Admin đặt Luxury → vĩnh viễn; đặt Premium → vĩnh viễn; Huỷ → Classic.
await db.query('insert into public.fco_admins(user_id) values ($1)', [ADM]);
await as(ADM);
let r = (await db.query(`select public.fco_admin_account_tier($1, 'luxury') j`, [E])).rows[0].j;
assert.deepEqual([r.tier, r.until ?? null, await until(E)], ['luxury', null, null]);
r = (await db.query(`select public.fco_admin_account_tier($1, 'premium') j`, [E])).rows[0].j;
assert.deepEqual([r.tier, await until(E)], ['premium', null]);
assert.equal(await one('select public.fco_tier_auto_renew($1)', [E]), false, 'không còn tự gia hạn');
r = (await db.query(`select public.fco_admin_account_tier($1, 'classic') j`, [E])).rows[0].j;
assert.equal(r.tier, 'classic');
// Hạn cũ còn sót (nếu có) vẫn được tôn trọng: quá hạn thì Classic.
await db.query(`update public.fco_wallets set account_tier = 'luxury', account_tier_until = now() - interval '1 minute' where user_id = $1`, [E]);
assert.equal(await tier(E), 'classic');
console.log('tier permanent OK');
