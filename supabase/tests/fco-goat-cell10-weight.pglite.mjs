// Sự kiện G.O.A.T — tỉ lệ ô 10 = 1 (202612100011_fco_goat_cell10_weight.sql): node fco-goat-cell10-weight.pglite.mjs <thư mục dự án>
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
const MIG = '202612100011_fco_goat_cell10_weight.sql';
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
  insert into auth.users(id, email) values ('${P}', 'goatcelltenweightoddstester@gmail.com');
  insert into public.fco_wallets(user_id) values ('${P}') on conflict (user_id) do nothing;
  update public.fco_wallets set fc = 99000000 where user_id = '${P}';
  insert into public.fco_game_saves(user_id, revision, data) values ('${P}', 1, '{"version":"1","cards":[],"balance":0,"inv":"1"}');
  update public.fco_goat_state set open = true where id = 1;
`);
const as = async uid => db.query(`select set_config('test.uid', $1, false)`, [uid]);
const call = async (uid, sql) => { await as(uid); try { return { r: (await db.query(`select ${sql} as r`)).rows[0].r }; } catch (e) { return { e: e.message } } };
const save = async () => (await db.query(`select data from public.fco_game_saves where user_id = $1`, [P])).rows[0].data;
const B = 1e9;
const WANT = [{ pack: 'goat-itm-ronaldo', count: 1 }, { bp: 20 * B }, { bp: 20 * B }, { pack: 'goat-prm-all-8', count: 1 }, { bp: 20 * B }, { pack: 'goat-itm-messi', count: 1 }, { bp: 20 * B }, { pack: 'goat-itm-all-7-8', count: 1 }, { pack: 'goat-db-all', count: 1 }, { bp: 1000 * B }];

const W = [10, 50, 15, 15, 20, 15, 50, 15, 5, 1];
let r = await call(P, `public.fco_goat_config()`);
ok(!r.e && JSON.stringify(r.r.rules.weights) === JSON.stringify(W) && JSON.stringify(r.r.rules.prizes) === JSON.stringify(WANT)
  && JSON.stringify(r.r.rules.once) === '[0,5]' && JSON.stringify(r.r.rules.prices) === JSON.stringify(Array(10).fill(200)), 'config: ô 10 tỉ lệ 1, quà / giá / ô 1 lần giữ nguyên');
// Đã nhận sẵn ô 1 + ô 6 để mọi lượt cùng một phân phối: ô 10 ≈ 1 / 171 ≈ 0,58%.
await db.exec(`insert into public.fco_goat_players (user_id, claimed) values ('${P}', '{0,5}') on conflict (user_id) do update set claimed = '{0,5}'`);
let n = 0, c10 = 0, c2 = 0, bad = '';
for (let k = 0; k < 600; k++) {
  r = await call(P, `public.fco_goat_spin_many(10)`); if (r.e) { bad = r.e; break; }
  for (const c of r.r.cells) { n++; if (c === 9) c10++; if (c === 1) c2++; }
}
ok(!bad, `6.000 lượt chạy được ${bad}`);
const p10 = 1 / 171, sd = Math.sqrt(p10 * (1 - p10) / n);
ok(Math.abs(c10 / n - p10) <= 4 * sd, `ô 10: ${(c10 / n * 100).toFixed(2)}% (mong ${(p10 * 100).toFixed(2)}%, trước đây ≈ ${(0.1 / 170.1 * 100).toFixed(2)}%)`);
ok(Math.abs(c2 / n - 50 / 171) < 0.03, `ô 2: ${(c2 / n * 100).toFixed(1)}% (mong ${(50 / 171 * 100).toFixed(1)}%)`);
console.log(fails ? `${fails} lỗi` : 'TẤT CẢ ĐẠT'); process.exit(fails ? 1 : 0);
