// Shop quà tích lũy đặc biệt Bi Lắc (202612110003_fco_bilac_shop.sql). Chạy: node fco-bilac-shop.pglite.mjs <thư mục dự án>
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
const MIG = '202612110003';
const files = readdirSync(dir).filter(f => f.endsWith('.sql')).sort();
const run = async f => {
  let text = readFileSync(`${dir}/${f}`, 'utf8');
  if (f.startsWith('202611220004')) text = text.replace(/if n > 0 then raise exception/, 'if false then raise exception');
  if (f.startsWith('20261122000')) text = text.replace(/do \$\$\nbegin\n  if \(select count\(\*\) from public\.fco_cat_packs[\s\S]*?end \$\$;\n/, '');
  try { await db.exec(text); } catch (e) { errs.push(f + ': ' + e.message.slice(0, 200)); try { await db.exec('rollback'); } catch {} }
};
for (const f of files.filter(f => f <= MIG)) await run(f);
let fails = 0; const ok = (c, m) => { console.log(c ? 'PASS' : 'FAIL', m); if (!c) fails++; };
ok(!errs.some(e => e.startsWith('20261211')), 'migration 202612110002 / 0003 chạy được ' + errs.filter(e => e.startsWith('20261211')).join(' | '));
await run(files.find(f => f.startsWith(MIG)));
ok(!errs.some(e => e.startsWith(MIG)), 'chạy lại 0003 được');
const U = '00000000-0000-0000-0000-0000000000c1';
await db.query(`insert into auth.users(id, email) values ($1, 'bilacshoptest@gmail.com')`, [U]);
await db.query(`select public.fco_wallet_lock($1::uuid)`, [U]);
await db.query(`insert into public.fco_verified_accounts(user_id) values ($1::uuid)`, [U]);
async function as(sql) {
  await db.exec(`reset role; select set_config('test.uid', '${U}', false); set role authenticated;`);
  try { return Object.values((await db.query(sql)).rows[0])[0]; } finally { await db.exec('reset role'); }
}
const err = async sql => { try { await as(sql); return ''; } catch (e) { return e.message; } };
let cfg = await as('select public.fco_bilac_config()');
ok(Array.isArray(cfg.shop) && cfg.shop.length === 0 && cfg.round === 1250, 'config có shop (trống, chờ quà), vòng 1.250');
await db.exec(`insert into public.fco_bilac_shop(id, unlock_points, rewards) values (1, 6250, '[{"bp":230000000}]'), (2, 8750, '[{"fc":50},{"bp":1}]')`);
cfg = await as('select public.fco_bilac_config()');
ok(cfg.shop.length === 2 && cfg.shop[0].unlock === 6250 && cfg.shop[0].claimed === false, 'config liệt kê ô shop');
const ms = cfg.milestones.findIndex(m => m.points === 1250);
const setPts = p => db.query(`update public.fco_wallets set bilac_points = $2 where user_id = $1::uuid`, [U, p]);
await setPts(6000);
ok(/FCO_BILAC_SHOP_LOCKED/.test(await err('select public.fco_bilac_shop_buy(1)')), 'chưa đủ 6.250 điểm: khoá');
ok(/FCO_BILAC_SHOP_UNKNOWN/.test(await err('select public.fco_bilac_shop_buy(99)')), 'ô không có');
await setPts(6250);   // mốc 1.250: 1 + (6250 − 1250) / 1250 = 5 lượt
const r1 = await as('select public.fco_bilac_shop_buy(1)');
ok(r1.wallet.bilac.claimed[ms] === 1 && r1.shop[0].claimed === true && r1.rewards[0].bp === 230000000, 'đổi ô 1: trừ 1 lượt mốc 1.250 (còn 4), ô đánh dấu đã đổi');
ok(/FCO_BILAC_SHOP_CLAIMED/.test(await err('select public.fco_bilac_shop_buy(1)')), 'mỗi ô 1 lần');
ok(/FCO_BILAC_SHOP_LOCKED/.test(await err('select public.fco_bilac_shop_buy(2)')), 'ô 2 chưa mở (8.750)');
await setPts(8750);
// Dùng hết lượt mốc 1.250 bằng nhận quà mốc thường: 7 lượt, đã dùng 1 → nhận 6 lần.
for (let k = 0; k < 6; k++) await as(`select public.fco_bilac_claim(${ms}, 0)`);
ok(/FCO_BILAC_SHOP_NO_TURNS/.test(await err('select public.fco_bilac_shop_buy(2)')), 'hết lượt mốc 1.250: không đổi được');
ok(/FCO_MILESTONE_CLAIMED/.test(await err(`select public.fco_bilac_claim(${ms}, 0)`)), 'chung bộ đếm với quà mốc 1.250');
await setPts(10000);
const fcBefore = Number((await db.query(`select fc from public.fco_wallets where user_id = $1::uuid`, [U])).rows[0].fc);
const r2 = await as('select public.fco_bilac_shop_buy(2)');
ok(r2.wallet.fc === fcBefore + 50 && r2.wallet.bilac.claimed[ms] === 8, `đổi ô 2: +50 FC vào ví (${fcBefore} → ${r2.wallet.fc}), lượt mốc 8/8`);
await db.exec(`reset role; set role anon;`);
let anonErr = ''; try { await db.query(`select public.fco_bilac_shop_buy(1)`); } catch (e) { anonErr = e.message; } await db.exec('reset role');
ok(/permission denied/.test(anonErr), 'khách không gọi được');
await db.exec(`reset role; select set_config('test.uid', '${U}', false); set role authenticated;`);
let viewErr = ''; try { await db.query(`select public.fco_bilac_shop_view('${U}')`); } catch (e) { viewErr = e.message; } await db.exec('reset role');
ok(/permission denied/.test(viewErr), 'fco_bilac_shop_view chỉ dùng nội bộ');
console.log(fails ? `${fails} FAIL` : 'ALL PASS');
process.exit(fails ? 1 : 0);