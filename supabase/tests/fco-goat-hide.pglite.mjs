// Ẩn sự kiện G.O.A.T (202612270006_fco_goat_hide.sql): node fco-goat-hide.pglite.mjs <thư mục dự án>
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
const MIG = '202612270006_fco_goat_hide.sql';
const strip = (f, text) => { if (f.startsWith('202611220004')) text = text.replace(/if n > 0 then raise exception/, 'if false then raise exception');
  if (f.startsWith('20261122000')) text = text.replace(/do \$\$\nbegin\n  if \(select count\(\*\) from public\.fco_cat_packs[\s\S]*?end \$\$;\n/, ''); return text; };
for (const f of readdirSync(dir).filter(f => f.endsWith('.sql') && (f < '202612100020' || f.startsWith('202612100022'))).sort()) { try { await db.exec(strip(f, readFileSync(`${dir}/${f}`, 'utf8'))); } catch { try { await db.exec('rollback'); } catch {} } }
let fails = 0;
const ok = (cond, msg) => { console.log(cond ? 'PASS' : 'FAIL', msg); if (!cond) fails++; };
const P = 'eeeeeeee-0000-0000-0000-000000000001';
await db.exec(`
  insert into auth.users(id, email) values ('${P}', 'goatspinhundredtimestester@gmail.com');
  insert into public.fco_wallets(user_id) values ('${P}') on conflict (user_id) do nothing;
  update public.fco_wallets set fc = 99000000 where user_id = '${P}';
  insert into public.fco_game_saves(user_id, revision, data) values ('${P}', 1, '{"version":"1","cards":[],"balance":0,"inv":"1"}');
  update public.fco_goat_state set open = true where id = 1;
`);
const as = async uid => db.query(`select set_config('test.uid', $1, false)`, [uid]);
const call = async (uid, sql) => { await as(uid); try { return { r: (await db.query(`select ${sql} as r`)).rows[0].r }; } catch (e) { return { e: e.message } } };
const save = async () => (await db.query(`select data from public.fco_game_saves where user_id = $1`, [P])).rows[0].data;
const ledger = async () => (await db.query(`select coalesce(sum(delta), 0)::int s, count(*)::int n from public.fco_fc_ledger where user_id = $1 and reason = 'goat'`, [P])).rows[0];
const fc = async () => (await db.query(`select fc::int from public.fco_wallets where user_id = $1`, [P])).rows[0].fc;
const before = await call(P, 'public.fco_goat_spin()');
ok(!before.e, `trước khi ẩn: quay được ${before.e ?? ''}`);
let err = '';
try { await db.exec(readFileSync(`${dir}/${MIG}`, 'utf8')); await db.exec(readFileSync(`${dir}/${MIG}`, 'utf8')); } catch (e) { err = e.message; try { await db.exec('rollback'); } catch {} }
ok(!err, `Migration ${MIG} chạy được, chạy lại được ${err}`);
const f0 = await fc(), l0 = await ledger();
for (const f of ['public.fco_goat_spin()', 'public.fco_goat_spin_many(10)', 'public.fco_goat_spin_many(100)']) ok((await call(P, f)).e?.includes('FCO_EVENT_CLOSED'), `sau khi ẩn: ${f} bị chặn`);
ok(await fc() === f0 && (await ledger()).n === l0.n, 'không trừ FC');
const hist = await call(P, 'public.fco_goat_history()'), cfg = await call(P, 'public.fco_goat_config()');
ok(hist.r?.length === 1, 'lịch sử nhận quà còn nguyên');
ok(cfg.r?.open === false && cfg.r?.state?.spins === 1, 'cấu hình báo đã đóng, số lượt còn nguyên');
await db.exec(`update public.fco_goat_state set open = true where id = 1`);
ok(!(await call(P, 'public.fco_goat_spin()')).e, 'mở lại bằng câu ghi trong file: quay được');
process.exit(fails ? 1 : 0);
