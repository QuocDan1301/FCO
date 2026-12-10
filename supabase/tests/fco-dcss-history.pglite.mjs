// Đường chuyền siêu sao · Lịch sử nhận quà (202612040020_fco_dcss_history.sql). Chạy: node supabase/tests/fco-dcss-history.pglite.mjs <thư mục dự án>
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
const errs = [];
const strip = text => text.replace(/do \$\$\nbegin\n  if \(select count\(\*\) from public\.fco_cat_packs[\s\S]*?end \$\$;\n/, '');
for (const f of readdirSync(dir).filter(f => f.endsWith('.sql')).sort()) {
  let text = readFileSync(`${dir}/${f}`, 'utf8').replace(/\r\n/g, '\n');
  if (f.startsWith('202611220004')) text = text.replace(/if n > 0 then raise exception/, 'if false then raise exception');
  if (f.startsWith('20261122000') || f.startsWith('202612040002') || f.startsWith('202612040004') || f.startsWith('202612040006') || f.startsWith('202612040009')) text = strip(text);
  if (f.startsWith('202612040011')) text = text.replace('if n < 59 then', 'if false then');
  if (f.startsWith('202612040014')) text = text.replace('if not exists (select 1 from public.fco_cat_players where id = 4684) then', 'if false then');
  if (f.startsWith('202612040016') || f.startsWith('202612040019')) text = text.replaceAll('if have < need then', 'if false then'); // máy thử không có gói dcssm-* / dcsst-* / thẻ EL
  if (f.startsWith('202612040021')) text = text.replace("if not exists (select 1 from public.fco_cat_packs where id = 'dcsst-tkl-c5-13') then", 'if false then'); // máy thử không có gói dcsst-tkl-c5-13
  if (f.startsWith('202612040022')) text = text.replace("'dcsst-tkl-c5-13')) < 3 then", "'dcsst-tkl-c5-13')) < 0 then"); // máy thử không có gói dcsst-ty26-all-12 / c4-11
  try { await db.exec(text); } catch (e) { errs.push(f + ': ' + e.message.slice(0, 200)); try { await db.exec('rollback'); } catch {} }
}
let fails = 0; const ok = (c, m) => { console.log(c ? 'PASS' : 'FAIL', m); if (!c) fails++; };
ok(!errs.some(e => e.startsWith('20261204')), `Migration DCSS chạy được ${errs.filter(e => e.startsWith('20261204')).join(' ')}`);
const as = uid => db.query(`select set_config('test.uid', $1, false)`, [uid]);
const call = async (uid, sql, params = []) => { await as(uid); try { return { r: (await db.query(`select ${sql} as r`, params)).rows[0].r }; } catch (e) { return { e: e.message } } };
const id = n => `00000000-0000-0000-0000-0000000002${String(n).padStart(2, '0')}`;
const mk = async (n) => {
  await db.query(`insert into auth.users(id, email) values ($1, $2)`, [id(n), `dcsshist${n}@gmail.com`]);
  await db.query(`insert into public.fco_verified_accounts(user_id) values ($1) on conflict do nothing`, [id(n)]); // từ 202612100020_fco_account_verify.sql
  await as(id(n)); await db.query(`select public.fco_wallet_lock(auth.uid())`);
  await db.query(`update public.fco_wallets set fc = 100000000 where user_id = $1`, [id(n)]);
  await db.query(`insert into public.fco_dcss_players (user_id, first_done) values ($1, true) on conflict do nothing`, [id(n)]);
  await db.query(`insert into public.fco_game_saves(user_id, revision, data) values ($1, 1, '{"version":"1","inv":"1","balance":0,"cards":[],"history":[]}')`, [id(n)]);
};
const setRow = (n, sets) => db.query(`update public.fco_dcss_players set ${sets} where user_id = $1`, [id(n)]);
const hist = async (n, kind) => (await call(id(n), `public.fco_dcss_history($1)`, [kind])).r;
await db.query(`update public.fco_dcss_state set open = true where id = 1`);
for (const n of [1, 2]) await mk(n);

// 1. Lượt chơi: mỗi cú sút một dòng Quà nhận được, mới nhất trước, đủ xu / điểm / quà.
let r = (await call(id(1), `public.fco_dcss_play_cards(10, null, false, false, null)`)).r;
let h = await hist(1, 'shot');
ok(h.length === 10 && JSON.stringify(h.map(x => x.shot)) === JSON.stringify(r.plays) && h.every(x => x.at > 1.7e12), 'Chơi 10 lượt: 10 cú trong Quà nhận được, đúng xu / điểm / quà, có giờ');
r = (await call(id(1), `public.fco_dcss_play(1)`)).r;
h = await hist(1, 'shot');
ok(h.length === 11 && JSON.stringify(h[0].shot) === JSON.stringify(r.plays[0]), 'fco_dcss_play (qua play_ex) cũng ghi, cú mới nhất đứng đầu');
// 2. Thẻ Cơ Hội: lúc bấm chưa ghi, chọn bộ quà mới ghi đúng bộ đã chọn.
await setRow(1, `card_chance = 1, missions = '[{"tier":"pro","need":15,"done":10,"packs":["dcssq-cuut-all-10"]}]'::jsonb`);
r = (await call(id(1), `public.fco_dcss_play_cards(10, null, false, true, null)`)).r;
ok(r.pending && (await hist(1, 'shot')).length === 11, 'Thẻ Cơ Hội lúc bấm: chưa ghi');
r = (await call(id(1), `public.fco_dcss_choose(1)`)).r;
h = await hist(1, 'shot');
ok(h.length === 21 && JSON.stringify(h.slice(0, 10).map(x => x.shot)) === JSON.stringify(r.plays), 'Chọn bộ quà: ghi 10 cú của bộ đã chọn');
let t = await hist(1, 'tactic');
ok(t.length === 1 && t[0].title === 'Nhiệm vụ chiến thuật' && t[0].data[0].mission.packs[0] === 'dcssq-cuut-all-10', 'Nhiệm vụ chiến thuật xong (lúc bấm Thẻ Cơ Hội): ghi vào Góc chiến thuật');
// 3. Vòng quay.
await setRow(1, `special = 0`);
const tk = async () => (await call(id(1), `public.fco_dcss_config()`)).r.state.wheel?.tickets ?? 0;
await db.query(`update public.fco_dcss_players set wheel_tickets = 5 where user_id = $1`, [id(1)]).catch(() => null);
r = await call(id(1), `public.fco_dcss_wheel_spin(1)`);
if (r.e) { console.log('INFO vòng quay chưa có lượt:', r.e.slice(0, 80)); }
const w = await hist(1, 'wheel');
ok(r.e ? w.length === 0 : (w.length === 1 && w[0].data.length === 1 && w[0].title === 'Vòng Quay Đặc Biệt 1 lần'), 'Vòng Quay Đặc Biệt: mỗi lần quay một dòng');
// 4. Bảng chiến thuật: chọn 1 thẻ / chọn nhanh.
await setRow(1, `points = 430, boards_used = 0, board = null`);
await call(id(1), `public.fco_dcss_tactic_draw()`);
r = (await call(id(1), `public.fco_dcss_tactic_pick(0)`)).r;
t = await hist(1, 'tactic');
ok(t.length === 2 && JSON.stringify(t[0].data[0].card) === JSON.stringify(r.card) && Array.isArray(t[0].data[0].prizes), 'Chọn thẻ chiến thuật: ghi thẻ + quà');
r = (await call(id(1), `public.fco_dcss_tactic_quick(3, '{}')`)).r;
t = await hist(1, 'tactic');
ok(t.length === 3 && t[0].data.filter(x => x.card).length === r.picks.length && (r.prizes.length === 0 || t[0].data.at(-1).prizes.length === r.prizes.length), `Chọn nhanh: ${r.picks.length} thẻ + quà Thẻ quà tặng`);
// 5. Quà tích luỹ: mốc tự nhận (trigger) + mốc chọn 1 trong 3.
let m = await hist(1, 'ms');
ok(m.length >= 1 && m.some(x => x.title.includes('(tự nhận)')), `Mốc ≤ 75 tự nhận được ghi (${m.map(x => x.title).join(' | ')})`);
const before = m.length;
r = (await call(id(1), `public.fco_dcss_ms_pick(100, 1)`)).r;
m = await hist(1, 'ms');
ok(r && m.length === before + 1 && m[0].title.includes('Quà mốc 100 điểm') && JSON.stringify(m[0].data) === JSON.stringify(r.rewards), 'Mốc chọn 1 trong 3: ghi đúng quà đã chọn');
// 6. Người khác không thấy, loại sai bị từ chối, chưa đăng nhập bị từ chối.
ok((await hist(2, 'shot')).length === 0 && (await hist(2, 'ms')).length === 0, 'Lịch sử riêng từng tài khoản');
ok((await call(id(1), `public.fco_dcss_history('abc')`)).e?.includes('không hợp lệ'), 'Loại lịch sử sai: báo lỗi');
ok(!!(await call('', `public.fco_dcss_history('shot')`)).e, 'Chưa đăng nhập: không đọc được');
// 7. Giữ 100 dòng gần nhất mỗi loại.
await as(id(2));
await db.exec(`delete from public.fco_dcss_log where user_id = '${id(2)}'`);
for (let i = 0; i < 105; i++) await db.query(`select public.fco_dcss_log_add($1, 'ms', $2, '[{"bp":1}]'::jsonb)`, [id(2), `x${i}`]);
m = await hist(2, 'ms');
ok(m.length === 100 && m[0].title === 'x104' && m.at(-1).title === 'x5', 'Giữ 100 dòng gần nhất');
// 8. Reset tài khoản DCSS xoá lịch sử.
await db.query(`delete from public.fco_dcss_players where user_id = $1`, [id(1)]);
ok(Number((await db.query(`select count(*) n from public.fco_dcss_log where user_id = $1`, [id(1)])).rows[0].n) === 0, 'Reset DCSS: xoá lịch sử');
// 9. Quyền + chạy lại.
const priv = (await db.query(`select has_function_privilege('authenticated', 'public.fco_dcss_history(text)', 'execute') a, has_function_privilege('anon', 'public.fco_dcss_history(text)', 'execute') b,
  has_function_privilege('authenticated', 'public.fco_dcss_play_cards_core(integer, integer, boolean, boolean, text[])', 'execute') c,
  has_function_privilege('authenticated', 'public.fco_dcss_log_add(uuid, text, text, jsonb)', 'execute') d,
  has_function_privilege('authenticated', 'public.fco_dcss_play_cards(integer, integer, boolean, boolean, text[])', 'execute') e,
  has_function_privilege('authenticated', 'public.fco_dcss_wheel_spin(integer)', 'execute') f, has_table_privilege('authenticated', 'public.fco_dcss_log', 'select') g`)).rows[0];
ok(priv.a && !priv.b && !priv.c && !priv.d && priv.e && priv.f && !priv.g, 'Quyền: người chơi gọi hàm bọc + đọc lịch sử; bản _core, hàm ghi, bảng log khoá');
let rerun = ''; try { await db.exec(readFileSync(`${dir}/202612040020_fco_dcss_history.sql`, 'utf8')); } catch (e) { rerun = e.message; try { await db.exec('rollback'); } catch {} }
const core = (await db.query(`select count(*) n from pg_proc where proname like 'fco_dcss_%_core'`)).rows[0].n;
ok(!rerun && Number(core) === 5, `Chạy lại 202612040020 được, vẫn 5 hàm _core ${rerun}`);
r = (await call(id(2), `public.fco_dcss_play_cards(1, null, false, false, null)`)).r;
ok(r?.plays?.length === 1 && (await hist(2, 'shot')).length === 1, 'Sau khi chạy lại: chơi vẫn ghi lịch sử 1 lần (không bọc chồng)');
console.log(fails ? `${fails} FAIL` : 'ALL PASS');
process.exit(fails ? 1 : 0);