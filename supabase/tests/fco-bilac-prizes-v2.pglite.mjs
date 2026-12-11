// Bộ quà Bi Lắc mới (202612110004_fco_bilac_prizes_v2.sql). Chạy: node fco-bilac-prizes-v2.pglite.mjs <thư mục dự án>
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
const MIG = '202612110004';
const files = readdirSync(dir).filter(f => f.endsWith('.sql')).sort();
const run = async f => {
  let text = readFileSync(`${dir}/${f}`, 'utf8');
  if (f.startsWith('202611220004')) text = text.replace(/if n > 0 then raise exception/, 'if false then raise exception');
  if (f.startsWith('20261122000')) text = text.replace(/do \$\$\nbegin\n  if \(select count\(\*\) from public\.fco_cat_packs[\s\S]*?end \$\$;\n/, '');
  try { await db.exec(text); } catch (e) { errs.push(f + ': ' + e.message.slice(0, 200)); try { await db.exec('rollback'); } catch {} }
};
for (const f of files.filter(f => f < MIG)) await run(f);
let fails = 0; const ok = (c, m) => { console.log(c ? 'PASS' : 'FAIL', m); if (!c) fails++; };
const file = files.find(f => f.startsWith(MIG));
const text = readFileSync(`${dir}/${file}`, 'utf8');
const before = errs.length;
await run(file);
ok(errs.length === before + 1 && /Chưa có gói bl-n-/.test(errs.at(-1)), 'chưa đồng bộ gói: báo lỗi, không đổi gì');
ok((await db.query(`select rewards->0->>'pack' p from public.fco_bilac_rows where id = 'club3'`)).rows[0].p === 'bl-up26-30', 'lỗi thì giữ quà cũ');
// Giả lập đã đồng bộ: bỏ khối kiểm tra gói.
const noGuard = text.replace(/do \$\$\ndeclare missing text;[\s\S]*?end \$\$;\n/, '');
for (let k = 0; k < 2; k++) { try { await db.exec(noGuard); } catch (e) { ok(false, 'chạy file: ' + e.message); try { await db.exec('rollback'); } catch {} } }
const rows = (await db.query(`select id, rewards, weights from public.fco_bilac_rows order by sort`)).rows;
ok(rows.every(r => r.rewards.length === r.weights.length), 'mỗi hàng: số quà = số tỉ lệ');
const R = Object.fromEntries(rows.map(r => [r.id, r]));
ok(R.club3.rewards[0].pack === 'bl-n-club3-1' && R.bp3.rewards[0].bp === 450000000 && R.fc3.rewards[0].fc === 3000 && R.mixed.rewards[0].pack === 'eternal', 'hàng bóng đúng danh sách mới');
ok(JSON.stringify(R.club3.weights) === '[4,26,120,850]', 'tỉ lệ giữ nguyên');
const ms = (await db.query(`select idx, points, options, rewards from public.fco_bilac_milestones order by idx`)).rows;
ok(ms.length === 23 && ms[0].points === 1 && ms[22].points === 1250 && ms[22].options.length === 4, '23 mốc, mốc 1.250 chọn 1 trong 4');
ok(ms[0].options[0].some(r => r.pack === 'phieu-thue-30') && ms[22].options[0].some(r => r.bp === 200000000), 'mốc 1 có phiếu 30%, mốc 1.250 có 200M BP');
ok(ms.every(m => JSON.stringify(m.rewards) === JSON.stringify(m.options[0])), 'rewards = lựa chọn đầu');
const shop = (await db.query(`select id, unlock_points u, rewards from public.fco_bilac_shop order by id`)).rows;
ok(JSON.stringify(shop.map(s => s.u)) === '[6250,8750,12500,12500,18750,25000,31250,37500,37500,43750,43750]', 'shop 11 ô, mở khoá theo vòng × 1.250');
ok(shop[0].rewards.some(r => r.pack === 'phieu-thue-35') && shop[10].rewards.some(r => r.bp === 400000000), 'shop: phiếu 35% … 400M BP');
const U = '00000000-0000-0000-0000-0000000000d1';
await db.query(`insert into auth.users(id, email) values ($1, 'bilacprizev2@gmail.com')`, [U]);
await db.query(`select public.fco_wallet_lock($1::uuid)`, [U]);
await db.query(`insert into public.fco_verified_accounts(user_id) values ($1::uuid)`, [U]);
await db.query(`update public.fco_wallets set bilac_points = 6250 where user_id = $1::uuid`, [U]);
await db.exec(`reset role; select set_config('test.uid', '${U}', false); set role authenticated;`);
let buy; try { buy = (await db.query(`select public.fco_bilac_shop_buy(1) r`)).rows[0].r; } catch (e) { ok(false, e.message); } await db.exec('reset role');
ok(buy && buy.rewards.length === 3 && buy.shop[0].claimed, 'đổi được ô 6.250');
console.log(fails ? `${fails} FAIL` : 'ALL PASS');
process.exit(fails ? 1 : 0);