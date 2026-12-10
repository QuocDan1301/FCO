// Sự kiện G.O.A.T — quay không loại ô (202612100004_fco_goat_no_elimination.sql): node fco-goat-no-elimination.pglite.mjs <thư mục dự án>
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
const MIG = '202612100004_fco_goat_no_elimination.sql';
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
  insert into auth.users(id, email) values ('${P}', 'goatnoeliminationtester@gmail.com');
  insert into public.fco_wallets(user_id) values ('${P}') on conflict (user_id) do nothing;
  update public.fco_wallets set fc = 99000000 where user_id = '${P}';
  insert into public.fco_game_saves(user_id, revision, data) values ('${P}', 1, '{"version":"1","cards":[],"balance":0,"inv":"1"}');
  update public.fco_goat_state set open = true where id = 1;
`);
const as = async uid => db.query(`select set_config('test.uid', $1, false)`, [uid]);
const call = async (uid, sql) => { await as(uid); try { return { r: (await db.query(`select ${sql} as r`)).rows[0].r }; } catch (e) { return { e: e.message } } };
const save = async () => (await db.query(`select data from public.fco_game_saves where user_id = $1`, [P])).rows[0].data;
const B = 1e9;
const WANT = [{ pack: 'goat-itm-ronaldo', count: 1 }, { bp: 50 * B }, { bp: 150 * B }, { pack: 'goat-prm-all-8', count: 1 }, { bp: 150 * B }, { pack: 'goat-itm-messi', count: 1 }, { bp: 50 * B }, { pack: 'goat-itm-all-7-8', count: 1 }, { pack: 'goat-db-all', count: 1 }, { bp: 1000 * B }];

const W = [10, 50, 15, 15, 20, 15, 50, 15, 5, 0.1], TOTAL = W.reduce((a, b) => a + b, 0), PRICES = [100, 200, 400, 600, 800, 1000, 1200, 1500, 2000, 2200];
let r = await call(P, `public.fco_goat_config()`);
ok(!r.e && JSON.stringify(r.r.rules.weights) === JSON.stringify(W) && JSON.stringify(r.r.rules.prizes) === JSON.stringify(WANT), 'config: tỉ lệ + quà giữ nguyên');

// Chu kỳ 10 lượt: giá bậc thang 100 … 2200, tổng 10.000 FC, xong chu kỳ thì round + 1, hits về rỗng.
const paid = [], cells = [];
for (let i = 0; i < 10; i++) { r = await call(P, `public.fco_goat_spin()`); if (r.e) { ok(false, r.e); break; } paid.push(r.r.paid); cells.push(r.r.cell); }
ok(JSON.stringify(paid) === JSON.stringify(PRICES), `giá từng lượt trong chu kỳ: ${paid}`);
ok(r.r.done === true && r.r.state.round === 2 && r.r.state.hits.length === 0, `hết 10 lượt → chu kỳ mới ${JSON.stringify(r.r.state)}`);
const led = (await db.query(`select sum(delta)::int s from public.fco_fc_ledger where user_id = $1 and reason = 'goat'`, [P])).rows[0];
ok(led.s === -10000, `10 lượt = 10.000 FC: ${led.s}`);
r = await call(P, `public.fco_goat_spin()`); ok(!r.e && r.r.paid === 100, `lượt đầu chu kỳ mới lại 100 FC: ${r.r?.paid}`); cells.push(r.r.cell);

// Ô đã trúng vẫn ra lại: tần suất mọi lượt ≈ W / 195,1 bất kể hits (đặt sẵn hits = 8 ô, chỉ ô 9 / 10 "chưa trúng").
const N = 3000, cnt = Array(10).fill(0);
for (let k = 0; k < N; k++) {
  await db.exec(`update public.fco_goat_players set hits = '{0,1,2,3,4,5,6,7}' where user_id = '${P}'`);
  r = await call(P, `public.fco_goat_spin()`); if (r.e) { ok(false, r.e); break; } cnt[r.r.cell]++;
}
for (let i = 0; i < 10; i++) {
  const p = W[i] / TOTAL, sd = Math.sqrt(p * (1 - p) / N), got = cnt[i] / N;
  ok(Math.abs(got - p) <= 4 * sd + 0.002, `ô ${i + 1}: ${(got * 100).toFixed(2)}% (mong ${(p * 100).toFixed(2)}%)`);
}
ok(cnt[1] > 0 && cnt[6] > 0, 'ô đã trúng (ô 2, ô 7) vẫn ra lại');
const d = await save();
const ronaldo = cells.filter(c => c === 0).length + cnt[0];
ok(ronaldo > 1 && Number(d.unopened?.['goat-itm-ronaldo'] ?? 0) === ronaldo, `trúng lại ô 1 thì gói cộng dồn: ${d.unopened?.['goat-itm-ronaldo']} / ${ronaldo}`);
console.log(fails ? `${fails} lỗi` : 'TẤT CẢ ĐẠT'); process.exit(fails ? 1 : 0);
