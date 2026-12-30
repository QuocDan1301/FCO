// Tiền tệ TFC (202612300001_fco_tfc.sql). Chạy: node fco-tfc.pglite.mjs <thư mục dự án>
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
const NAME = '202612300001_fco_tfc.sql', SQL = readFileSync(`${dir}/${NAME}`, 'utf8');
ok(!errs.some(e => e.startsWith(NAME)), 'migration TFC chạy được ' + errs.filter(e => e.startsWith(NAME)).join(' | '));
const U = '00000000-0000-0000-0000-00000000000b', V = '00000000-0000-0000-0000-00000000000c';
for (const [i, id] of [U, V].entries()) {
  await db.query(`insert into auth.users(id, email) values ($1, $2)`, [id, `playerlog0${i + 1}@gmail.com`]);
  await db.query(`insert into public.fco_verified_accounts(user_id) values ($1) on conflict do nothing`, [id]);
}
const as = async (role, id = '') => { await db.exec(`reset role; select set_config('test.uid', '${id}', false); set role ${role}`); };
const admin = async (sql, args) => { await db.exec('reset role'); return (await db.query(sql, args)).rows; };
const rpc = async (id, fn, ...args) => { await as('authenticated', id); return (await db.query(`select public.${fn}(${args.map((_, i) => '$' + (i + 1))}) r`, args)).rows[0].r; };
const fail = async (re, f, m) => { let e = null; try { await f(); } catch (x) { e = x.message; } ok(e && re.test(e), `${m}${e && re.test(e) ? '' : ' → ' + e}`); };
const def = async f => (await admin(`select pg_get_functiondef('public.${f}'::regprocedure) d`))[0].d;
const before = [await def('fco_wallet_json(uuid)'), await def('fco_admin_account_reset(uuid, boolean)')];
await db.exec('reset role'); await db.exec(SQL);
ok(before[0] === await def('fco_wallet_json(uuid)') && before[1] === await def('fco_admin_account_reset(uuid, boolean)'), 'chạy lại không vá chồng');
await admin(`select public.fco_wallet_lock($1)`, [U]); await admin(`update public.fco_wallets set fc = 1250, stp = 7 where user_id = $1`, [U]);
let r = await rpc(U, 'fco_tfc_exchange', 3);
ok(Number(r.fc) === 950 && Number(r.tfc) === 3 && Number(r.stp) === 7, '300 FC → 3 TFC, STP giữ nguyên: ' + JSON.stringify([r.fc, r.tfc, r.stp]));
await fail(/FCO_NOT_ENOUGH_FC/, () => rpc(U, 'fco_tfc_exchange', 10), 'thiếu FC thì không đổi được');
for (const bad of [0, -5, 100001, null]) await fail(/FCO_BAD_COUNT/, () => rpc(U, 'fco_tfc_exchange', bad), 'từ chối số ' + bad);
r = await rpc(U, 'fco_tfc_exchange', 9);
ok(Number(r.fc) === 50 && Number(r.tfc) === 12, 'đổi hết: còn 50 FC, 12 TFC');
const w = (await admin(`select fc, tfc from public.fco_wallets where user_id = $1`, [U]))[0], l = await admin(`select delta, balance, reason from public.fco_tfc_ledger where user_id = $1 order by id`, [U]);
ok(Number(w.fc) === 50 && Number(w.tfc) === 12 && l.length === 2 && Number(l[1].balance) === 12, 'ví khớp sổ TFC, lần hỏng không để lại dòng nào');
const fl = await admin(`select delta from public.fco_fc_ledger where user_id = $1 and reason = 'tfc' order by id`, [U]);
ok(fl.map(x => Number(x.delta)).join() === '-300,-900', 'sổ FC ghi −300, −900');
await as('authenticated', U); await fail(/permission denied/, () => db.query(`select public.fco_apply_tfc($1, 5, 'x')`, [U]), 'người chơi không tự cộng TFC được');
await fail(/permission denied/, () => db.query(`select * from public.fco_tfc_ledger`), 'người chơi không đọc sổ TFC');
let e2 = null, n = 0; try { n = (await db.query(`update public.fco_wallets set tfc = 99 where user_id = $1`, [U])).affectedRows; } catch (e) { e2 = e.message; } ok(e2 || !n, 'người chơi không sửa thẳng ví');
await as('anon'); await fail(/permission denied/, () => db.query(`select public.fco_tfc_exchange(1)`), 'chưa đăng nhập không gọi được');
await admin(`insert into public.fco_admins(user_id) values ($1) on conflict do nothing`, [V]);
await rpc(V, 'fco_admin_account_reset', U, false);
ok(Number((await admin(`select tfc from public.fco_wallets where user_id = $1`, [U]))[0].tfc) === 12, 'admin reset giữ FC: TFC giữ nguyên');
await rpc(V, 'fco_admin_account_reset', U, true);
ok(Number((await admin(`select tfc from public.fco_wallets where user_id = $1`, [U]))[0].tfc) === 0, 'admin reset cả FC: TFC về 0');
console.log(fails ? `${fails} FAIL` : 'ALL PASS'); process.exit(fails ? 1 : 0);
