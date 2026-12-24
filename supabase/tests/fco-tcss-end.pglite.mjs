// Ẩn Tuyển chọn siêu sao + chốt đua top (202612240011_fco_tcss_end.sql). Chạy: node fco-tcss-end.pglite.mjs <thư mục dự án>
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
const files = readdirSync(dir).filter(f => f.endsWith('.sql')).sort();
const run = async f => {
  let text = readFileSync(`${dir}/${f}`, 'utf8');
  if (f.startsWith('202611220004')) text = text.replace(/if n > 0 then raise exception/, 'if false then raise exception');
  if (f.startsWith('20261122000')) text = text.replace(/do \$\$\nbegin\n  if \(select count\(\*\) from public\.fco_cat_packs[\s\S]*?end \$\$;\n/, '');
  if (/^2026121(10006|90006)/.test(f)) text = text.replace(/do \$\$\r?\ndeclare missing text;[\s\S]*?end \$\$;\r?\n/, '');   // DB trống chưa có gói
  try { await db.exec(text); } catch (e) { errs.push(f + ': ' + e.message.slice(0, 200)); try { await db.exec('rollback'); } catch {} }
};
let fails = 0; const ok = (c, m) => { console.log(c ? 'PASS' : 'FAIL', m); if (!c) fails++; };
for (const f of files.filter(f => f < '202612190005' && !f.startsWith('202612180014'))) await run(f);
const A = '00000000-0000-0000-0000-0000000000a1', B = '00000000-0000-0000-0000-0000000000b1', C = '00000000-0000-0000-0000-0000000000c1', S = '00000000-0000-0000-0000-0000000000d1';
for (const [u, e] of [[A, 'tcssracea@gmail.com'], [B, 'tcssraceb@gmail.com'], [C, 'tcssracec@gmail.com'], [S, 'tcssraces@gmail.com']]) {
  await db.query(`insert into auth.users(id, email) values ($1, $2)`, [u, e]);
  await db.query(`select public.fco_wallet_lock($1::uuid)`, [u]);
  await db.query(`insert into public.fco_verified_accounts(user_id) values ($1::uuid)`, [u]);
  await db.query(`insert into public.fco_tcss_players(user_id) values ($1::uuid)`, [u]);
}
async function as(U, sql) {
  await db.exec(`reset role; select set_config('test.uid', '${U}', false); set role authenticated;`);
  try { return Object.values((await db.query(sql)).rows[0])[0]; } finally { await db.exec('reset role'); }
}
const add = (u, d) => db.query(`update public.fco_tcss_players set points = points + $2, updated_at = now() where user_id = $1::uuid`, [u, d]);
// Trước 0005: A đã có 30 điểm từ đầu sự kiện → chuyển vào Đợt 1.

for (const p of ['202612190005', '202612190007']) await run(files.find(f => f.startsWith(p)));
const END = files.find(f => f.startsWith('202612240011'));
const end = async () => { const r = await db.exec(readFileSync(`${dir}/${END}`, 'utf8')); return r[r.length - 1].rows[0]; };
await db.exec(`update public.fco_tcss_races set starts_at = now() - interval '3 days', ends_at = now() + interval '1 hour', settled_at = null where round = 2;
  update public.fco_tcss_races set starts_at = now() - interval '9 days', ends_at = now() - interval '4 days', settled_at = now() where round = 1;`);
await add(A, 1850); await add(B, 60); await add(C, 9000);
await db.exec(`update public.fco_tcss_races set ends_at = now() - interval '1 minute' where round = 2`);
await db.exec('delete from public.fco_tcss_race_rewards where true');
let r = await end();
ok(r['đợt đua top chưa chốt'] === 1 && (await db.query('select count(*)::int n from public.fco_admin_gifts')).rows[0].n === 0, 'thiếu bảng quà: chưa chốt, không mất quà');
await run(files.find(f => f.startsWith('202612190006')));
r = await end(); console.log(r);
const gifts = async () => (await db.query(`select user_id, note from public.fco_admin_gifts order by note`)).rows;
let g = await gifts();
ok(r['còn chơi được'] === false && r['đợt đua top chưa chốt'] === 0 && r['người top chưa có quà'] === 0, 'thu quyền chơi, chốt đợt 2');
ok(g.length === 3 && g[0].user_id === C && g[1].user_id === A && g[2].user_id === B, 'Top 1–3 (C, A, B) nhận quà đợt 2');
ok(r['người còn quà mốc'] === 3 && r['người còn quà Shop'] === 1 && r['tổng quà Shop còn'] == 1, 'đếm quà chưa nhận: 3 người còn quà mốc, C còn 1 ô Shop 9.000');
r = await end(); g = await gifts(); ok(g.length === 3, 'chạy lại không trao hai lần');
let m = ''; try { await as(A, 'select public.fco_tcss_play(1)'); } catch (e) { m = e.message; } ok(/permission denied/.test(m), 'người chơi không chơi được');
m = ''; try { await as(C, 'select public.fco_tcss_shop(0)'); } catch (e) { m = e.message; } ok(m === '', 'quà Shop chưa nhận vẫn nhận được trên máy chủ ' + m);
console.log(fails ? `${fails} FAIL` : 'ALL PASS'); process.exit(fails ? 1 : 0);
