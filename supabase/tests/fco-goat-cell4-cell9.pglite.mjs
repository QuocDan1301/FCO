// Sự kiện G.O.A.T — ô 4 = gói PRIME All (+8), ô 9 = gói DB All (202612100002_fco_goat_cell4_cell9_packs.sql): node fco-goat-cell4-cell9.pglite.mjs <thư mục dự án>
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
const MIG = '202612100002_fco_goat_cell4_cell9_packs.sql';
const strip = (f, text) => { if (f.startsWith('202611220004')) text = text.replace(/if n > 0 then raise exception/, 'if false then raise exception');
  if (f.startsWith('20261122000')) text = text.replace(/do \$\$\nbegin\n  if \(select count\(\*\) from public\.fco_cat_packs[\s\S]*?end \$\$;\n/, ''); return text; };
for (const f of readdirSync(dir).filter(f => f.endsWith('.sql') && f < MIG).sort()) { try { await db.exec(strip(f, readFileSync(`${dir}/${f}`, 'utf8'))); } catch { try { await db.exec('rollback'); } catch {} } }
let err = '';
try { await db.exec(readFileSync(`${dir}/${MIG}`, 'utf8')); await db.exec(readFileSync(`${dir}/${MIG}`, 'utf8')); } catch (e) { err = e.message; try { await db.exec('rollback'); } catch {} }
let fails = 0;
const ok = (cond, msg) => { console.log(cond ? 'PASS' : 'FAIL', msg); if (!cond) fails++; };
ok(!err, `Migration ${MIG} chạy được, chạy lại được ${err}`);
const P = 'eeeeeeee-0000-0000-0000-000000000001';
await db.exec(`
  insert into auth.users(id, email) values ('${P}', 'goatcellfourninetester@gmail.com');
  insert into public.fco_wallets(user_id) values ('${P}') on conflict (user_id) do nothing;
  update public.fco_wallets set fc = 25000 where user_id = '${P}';
  insert into public.fco_game_saves(user_id, revision, data) values ('${P}', 1, '{"version":"1","cards":[],"balance":0,"inv":"1"}');
  update public.fco_goat_state set open = true where id = 1;
`);
const as = async uid => db.query(`select set_config('test.uid', $1, false)`, [uid]);
const call = async (uid, sql) => { await as(uid); try { return { r: (await db.query(`select ${sql} as r`)).rows[0].r }; } catch (e) { return { e: e.message } } };
const save = async () => (await db.query(`select data from public.fco_game_saves where user_id = $1`, [P])).rows[0].data;
const B = 1e9;
const WANT = [{ pack: 'goat-itm-ronaldo', count: 1 }, { bp: 50 * B }, { bp: 150 * B }, { pack: 'goat-prm-all-8', count: 1 }, { bp: 150 * B }, { pack: 'goat-itm-messi', count: 1 }, { bp: 50 * B }, { pack: 'goat-itm-all-7-8', count: 1 }, { pack: 'goat-db-all', count: 1 }, { bp: 1000 * B }];

let r = await call(P, `public.fco_goat_config()`);
ok(!r.e && JSON.stringify(r.r.rules.prizes) === JSON.stringify(WANT) && JSON.stringify(r.r.rules.prices) === '[100,200,400,600,800,1000,1200,1500,2000,2200]', 'config: ô 1 / 4 / 6 / 8 / 9 là gói, ô khác giữ BP, giá giữ nguyên');

const got = {};
for (let i = 0; i < 10; i++) {
  r = await call(P, `public.fco_goat_spin()`);
  if (r.e) { ok(false, `lượt ${i + 1}: ${r.e}`); break; }
  got[r.r.cell] = r.r.reward;
}
ok(JSON.stringify(got[3]) === JSON.stringify(WANT[3]), `trúng ô 4 trả gói PRIME All +8 ${JSON.stringify(got[3])}`);
ok(JSON.stringify(got[8]) === JSON.stringify(WANT[8]), `trúng ô 9 trả gói DB All ${JSON.stringify(got[8])}`);
const d = await save();
ok(['goat-itm-ronaldo', 'goat-prm-all-8', 'goat-itm-messi', 'goat-itm-all-7-8', 'goat-db-all'].every(id => Number(d.unopened?.[id]) === 1), `kho có gói ô 1 / 4 / 6 / 8 / 9 ${JSON.stringify(d.unopened)}`);
ok(Number(d.balance) === 1400 * B, `BP cả vòng còn 1.400B (ô 4 / ô 9 không còn 200B / 250B): ${d.balance}`);
const led = (await db.query(`select sum(delta)::int s from public.fco_fc_ledger where user_id = $1 and reason = 'goat'`, [P])).rows[0];
ok(led.s === -10000, `vẫn 10.000 FC / vòng: ${led.s}`);
console.log(fails ? `${fails} lỗi` : 'TẤT CẢ ĐẠT'); process.exit(fails ? 1 : 0);
