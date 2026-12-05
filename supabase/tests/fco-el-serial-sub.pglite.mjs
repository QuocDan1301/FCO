// Acc test (acc phụ) không đánh số thẻ EL (202612050001): node fco-el-serial-sub.pglite.mjs <thư mục dự án>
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
const MIG = '202612050001_fco_el_serial_skip_sub.sql';
const files = readdirSync(dir).filter(f => f.endsWith('.sql') && f < MIG).sort();
// Như fco-el-serial.pglite.mjs: bỏ chặn 'chưa có gói / cầu thủ trên máy chủ' của Cờ tỷ phú (20261122000x) để có ví ctp_pos cho 202611220017.
const strip = (f, text) => f.startsWith('20261122000') ? text.replace(/do \$\$\nbegin\n  if \(select count\(\*\) from public\.fco_cat_packs[\s\S]*?end \$\$;\n/, '').replace(/if n > 0 then raise exception/, 'if false then raise exception') : text;
for (const f of files) { try { await db.exec(strip(f, readFileSync(`${dir}/${f}`, 'utf8'))); } catch { try { await db.exec('rollback'); } catch {} } }
let fails = 0; const ok = (c, m) => { console.log(c ? 'PASS' : 'FAIL', m); if (!c) fails++; };
let err = '';
try { await db.exec(readFileSync(`${dir}/${MIG}`, 'utf8')); await db.exec(readFileSync(`${dir}/${MIG}`, 'utf8')); } catch (e) { err = e.message; }
ok(!err, `Migration ${MIG} chạy được, chạy lại được ${err}`);
const P = '00000000-0000-0000-0000-0000000000b1', S = '00000000-0000-0000-0000-0000000000c1';
// Acc test: tài khoản có sẵn được admin đánh dấu acc phụ (như fco_admin_sub_set).
await db.query(`insert into auth.users(id, email) values ($1, 'serialreal@gmail.com'), ($2, 'serialtest@gmail.com')`, [P, S]);
await db.query(`insert into public.fco_sub_accounts(user_id, note) values ($1, 'test')`, [S]);
const as = async uid => db.exec(`select set_config('test.uid', '${uid}', false)`);
const mk = async (pid) => (await db.query(`select public.fco_inv_new_card($1, 1) c`, [pid])).rows[0].c;
await as(P); const a = await mk(4085);
await as(S); const b = await mk(4085), b2 = await mk(4086);
await as(P); const c = await mk(4085);
await as(''); const d = await mk(4085);
ok(a.serial === 1 && c.serial === 2, `Người chơi thật vẫn đánh số liên tiếp (#${a.serial}, #${c.serial}) — acc test mở xen giữa không chiếm số`);
ok(b.serial === undefined && b2.serial === undefined && b.playerId === 4085 && b.uid, 'Acc test mở thẻ EL: thẻ không có số');
ok(d.serial === 3, 'Không có người gọi (máy chủ tự cộng) vẫn đánh số như cũ');
const last = (await db.query(`select last from public.fco_card_serials where player_id = 4085`)).rows[0].last;
ok(last === 3 && !(await db.query(`select 1 from public.fco_card_serials where player_id = 4086`)).rows.length, 'Dãy số không tăng khi acc test mở');
await as(S); const n = await mk(100);
ok(n.serial === undefined, 'Thẻ mùa khác không có số');
const priv = (await db.query(`select has_function_privilege('authenticated', 'public.fco_inv_new_card(integer, integer, boolean)', 'execute') a`)).rows[0];
ok(!priv.a, 'Người chơi không tự gọi được hàm tạo thẻ');
console.log(fails ? `${fails} FAIL` : 'ALL PASS');
process.exit(fails ? 1 : 0);
