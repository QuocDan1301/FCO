// Admin thu hồi BP (202701010001_fco_admin_recall_bp.sql). Chạy: node supabase/tests/fco-admin-recall-bp.pglite.mjs <thư mục dự án>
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
const MIG = '202701010001';
const files = readdirSync(dir).filter(f => f.endsWith('.sql')).sort();
const run = async f => {
  let text = readFileSync(`${dir}/${f}`, 'utf8');
  if (f.startsWith('202611220004')) text = text.replace(/if n > 0 then raise exception/, 'if false then raise exception');
  if (f.startsWith('20261122000')) text = text.replace(/do \$\$\nbegin\n  if \(select count\(\*\) from public\.fco_cat_packs[\s\S]*?end \$\$;\n/, '');
  try { await db.exec(text); } catch (e) { errs.push(f + ': ' + e.message.slice(0, 200)); try { await db.exec('rollback'); } catch {} }
};
// Admin là tài khoản tên đăng nhập cũ: tạo trước khi có luật chỉ nhận Gmail.
const A = '00000000-0000-0000-0000-0000000000a1';
await db.query(`insert into auth.users(id, email) values ($1, 'quocdan06@players.fco.invalid')`, [A]);
for (const f of files.filter(f => f < MIG)) await run(f);
let fails = 0; const ok = (c, m) => { console.log(c ? 'PASS' : 'FAIL', m); if (!c) fails++; };
const as = uid => db.query(`select set_config('test.uid', $1, false)`, [uid]);
const one = async (sql, p) => Object.values((await db.query(sql, p)).rows[0])[0];
const bad = async (sql, p, re, m) => { try { await db.query(sql, p); ok(false, m); } catch (e) { ok(re.test(e.message), `${m} (${e.message})`); } };
const U = '00000000-0000-0000-0000-0000000000e1', V = '00000000-0000-0000-0000-0000000000e2';
await db.query(`insert into auth.users(id, email) values ($1, 'recallbpu@gmail.com'), ($2, 'recallbpv@gmail.com')`, [U, V]);
for (const x of [U, V]) await db.query(`insert into public.fco_verified_accounts(user_id) values ($1) on conflict do nothing`, [x]);
const mig = files.find(f => f.startsWith(MIG));
await run(mig); await run(mig);
ok(!errs.some(e => e.startsWith(MIG)), 'chạy hai lần được ' + errs.filter(e => e.startsWith(MIG)).join(' | '));
const W = '00000000-0000-0000-0000-0000000000e3';
await db.query(`insert into auth.users(id, email) values ($1, 'recallbpw@gmail.com')`, [W]); await db.query(`insert into public.fco_verified_accounts(user_id) values ($1) on conflict do nothing`, [W]);
const save = (u, bp) => db.query(`insert into public.fco_game_saves(user_id, revision, data) values ($1, 1, jsonb_build_object('version', 1, 'inv', 1, 'balance', $2::bigint, 'cards', '[]'::jsonb, 'unopened', '{}'::jsonb, 'history', '[]'::jsonb)) on conflict (user_id) do update set data = excluded.data`, [u, bp]);
const bp = async u => Number(await one(`select (data->>'balance') from public.fco_game_saves where user_id = $1`, [u]));
const data = u => one(`select data from public.fco_game_saves where user_id = $1`, [u]);
await db.exec(`update public.fco_inventory set enforced = true where id = 1`);
await save(U, 100e9); await save(V, 300); await save(A, 5000);
await as(A);
const B = n => `00000000-0000-0000-0000-0000000001${String(n).padStart(2, '0')}`;
const recall = (batch, amount, users, clamp = false, note = '') => one(`select public.fco_admin_recall_bp($1, $2, $3::uuid[], p_clamp => $4, p_note => $5)`, [batch, amount, users, clamp, note]);
let r = await recall(B(1), 40e9, [U], false, 'Cộng nhầm');
ok(r.done === 1 && r.doneBp === 40e9 && r.balance === 60e9 && await bp(U) === 60e9, 'một tài khoản: trừ đúng ' + JSON.stringify(r));
let h = (await data(U)).history[0]; ok(h.title === 'Admin thu hồi BP' && /^−40.*B BP · Cộng nhầm$/.test(h.detail) && h.type === 'gift', 'người chơi thấy lý do: ' + h.detail);
r = await recall(B(1), 40e9, [U]); ok(r.done === 1 && r.balance === null && await bp(U) === 60e9, 'bấm lại cùng đợt không trừ hai lần');
r = await recall(B(2), 1000, [V]); ok(r.done === 0 && r.skipped === 1 && await bp(V) === 300 && (await data(V)).history.length === 0, 'không đủ thì bỏ qua, không đụng gì');
r = await recall(B(3), 1000, [U, V, W], true); ok(r.done === 2 && r.doneBp === 1300 && r.skipped === 1 && await bp(V) === 0 && await bp(U) === 60e9 - 1000, 'nhiều tài khoản + trừ hết: về 0, không âm, bỏ qua người chưa vào game');
r = await recall(B(4), 5, [V], true); ok(r.done === 0 && r.skipped === 1 && await bp(V) === 0, 'BP đang 0 thì không trừ');
// Tất cả khớp bộ lọc: bỏ qua admin.
await save(V, 700); const adminBp = await bp(A);
r = await one(`select public.fco_admin_recall_bp($1, 100, p_all => true)`, [B(5)]); ok(r.done === 2 && r.remaining === 0 && await bp(A) === adminBp && await bp(V) === 600, 'tất cả: bỏ qua admin');
r = await one(`select public.fco_admin_recall_bp($1, 100, p_all => true, p_search => 'recallbpv')`, [B(6)]); ok(r.done === 1 && await bp(V) === 500 && await bp(U) === 60e9 - 1100, 'theo ô tìm kiếm');
// Hơn 50 tài khoản: gọi nhiều lượt.
const many = Array.from({ length: 120 }, (_, i) => `00000000-0000-0000-0000-000000001${String(i).padStart(3, '0')}`);
for (const [i, u] of many.entries()) { await db.query(`insert into auth.users(id, email) values ($1, $2)`, [u, `recallmany${i}@gmail.com`]); await save(u, i % 2 ? 1000 : 10); }
let rounds = 0; do { r = await recall(B(7), 100, many); rounds++; } while (r.remaining && rounds < 10);
ok(rounds === 3 && r.done === 60 && r.skipped === 60 && r.doneBp === 6000, `120 tài khoản: ${rounds} lượt, ${JSON.stringify(r)}`);
// Lịch sử cho admin.
const list = await one(`select public.fco_admin_bp_recalls($1)`, [U]); ok(list.totalBp === 40e9 + 1100 && list.items.length === 3 + 0 && list.items.at(-1).note === 'Cộng nhầm' && list.items.at(-1).left === 60e9, 'lịch sử thu hồi: ' + JSON.stringify(list.items.map(x => x.bp)));
// Số sai.
for (const n of [0, -5, 9000000000000001n]) await bad(`select public.fco_admin_recall_bp($1, ${n}, array[$2]::uuid[])`, [B(8), U], /FCO_BAD_BP/, `từ chối ${n} BP`);
await bad(`select public.fco_admin_recall_bp($1, 5, '{}'::uuid[])`, [B(8)], /FCO_NO_ACCOUNTS/, 'chưa chọn ai');
// Người chơi đang online gửi lại số BP cũ: số máy chủ giữ nguyên, không bị ghi nghi vấn; số cao hơn trước khi thu hồi thì vẫn ghi.
await save(W, 900e9); await as(A); await recall(B(9), 900e9, [W]); await as(W);
const commit = async n => one(`select public.fco_commit_save($1::jsonb, 1, true)`, [JSON.stringify({ ...(await data(W)), balance: n, theme: 'x' + n })]);
const flags = () => one(`select coalesce((select hits from public.fco_cheat_flags where user_id = $1 and kind = 'save_tamper'), 0)`, [W]);
let c = await commit(900e9); ok(c.data.balance === 0 && await bp(W) === 0, 'máy người chơi gửi số cũ lên: BP vẫn 0'); ok(await flags() === 0, 'không bị ghi oan "Sửa bản lưu"');
await commit(950e9); ok(await flags() === 1, 'gửi số cao hơn số từng có thì vẫn ghi nghi vấn');
await bad(`select public.fco_admin_recall_bp($1, 5, array[$2]::uuid[])`, [B(10), U], /FCO_ADMIN_ONLY/, 'người chơi không gọi được');
await bad(`select public.fco_admin_bp_recalls($1)`, [U], /FCO_ADMIN_ONLY/, 'người chơi không xem được lịch sử');
ok(!(await one(`select has_function_privilege('anon', 'public.fco_admin_recall_bp(uuid, bigint, uuid[], boolean, text, text, boolean, text)', 'execute') or has_function_privilege('authenticated', 'public.fco_flag(uuid, text, jsonb)', 'execute') or has_table_privilege('authenticated', 'public.fco_bp_recalls', 'select')`)), 'khách không gọi được, hàm trong và bảng không mở');
// Thu hồi FC (đã có từ 202611130003) vẫn chạy.
await as(A); await db.query(`select public.fco_admin_send_gift($1, 500)`, [U]); const fc = Number(await one(`select fc from public.fco_wallets where user_id = $1`, [U]));
r = await one(`select public.fco_admin_deduct($1, 200, array[$2]::uuid[])`, [B(11), U]); ok(r.done === 1 && r.balance === fc - 200, 'thu hồi FC như cũ');
console.log(fails ? `HỎNG ${fails}` : 'fco-admin-recall-bp OK'); process.exit(fails ? 1 : 0);
