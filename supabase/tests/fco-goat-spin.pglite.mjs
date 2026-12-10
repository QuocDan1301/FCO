// Sự kiện G.O.A.T — lượt quay (202612090006_fco_goat_spin.sql): node fco-goat-spin.pglite.mjs <thư mục dự án>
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
const MIG = '202612090006_fco_goat_spin.sql';
const strip = (f, text) => { if (f.startsWith('202611220004')) text = text.replace(/if n > 0 then raise exception/, 'if false then raise exception');
  if (f.startsWith('20261122000')) text = text.replace(/do \$\$\nbegin\n  if \(select count\(\*\) from public\.fco_cat_packs[\s\S]*?end \$\$;\n/, ''); return text; };
for (const f of readdirSync(dir).filter(f => f.endsWith('.sql') && f < MIG).sort()) { try { await db.exec(strip(f, readFileSync(`${dir}/${f}`, 'utf8'))); } catch { try { await db.exec('rollback'); } catch {} } }
let err = '';
try { await db.exec(readFileSync(`${dir}/${MIG}`, 'utf8')); await db.exec(readFileSync(`${dir}/${MIG}`, 'utf8')); } catch (e) { err = e.message; try { await db.exec('rollback'); } catch {} }
let fails = 0;
const ok = (cond, msg) => { console.log(cond ? 'PASS' : 'FAIL', msg); if (!cond) fails++; };
ok(!err, `Migration ${MIG} chạy được, chạy lại được ${err}`);
const U = n => `eeeeeeee-0000-0000-0000-00000000000${n}`;
const [P, A, Q] = [1, 2, 3].map(U);
await db.exec(`
  insert into auth.users(id, email) values ('${P}', 'goatplayeracc@gmail.com'), ('${A}', 'goatadminacc@gmail.com'), ('${Q}', 'goatpooracc@gmail.com');
  insert into public.fco_wallets(user_id) values ('${P}'), ('${A}'), ('${Q}') on conflict (user_id) do nothing;
  update public.fco_wallets set fc = 25000 where user_id in ('${P}', '${A}');
  update public.fco_wallets set fc = 250 where user_id = '${Q}';
  insert into public.fco_admins(user_id) values ('${A}') on conflict do nothing;
`);
const as = async uid => db.query(`select set_config('test.uid', $1, false)`, [uid]);
const call = async (uid, sql) => { await as(uid); try { return { r: (await db.query(`select ${sql} as r`)).rows[0].r }; } catch (e) { return { e: e.message } } };
const fc = async uid => Number((await db.query(`select fc from public.fco_wallets where user_id = $1`, [uid])).rows[0].fc);

// 1) Sự kiện đóng: người chơi thường không quay được; admin (mã 2 lớp) quay thử được.
let r = await call(P, `public.fco_goat_spin()`);
ok(/FCO_EVENT_CLOSED/.test(r.e ?? ''), 'đóng: người chơi không quay được');
r = await call(A, `public.fco_goat_spin()`);
ok(!r.e && r.r.paid === 100 && await fc(A) === 24900, `đóng: admin quay thử được, trả 100 FC ${r.e ?? ''}`);
r = await call(P, `public.fco_goat_config()`);
ok(!r.e && r.r.open === false && JSON.stringify(r.r.rules.prices) === '[100,200,400,600,800,1000,1200,1500,2000,2200]' && r.r.state.round === 1 && r.r.state.hits.length === 0, 'config: giá 10 lượt, tài khoản mới vòng 1 chưa trúng ô nào');

// 2) Mở: quay đủ 10 lượt → 10 ô khác nhau, tổng 10.000 FC, lượt 10 sang vòng mới.
await db.exec(`update public.fco_goat_state set open = true where id = 1`);
const cells = [], paid = []; let lastDone = null, doneEarly = false;
for (let i = 0; i < 10; i++) {
  r = await call(P, `public.fco_goat_spin()`);
  if (r.e) { ok(false, `lượt ${i + 1}: ${r.e}`); break; }
  cells.push(r.r.cell); paid.push(r.r.paid);
  if (i < 9 && r.r.done) doneEarly = true;
  if (i < 9) ok(r.r.state.hits.length === i + 1 && r.r.state.hits.includes(r.r.cell), `lượt ${i + 1}: ô ${r.r.cell}, giá ${r.r.paid}`);
  lastDone = r.r;
}
ok(new Set(cells).size === 10 && cells.every(c => c >= 0 && c <= 9), `10 lượt trúng đủ 10 ô khác nhau: ${cells.join(',')}`);
ok(paid.reduce((a, b) => a + b, 0) === 10000 && JSON.stringify(paid) === '[100,200,400,600,800,1000,1200,1500,2000,2200]', `tổng 10.000 FC: ${paid.join('+')}`);
ok(!doneEarly && lastDone?.done === true && lastDone.round === 1 && lastDone.state.round === 2 && lastDone.state.hits.length === 0, 'lượt 10: done, sang vòng 2, bảng trống');
ok(await fc(P) === 15000, `FC còn ${await fc(P)} (25.000 − 10.000)`);
r = await call(P, `public.fco_goat_spin()`);
ok(!r.e && r.r.paid === 100 && r.r.round === 2, 'vòng 2: giá về 100 FC');
const led = (await db.query(`select count(*)::int n, sum(delta)::int s from public.fco_fc_ledger where user_id = $1 and reason = 'goat'`, [P])).rows[0];
ok(led.n === 11 && led.s === -10100, `sổ FC 'goat': ${led.n} dòng, ${led.s} FC`);

// 3) Thiếu FC: báo lỗi, không đổi ô / ví.
r = await call(Q, `public.fco_goat_spin()`);   // 100 → còn 150
r = await call(Q, `public.fco_goat_spin()`);   // 200 > 150
ok(/FCO_NOT_ENOUGH_FC/.test(r.e ?? '') && await fc(Q) === 150, `thiếu FC: báo lỗi, giữ ví ${r.e ?? ''}`);
r = await call(Q, `public.fco_goat_config()`);
ok(!r.e && r.r.state.hits.length === 1 && r.r.state.spins === 1, 'thiếu FC: ô đã trúng không đổi');

// 4) Quyền.
const priv = (await db.query(`select has_function_privilege('anon', 'public.fco_goat_spin()', 'execute') a, has_function_privilege('authenticated', 'public.fco_goat_spin()', 'execute') b,
  has_function_privilege('authenticated', 'public.fco_goat_config()', 'execute') c, has_function_privilege('authenticated', 'public.fco_goat_view(uuid)', 'execute') d,
  has_table_privilege('authenticated', 'public.fco_goat_players', 'update') e`)).rows[0];
ok(!priv.a && priv.b && priv.c && !priv.d && !priv.e, `quyền: chỉ người đăng nhập gọi spin / config, bảng và hàm nội bộ đóng ${JSON.stringify(priv)}`);
console.log(fails ? `${fails} lỗi` : 'TẤT CẢ ĐẠT'); process.exit(fails ? 1 : 0);
