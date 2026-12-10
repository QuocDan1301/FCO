// Sự kiện G.O.A.T — ô 3 / ô 5 = 50B (202612100008_fco_goat_cell3_cell5_50b.sql): node fco-goat-cell3-cell5.pglite.mjs <thư mục dự án>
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
const MIG = '202612100008_fco_goat_cell3_cell5_50b.sql';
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
  insert into auth.users(id, email) values ('${P}', 'goatcellthreefivetester@gmail.com');
  insert into public.fco_wallets(user_id) values ('${P}') on conflict (user_id) do nothing;
  update public.fco_wallets set fc = 99000000 where user_id = '${P}';
  insert into public.fco_game_saves(user_id, revision, data) values ('${P}', 1, '{"version":"1","cards":[],"balance":0,"inv":"1"}');
  update public.fco_goat_state set open = true where id = 1;
`);
const as = async uid => db.query(`select set_config('test.uid', $1, false)`, [uid]);
const call = async (uid, sql) => { await as(uid); try { return { r: (await db.query(`select ${sql} as r`)).rows[0].r }; } catch (e) { return { e: e.message } } };
const save = async () => (await db.query(`select data from public.fco_game_saves where user_id = $1`, [P])).rows[0].data;
const B = 1e9;
const WANT = [{ pack: 'goat-itm-ronaldo', count: 1 }, { bp: 50 * B }, { bp: 50 * B }, { pack: 'goat-prm-all-8', count: 1 }, { bp: 50 * B }, { pack: 'goat-itm-messi', count: 1 }, { bp: 50 * B }, { pack: 'goat-itm-all-7-8', count: 1 }, { pack: 'goat-db-all', count: 1 }, { bp: 1000 * B }];

let r = await call(P, `public.fco_goat_config()`);
ok(!r.e && JSON.stringify(r.r.rules.prizes) === JSON.stringify(WANT) && JSON.stringify(r.r.rules.once) === '[0,5]'
  && JSON.stringify(r.r.rules.prices) === JSON.stringify(Array(10).fill(200)) && JSON.stringify(r.r.rules.weights) === '[10,50,15,15,20,15,50,15,5,0.1]', 'config: ô 3 / ô 5 = 50B, giá / tỉ lệ / ô 1 lần giữ nguyên');
const seen = {}; let bpWant = 0, bad = '';
for (let k = 0; k < 40 && !(seen[2] && seen[4]); k++) {
  r = await call(P, `public.fco_goat_spin_many(10)`); if (r.e) { bad = r.e; break; }
  r.r.cells.forEach((c, i) => { seen[c] = r.r.rewards[i]; const x = r.r.rewards[i]; if (x && 'bp' in x) bpWant += x.bp; });
}
ok(!bad, `quay được ${bad}`);
ok(JSON.stringify(seen[2]) === JSON.stringify({ bp: 50 * B }) && JSON.stringify(seen[4]) === JSON.stringify({ bp: 50 * B }), `trúng ô 3 / ô 5 nhận 50B: ${JSON.stringify(seen[2])} / ${JSON.stringify(seen[4])}`);
const d = await save();
ok(Number(d.balance) === bpWant, `BP cộng đúng tổng: ${d.balance} = ${bpWant}`);
r = await call(P, `public.fco_goat_spin()`);
ok(!r.e && r.r.paid === 200, `quay 1 lượt vẫn 200 FC: ${r.e ?? r.r.paid}`);
console.log(fails ? `${fails} lỗi` : 'TẤT CẢ ĐẠT'); process.exit(fails ? 1 : 0);
