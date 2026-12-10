// Sự kiện G.O.A.T — reset toàn bộ (202612100015_fco_goat_reset_all.sql): node fco-goat-reset-all.pglite.mjs <thư mục dự án>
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
const MIG = '202612100015_fco_goat_reset_all.sql';
const strip = (f, text) => { if (f.startsWith('202611220004')) text = text.replace(/if n > 0 then raise exception/, 'if false then raise exception');
  if (f.startsWith('20261122000')) text = text.replace(/do \$\$\nbegin\n  if \(select count\(\*\) from public\.fco_cat_packs[\s\S]*?end \$\$;\n/, ''); return text; };
for (const f of readdirSync(dir).filter(f => f.endsWith('.sql') && f < MIG).sort()) { try { await db.exec(strip(f, readFileSync(`${dir}/${f}`, 'utf8'))); } catch { try { await db.exec('rollback'); } catch {} } }
let fails = 0;
const ok = (cond, msg) => { console.log(cond ? 'PASS' : 'FAIL', msg); if (!cond) fails++; };
const P = 'eeeeeeee-0000-0000-0000-000000000001', Q = 'eeeeeeee-0000-0000-0000-000000000002';
for (const [u, e] of [[P, 'goatresetallplayerone@gmail.com'], [Q, 'goatresetallplayertwo@gmail.com']]) await db.exec(`
  insert into auth.users(id, email) values ('${u}', '${e}');
  insert into public.fco_wallets(user_id) values ('${u}') on conflict (user_id) do nothing;
  update public.fco_wallets set fc = 1000000 where user_id = '${u}';
  insert into public.fco_game_saves(user_id, revision, data) values ('${u}', 1, '{"version":"1","cards":[],"balance":0,"inv":"1"}');
`);
await db.exec(`update public.fco_goat_state set open = true where id = 1`);
const as = async uid => db.query(`select set_config('test.uid', $1, false)`, [uid]);
const call = async (uid, sql) => { await as(uid); try { return { r: (await db.query(`select ${sql} as r`)).rows[0].r }; } catch (e) { return { e: e.message } } };
for (const u of [P, Q]) { const r = await call(u, `public.fco_goat_spin_many(100)`); ok(!r.e, 'quay thử ' + (r.e ?? '')); }
await db.exec(`update public.fco_goat_players set claimed = '{0,5}'`);
const bpBefore = Number((await db.query(`select data->>'balance' b from public.fco_game_saves where user_id = $1`, [P])).rows[0].b);
const ledgerBefore = Number((await db.query(`select count(*)::int n from public.fco_fc_ledger where reason = 'goat'`)).rows[0].n);
const fcBefore = Number((await db.query(`select fc from public.fco_wallets where user_id = $1`, [P])).rows[0].fc);
let err = '';
try { await db.exec(readFileSync(`${dir}/${MIG}`, 'utf8')); } catch (e) { err = e.message; }
ok(!err, `Migration ${MIG} chạy được ${err}`);
ok(Number((await db.query(`select count(*)::int n from public.fco_goat_players`)).rows[0].n) === 0, 'mọi tài khoản mất tiến trình G.O.A.T');
for (const u of [P, Q]) {
  const v = await call(u, `public.fco_goat_config()`);
  ok(!v.e && v.r.state.spins === 0 && v.r.state.round === 1 && (v.r.state.claimed ?? []).length === 0, 'vào lại: vòng 1, 0 lượt, ô Ronaldo / Messi quay ra lại được ' + JSON.stringify(v.r?.state ?? v.e));
}
ok(Number((await db.query(`select data->>'balance' b from public.fco_game_saves where user_id = $1`, [P])).rows[0].b) === bpBefore, 'quà đã nhận (BP) không bị thu hồi');
ok(Number((await db.query(`select fc from public.fco_wallets where user_id = $1`, [P])).rows[0].fc) === fcBefore, 'không hoàn FC');
ok(Number((await db.query(`select count(*)::int n from public.fco_fc_ledger where reason = 'goat'`)).rows[0].n) === ledgerBefore, 'sổ FC goat giữ nguyên');
ok((await db.query(`select open from public.fco_goat_state where id = 1`)).rows[0].open === true, 'không đổi trạng thái mở / đóng');
const again = await call(P, `public.fco_goat_spin_many(10)`);
ok(!again.e && again.r.paid === 2000 && again.r.state.spins === 10, 'quay lại được sau reset ' + (again.e ?? ''));
console.log(fails ? `${fails} FAIL` : 'ALL PASS'); process.exit(fails ? 1 : 0);
