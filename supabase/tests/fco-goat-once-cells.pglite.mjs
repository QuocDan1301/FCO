// Sự kiện G.O.A.T — ô C.Ronaldo / L.Messi chỉ trúng 1 lần (202612100006_fco_goat_once_cells.sql): node fco-goat-once-cells.pglite.mjs <thư mục dự án>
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
const MIG = '202612100006_fco_goat_once_cells.sql';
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
  insert into auth.users(id, email) values ('${P}', 'goatoncecellsspintester@gmail.com');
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

const W = [10, 50, 15, 15, 20, 15, 50, 15, 5, 0.1];
// Người chơi thứ hai để thấy ô 1 lần tính riêng từng tài khoản.
const Q = 'eeeeeeee-0000-0000-0000-000000000002';
await db.exec(`
  insert into auth.users(id, email) values ('${Q}', 'goatoncecellssecondtester@gmail.com');
  insert into public.fco_wallets(user_id) values ('${Q}') on conflict (user_id) do nothing;
  update public.fco_wallets set fc = 99000000 where user_id = '${Q}';
  insert into public.fco_game_saves(user_id, revision, data) values ('${Q}', 1, '{"version":"1","cards":[],"balance":0,"inv":"1"}');
`);
let r = await call(P, `public.fco_goat_config()`);
ok(!r.e && JSON.stringify(r.r.rules.once) === '[0,5]' && JSON.stringify(r.r.state.claimed) === '[]' && JSON.stringify(r.r.rules.prices) === JSON.stringify(Array(10).fill(200))
  && JSON.stringify(r.r.rules.weights) === JSON.stringify(W) && JSON.stringify(r.r.rules.prizes) === JSON.stringify(WANT), 'config: once [0,5], claimed rỗng, giá / tỉ lệ / quà giữ nguyên');

const N = 1500, cnt = Array(10).fill(0); let firstR = -1, firstM = -1, bad = '';
for (let k = 0; k < N; k++) {
  r = await call(P, `public.fco_goat_spin()`); if (r.e) { bad = r.e; break; }
  cnt[r.r.cell]++;
  if (r.r.cell === 0 && firstR < 0) firstR = k; if (r.r.cell === 5 && firstM < 0) firstM = k;
  if (r.r.paid !== 200) { bad = `lượt ${k + 1} trả ${r.r.paid}`; break; }
}
ok(!bad, `1.500 lượt chạy được, đều 200 FC ${bad}`);
ok(cnt[0] === 1 && cnt[5] === 1, `ô 1 (C.Ronaldo) ra ${cnt[0]} lần, ô 6 (L.Messi) ra ${cnt[5]} lần — đúng 1 lần mỗi ô (lần đầu ở lượt ${firstR + 1} / ${firstM + 1})`);
const d = await save();
ok(Number(d.unopened?.['goat-itm-ronaldo']) === 1 && Number(d.unopened?.['goat-itm-messi']) === 1, `kho: đúng 1 gói C.Ronaldo + 1 gói L.Messi ${d.unopened?.['goat-itm-ronaldo']} / ${d.unopened?.['goat-itm-messi']}`);
const st = (await db.query(`select claimed from public.fco_goat_players where user_id = $1`, [P])).rows[0];
ok(JSON.stringify([...st.claimed].sort()) === '[0,5]', `claimed giữ qua nhiều chu kỳ: ${JSON.stringify(st.claimed)}`);
// Sau khi nhận đủ: tỉ lệ các ô còn lại ≈ W / 170,1.
const rest = W.reduce((a, b, i) => a + (i === 0 || i === 5 ? 0 : b), 0);
ok(Math.abs(cnt[1] / N - 50 / rest) < 0.06 && Math.abs(cnt[6] / N - 50 / rest) < 0.06, `ô 2 / ô 7 ≈ ${(50 / rest * 100).toFixed(1)}%: ${(cnt[1] / N * 100).toFixed(1)}% / ${(cnt[6] / N * 100).toFixed(1)}%`);
// Tài khoản khác vẫn trúng được ô 1 / ô 6.
const qc = Array(10).fill(0);
for (let k = 0; k < 300; k++) { r = await call(Q, `public.fco_goat_spin()`); if (r.e) break; qc[r.r.cell]++; }
ok(qc[0] <= 1 && qc[5] <= 1 && (qc[0] + qc[5]) >= 1, `tài khoản khác: ô 1 ${qc[0]} lần, ô 6 ${qc[5]} lần (riêng từng người, tối đa 1)`);
console.log(fails ? `${fails} lỗi` : 'TẤT CẢ ĐẠT'); process.exit(fails ? 1 : 0);
