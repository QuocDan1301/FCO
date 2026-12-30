// Nạp TFC bằng tiền (202612300019_fco_topup_tfc.sql). Chạy: node fco-topup-tfc.pglite.mjs <thư mục dự án>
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
const NAME = '202612300019_fco_topup_tfc.sql', SQL = readFileSync(`${dir}/${NAME}`, 'utf8');
ok(!errs.some(e => e.startsWith(NAME)), 'migration nạp TFC chạy được ' + errs.filter(e => e.startsWith(NAME)).join(' | '));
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
await db.exec('reset role'); await db.exec(SQL); ok(true, 'chạy lại được');
await admin(`insert into public.fco_admins(user_id) values ($1) on conflict do nothing`, [V]);
await admin(`select public.fco_wallet_lock($1)`, [U]); await admin(`update public.fco_wallets set fc = 500, tfc = 5 where user_id = $1`, [U]);
await admin(`insert into public.fco_topup_events (title, starts_at, ends_at, kind) values ('KM', now() - interval '1 hour', now() + interval '1 day', 'fc')`);
const wallet = async () => { const w = (await admin(`select fc, tfc from public.fco_wallets where user_id = $1`, [U]))[0]; return [Number(w.fc), Number(w.tfc)].join(); };
ok((await rpc(U, 'fco_topup_config')).vndPer10Tfc === 1000, 'tỉ giá gửi về trang nạp: 1.000đ = 10 TFC');
let o = await rpc(U, 'fco_topup_tfc_order_create', 50000);
ok(o.tfc === 500 && o.baseFc === 0 && o.bonusFc === 0 && o.vnd === 50000 && o.status === 'pending' && /^FCO[A-Z2-9]{6}$/.test(o.code), '50.000đ → đơn 500 TFC, 0 FC');
ok(await wallet() === '500,5', 'tạo đơn chưa cộng gì');
await fail(/FCO_|permission/, () => rpc(U, 'fco_admin_topup_decide', o.id, true), 'người chơi không tự duyệt được');
await rpc(U, 'fco_topup_order_paid', o.id);
let l = await rpc(V, 'fco_admin_topup_orders', 'open'); ok(l.orders[0].tfc === 500 && l.counts.paid === 1 && Number(l.counts.tfcVndAll) === 0, 'admin thấy đơn TFC chờ duyệt');
let d = await rpc(V, 'fco_admin_topup_decide', o.id, true); ok(d.status === 'approved' && Number(d.tfcNow) === 505 && !d.repeat && await wallet() === '500,505', 'duyệt: +500 TFC, FC giữ nguyên');
d = await rpc(V, 'fco_admin_topup_decide', o.id, true); ok(d.repeat && await wallet() === '500,505', 'duyệt lại không cộng lần hai');
const led = (await admin(`select reason, delta, detail->>'order' code from public.fco_tfc_ledger where user_id = $1`, [U])); ok(led.length === 1 && led[0].reason === 'topup' && Number(led[0].delta) === 500 && led[0].code === o.code, 'sổ TFC ghi lý do topup + mã đơn');
ok(Number((await admin(`select count(*) n from public.fco_fc_ledger where user_id = $1 and reason in ('admin', 'topup_bonus')`, [U]))[0].n) === 0 && Number((await rpc(U, 'fco_my_fc_stats')).topup) === 0 && Number((await rpc(U, 'fco_topup_tiers_me')).totalVnd) === 0, 'không tính vào Đã nạp và mốc khuyến mãi');
l = await rpc(V, 'fco_admin_topup_orders', 'all'); ok(Number(l.counts.vndToday) === 50000 && Number(l.counts.tfcVndToday) === 50000 && Number(l.counts.tfcVndAll) === 50000, 'tiền hôm nay gồm đơn TFC');
o = await rpc(U, 'fco_topup_tfc_order_create', 10000); await rpc(V, 'fco_admin_topup_decide', o.id, false, 'Chưa nhận được tiền'); ok(await wallet() === '500,505', 'từ chối thì không cộng');
o = await rpc(U, 'fco_topup_order_create', 100000); ok(o.tfc === 0 && o.baseFc === 20000, 'đơn FC vẫn như cũ: 100.000đ = 20.000 FC');
await rpc(V, 'fco_admin_topup_decide', o.id, true); const w2 = (await wallet()).split(',').map(Number); ok(w2[0] >= 20500 && w2[1] === 505 && Number((await rpc(U, 'fco_my_fc_stats')).topup) === 20000, 'duyệt đơn FC: cộng FC, TFC giữ nguyên, tính Đã nạp');
for (const bad of [0, 4000, 5500, 50001000, -5000, null]) await fail(/FCO_TOPUP_BAD_AMOUNT/, () => rpc(U, 'fco_topup_tfc_order_create', bad), 'từ chối số tiền ' + bad);
for (let i = 0; i < 5; i++) await rpc(U, i % 2 ? 'fco_topup_order_create' : 'fco_topup_tfc_order_create', 10000);
await fail(/FCO_TOPUP_TOO_MANY/, () => rpc(U, 'fco_topup_tfc_order_create', 10000), 'tối đa 5 đơn đang mở, tính chung FC và TFC');
await as('anon'); await fail(/permission denied/, () => db.query(`select public.fco_topup_tfc_order_create(10000)`), 'chưa đăng nhập không gọi được');
await db.exec(`reset role; select set_config('request.path', '/rpc/fco_topup_tfc_order_create', false)`); ok((await admin(`select public.fco_page_fn() ok`))[0].ok, 'phiên trang nạp được gọi hàm này');
console.log(fails ? `${fails} FAIL` : 'ALL PASS'); process.exit(fails ? 1 : 0);
