// Admin tặng pack Sổ sưu tầm (202612310006_fco_admin_gift_album.sql). Chạy: node supabase/tests/fco-admin-gift-album.pglite.mjs <thư mục dự án>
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
const MIG = '202612310006';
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
await db.query(`insert into auth.users(id, email) values ($1, 'giftalbumu@gmail.com'), ($2, 'giftalbumv@gmail.com')`, [U, V]);
for (const x of [U, V]) await db.query(`insert into public.fco_verified_accounts(user_id) values ($1) on conflict do nothing`, [x]);
const mig = files.find(f => f.startsWith(MIG));
await run(mig); await run(mig);
ok(!errs.some(e => e.startsWith(MIG)), 'chạy hai lần được ' + errs.filter(e => e.startsWith(MIG)).join(' | '));
ok(await one(`select count(*)::int from pg_proc where proname in ('fco_admin_send_gift', 'fco_admin_gift_bulk')`) === 2, 'mỗi hàm còn đúng một bản');
const packs = async u => await one(`select coalesce((select packs from public.fco_album_players where user_id = $1), 0)`, [u]);
await as(A);
const before = await packs(U);
await db.query(`select public.fco_admin_send_gift($1, p_album => 5, p_note => 'Đền bù')`, [U]);
ok(await packs(U) === before + 5, `một tài khoản: +5 pack (${await packs(U)})`);
const list = await one(`select public.fco_admin_gift_list($1)`, [U]);
ok(JSON.stringify(list[0].rewards) === '[{"album": 5}]'.replace(' ', '') && list[0].note === 'Đền bù', 'có trong danh sách quà của tài khoản');
const batch = '00000000-0000-0000-0000-0000000000b1';
const bulk = () => one(`select public.fco_admin_gift_bulk($1, array[$2, $3]::uuid[], p_album => 2)`, [batch, U, V]);
let r = await bulk(); ok(r.sent === 2 && await packs(U) === before + 7 && await packs(V) === 2, 'nhiều tài khoản: mỗi người +2');
r = await bulk(); ok(r.sent === 0 && await packs(U) === before + 7 && await packs(V) === 2, 'gửi lại cùng đợt không cộng hai lần');
for (const n of [0, 1001, -3]) await bad(`select public.fco_admin_send_gift($1, p_album => ${n})`, [U], /FCO_GIFT_BAD_REWARDS/, `từ chối ${n} pack`);
await bad(`select public.fco_admin_send_gift($1, p_album => 1, p_fc => 5)`, [U], /FCO_GIFT_BAD_REWARDS/, 'chỉ một loại quà mỗi lần');
// Loại quà cũ vẫn chạy.
ok((await one(`select public.fco_admin_send_gift($1, 100, null, null, 'x')`, [U])).fc >= 100, 'tặng FC như cũ');
await db.query(`select public.fco_admin_send_gift($1, p_bp => 1000)`, [V]); await db.query(`select public.fco_admin_send_gift($1, p_pack => 'the-moment', p_count => 1)`, [V]);
ok(await packs(V) === 2 && await one(`select count(*)::int from public.fco_admin_gifts where user_id = $1`, [V]) === 3, 'tặng BP, gói như cũ, không đụng pack');
ok(await one(`select public.fco_inv_reward_text('[{"album":5},{"bp":1000}]')`) === '1.000 BP, 5 pack Sổ sưu tầm', 'câu thông báo');
// Người chơi nhận hàng chờ (kho máy chủ): có thông báo, pack không cộng lần hai.
await db.query(`insert into public.fco_game_saves(user_id, revision, data) values ($1, 1, '{"inv":1,"balance":0,"cards":[],"unopened":{},"history":[]}') on conflict (user_id) do update set data = excluded.data`, [U]).catch(e => console.log('bản lưu mẫu:', e.message));
await db.exec(`update public.fco_inventory set enforced = true where id = 1`);
await as(U);
try {
  const c = await one(`select public.fco_inv_claim_gifts()`);
  ok(c.texts.includes('5 pack Sổ sưu tầm') && c.texts.includes('2 pack Sổ sưu tầm'), 'người chơi thấy thông báo ' + JSON.stringify(c.texts));
  ok(c.save.data.history.some(h => h.title === 'Quà từ Admin' && h.detail === 'Nhận 5 pack Sổ sưu tầm · Đền bù'), 'lịch sử có lời nhắn');
} catch (e) { ok(false, 'nhận quà chờ: ' + e.message); }
ok(await packs(U) === before + 7, 'nhận quà chờ không cộng pack lần hai');
await bad(`select public.fco_admin_send_gift($1, p_album => 5)`, [U], /FCO_ADMIN_ONLY/, 'người chơi không tự tặng được');
ok(!(await one(`select has_function_privilege('anon', 'public.fco_admin_send_gift(uuid, bigint, text, integer, text, bigint, integer)', 'execute')`)), 'khách không gọi được');
console.log(fails ? `HỎNG ${fails}` : 'fco-admin-gift-album OK'); process.exit(fails ? 1 : 0);
