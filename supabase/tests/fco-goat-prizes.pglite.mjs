// Sự kiện G.O.A.T — quà BP trong ô (202612090007_fco_goat_prizes.sql): node fco-goat-prizes.pglite.mjs <thư mục dự án>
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
const MIG = '202612090007_fco_goat_prizes.sql';
const strip = (f, text) => { if (f.startsWith('202611220004')) text = text.replace(/if n > 0 then raise exception/, 'if false then raise exception');
  if (f.startsWith('20261122000')) text = text.replace(/do \$\$\nbegin\n  if \(select count\(\*\) from public\.fco_cat_packs[\s\S]*?end \$\$;\n/, ''); return text; };
for (const f of readdirSync(dir).filter(f => f.endsWith('.sql') && f < MIG).sort()) { try { await db.exec(strip(f, readFileSync(`${dir}/${f}`, 'utf8'))); } catch { try { await db.exec('rollback'); } catch {} } }
let err = '';
try { await db.exec(readFileSync(`${dir}/${MIG}`, 'utf8')); await db.exec(readFileSync(`${dir}/${MIG}`, 'utf8')); } catch (e) { err = e.message; try { await db.exec('rollback'); } catch {} }
let fails = 0;
const ok = (cond, msg) => { console.log(cond ? 'PASS' : 'FAIL', msg); if (!cond) fails++; };
ok(!err, `Migration ${MIG} chạy được, chạy lại được ${err}`);
const U = n => `eeeeeeee-0000-0000-0000-00000000000${n}`;
const [P, L] = [1, 2].map(U);
await db.exec(`
  insert into auth.users(id, email) values ('${P}', 'goatprizeplayer@gmail.com'), ('${L}', 'goatlocalplayer@gmail.com');
  insert into public.fco_wallets(user_id) values ('${P}'), ('${L}') on conflict (user_id) do nothing;
  update public.fco_wallets set fc = 25000 where user_id in ('${P}', '${L}');
  insert into public.fco_game_saves(user_id, revision, data) values ('${P}', 1, '{"version":"1","cards":[],"balance":1000,"inv":"1"}');
  update public.fco_goat_state set open = true where id = 1;
`);
const as = async uid => db.query(`select set_config('test.uid', $1, false)`, [uid]);
const call = async (uid, sql) => { await as(uid); try { return { r: (await db.query(`select ${sql} as r`)).rows[0].r }; } catch (e) { return { e: e.message } } };
const bal = async uid => Number((await db.query(`select data->>'balance' b from public.fco_game_saves where user_id = $1`, [uid])).rows[0]?.b ?? NaN);
// Ô 1 … 10 (chỉ số 0 … 9): ô 1 và ô 6 chưa có quà.
const PRIZE = [0, 50e9, 150e9, 200e9, 150e9, 0, 50e9, 150e9, 250e9, 1000e9];

let r = await call(P, `public.fco_goat_config()`);
ok(!r.e && r.r.rules.prizes.length === 10 && r.r.rules.prizes.map(p => p?.bp ?? 0).join() === PRIZE.join(), `config: quà 10 ô ${JSON.stringify(r.r?.rules?.prizes)}`);

let expect = 1000, allOk = true, rows = [];
for (let i = 0; i < 10; i++) {
  r = await call(P, `public.fco_goat_spin()`);
  if (r.e) { ok(false, `lượt ${i + 1}: ${r.e}`); allOk = false; break; }
  const want = PRIZE[r.r.cell];
  expect += want;
  const rewardOk = want ? r.r.reward?.bp === want && r.r.save?.data?.balance === expect : r.r.reward === null && r.r.save === null;
  rows.push(`ô ${r.r.cell + 1}: ${want / 1e9}B`);
  if (!rewardOk || await bal(P) !== expect) { allOk = false; ok(false, `lượt ${i + 1} ô ${r.r.cell + 1}: ${JSON.stringify(r.r.reward)} balance ${await bal(P)} ≠ ${expect}`); }
}
ok(allOk, `10 lượt: mỗi ô cộng đúng BP (${rows.join(', ')})`);
ok(await bal(P) === 1000 + 2000e9, `cả vòng +2.000B BP: ${await bal(P)}`);
const hist = (await db.query(`select data->'history' h from public.fco_game_saves where user_id = $1`, [P])).rows[0].h;
ok(JSON.stringify(hist ?? []).includes('G.O.A.T · ô '), 'lịch sử kho ghi "G.O.A.T · ô n"');
const led = (await db.query(`select sum(delta)::int s from public.fco_fc_ledger where user_id = $1 and reason = 'goat'`, [P])).rows[0];
ok(led.s === -10000, `vẫn đúng 10.000 FC / vòng: ${led.s}`);

// Tài khoản chưa chuyển kho lên máy chủ: vẫn quay được, trả reward để game tự cộng, save = null.
r = await call(L, `public.fco_goat_spin()`);
ok(!r.e && r.r.save === null && (r.r.reward === null || r.r.reward.bp === PRIZE[r.r.cell]), `kho chưa lên máy chủ: reward trả về, save null ${r.e ?? ''}`);

const priv = (await db.query(`select has_function_privilege('anon', 'public.fco_goat_spin()', 'execute') a, has_function_privilege('authenticated', 'public.fco_goat_spin()', 'execute') b,
  has_function_privilege('authenticated', 'public.fco_goat_rules()', 'execute') c`)).rows[0];
ok(!priv.a && priv.b && !priv.c, `quyền ${JSON.stringify(priv)}`);
console.log(fails ? `${fails} lỗi` : 'TẤT CẢ ĐẠT'); process.exit(fails ? 1 : 0);
