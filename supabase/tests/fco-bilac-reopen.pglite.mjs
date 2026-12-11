// Mở lại Bi Lắc (202612110002_fco_bilac_reopen.sql): chơi / nhận mốc chạy được sau toàn bộ migration. Chạy: node fco-bilac-reopen.pglite.mjs <thư mục dự án>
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
const MIG = '202612110002';
const files = readdirSync(dir).filter(f => f.endsWith('.sql')).sort();
const run = async f => {
  let text = readFileSync(`${dir}/${f}`, 'utf8');
  if (f.startsWith('202611220004')) text = text.replace(/if n > 0 then raise exception/, 'if false then raise exception');
  if (f.startsWith('20261122000')) text = text.replace(/do \$\$\nbegin\n  if \(select count\(\*\) from public\.fco_cat_packs[\s\S]*?end \$\$;\n/, '');
  try { await db.exec(text); } catch (e) { errs.push(f + ': ' + e.message.slice(0, 200)); try { await db.exec('rollback'); } catch {} }
};
for (const f of files.filter(f => f < MIG)) await run(f);
let fails = 0; const ok = (c, m) => { console.log(c ? 'PASS' : 'FAIL', m); if (!c) fails++; };
// Vài migration cần dữ liệu gói đồng bộ (gr-*, vqm-*) báo lỗi trên CSDL trống — như các file test khác, chỉ soát lỗi của file mới.
const before = errs.length;
const U = '00000000-0000-0000-0000-0000000000b1';
await db.query(`insert into auth.users(id, email) values ($1, 'bilacreopen@gmail.com')`, [U]);
await db.query(`select public.fco_wallet_lock($1::uuid)`, [U]);
await db.query(`insert into public.fco_verified_accounts(user_id) values ($1::uuid)`, [U]);   // 202612100020: tài khoản chưa xác nhận bị chặn
async function as(sql) {
  await db.exec(`reset role; select set_config('test.uid', '${U}', false); set role authenticated;`);
  try { return Object.values((await db.query(sql)).rows[0])[0]; } finally { await db.exec('reset role'); }
}
const err = async sql => { try { await as(sql); return ''; } catch (e) { return e.message; } };
ok(/permission denied/.test(await err(`select public.fco_bilac_play(1, 'free')`)), 'trước file: người chơi không gọi được fco_bilac_play');
await run(files.find(f => f.startsWith(MIG)));
await run(files.find(f => f.startsWith(MIG)));
ok(errs.length === before, `Migration ${MIG} chạy được (2 lần) ` + errs.slice(before).join(' | '));
const cfg = await as('select public.fco_bilac_config()');
ok(cfg.rows.length > 0 && cfg.milestones.length > 0, `cấu hình: ${cfg.rows.length} hàng, ${cfg.milestones.length} mốc`);
const free = await as(`select public.fco_bilac_play(1, 'free')`);
ok(free.paid === 0 && free.plays.length === 1 && free.wallet.bilac.freeToday === false, 'lượt miễn phí chạy được');
ok(/FCO_NO_FREE_PLAYS/.test(await err(`select public.fco_bilac_play(1, 'free')`)), 'miễn phí 1 lần/ngày');
await db.query(`select public.fco_apply_fc($1::uuid, 100000, 'admin', '{}')`, [U]);
let points = free.points, plays = 1;
for (let k = 0; k < 10; k++) { const r = await as(`select public.fco_bilac_play(50, 'fc')`); points += r.points; plays += r.plays.length; if (r.paid !== 900) ok(false, 'giá 50 lượt'); }
const w = await as('select public.fco_wallet()');
ok(w.bilac.points === points && plays === 501, `chơi FC: ${plays} lượt, ${points} điểm khớp ví`);
const sum = Number(await (async () => (await db.query(`select coalesce(sum(delta),0)::bigint s from public.fco_fc_ledger where user_id = $1`, [U])).rows[0].s)());
ok(sum === w.fc, `sổ cái FC khớp số dư (${sum} / ${w.fc})`);
const c = await as('select public.fco_bilac_claim(0)');
ok(c.wallet.bilac.claimed.length === 1 && c.rewards.length > 0, 'nhận quà mốc 0 (claimed ghi số điểm mốc: ' + JSON.stringify(c.wallet.bilac.claimed) + ')');
ok(/FCO_MILESTONE_CLAIMED/.test(await err('select public.fco_bilac_claim(0)')), 'mốc 1 lần');
await db.exec(`reset role; set role anon;`);
let anonErr = ''; try { await db.query(`select public.fco_bilac_play(1, 'free')`); } catch (e) { anonErr = e.message; } await db.exec('reset role');
ok(/permission denied/.test(anonErr), 'khách (anon) vẫn không gọi được');
console.log(fails ? `${fails} FAIL` : 'ALL PASS');
process.exit(fails ? 1 : 0);