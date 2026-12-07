// Xem trực tiếp Penalty đối kháng (202611290002_fco_pvp_spectate.sql) trên PGlite, áp mọi migration của dự án theo thứ tự.
// Chạy: node fco-pvp-watch.pglite.mjs <thư mục dự án>  (từ thư mục có @electric-sql/pglite, ví dụ D:\FCOvv-tmp\pg)
import { PGlite } from '@electric-sql/pglite';
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto';
import { readFileSync, readdirSync } from 'node:fs';
import assert from 'node:assert/strict';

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
// Cơ chế lựa chọn cũ ({x, y}); Penalty kiểu FC Online (202612070001_fco_penalty_fco.sql) có test riêng fco-penalty-fco.pglite.mjs.
for (const f of readdirSync(dir).filter(f => f.endsWith('.sql') && f < '202612070001').sort()) {
  let text = readFileSync(`${dir}/${f}`, 'utf8');
  if (f.startsWith('202611220004')) text = text.replace(/if n > 0 then raise exception/, 'if false then raise exception');
  if (f.startsWith('20261122000')) text = text.replace(/do \$\$\nbegin\n  if \(select count\(\*\) from public\.fco_cat_packs[\s\S]*?end \$\$;\n/, '');
  try { await db.exec(text); } catch (e) { errs.push(f + ': ' + e.message.slice(0, 120)); try { await db.exec('rollback'); } catch {} }
}
assert.ok(!errs.some(x => x.startsWith('202611290002') || x.startsWith('20261124000')), 'migration mới lỗi: ' + errs.join(' | '));
console.log('migrations áp xong, migration khác lỗi (bỏ qua):', errs.length);
const one = async (sql, params) => Object.values((await db.query(sql, params)).rows[0])[0];
const users = {};
for (const [k, n] of [['A', 1], ['B', 2], ['C', 3], ['D', 4]]) {
  users[k] = `00000000-0000-0000-0000-0000000000e${n}`;
  await db.query(`insert into auth.users(id, email) values ($1, $2)`, [users[k], `pvptester${n}@gmail.com`]);
}
const as = async k => db.query(`select set_config('test.uid', $1, false)`, [users[k]]);
const rpc = async (k, sql, params = []) => { await as(k); return one(sql, params); };
const pick = (k, id, round, sx = .8, sy = .7, dx = -.8, dy = .2) => rpc(k, `select public.fco_pvp_pick($1, $2, $3::jsonb, $4::jsonb)`,
  [id, round, JSON.stringify({ x: sx, y: sy, kind: 'normal' }), JSON.stringify({ x: dx, y: dy })]);
const pts = async k => Number((await db.query('select points from public.fco_pvp_ranks where user_id = $1', [users[k]])).rows[0]?.points ?? 1000);


const E = '00000000-0000-0000-0000-0000000000e9';
await db.query(`insert into auth.users(id, email) values ($1, 'pvpadminx@gmail.com')`, [E]);
await db.query('insert into public.fco_admins(user_id) values ($1)', [E]);
users.E = E;
let fails = 0;
const ok = (cond, msg) => { console.log(cond ? 'PASS' : 'FAIL', msg); if (!cond) fails++; };
const rejects = async (p, re, msg) => { try { await p; ok(false, msg + ' (không lỗi)'); } catch (e) { ok(re.test(e.message), msg + ' · ' + e.message.slice(0, 60)); } };

// Thử nghiệm: người thường chưa xem được, admin xem được.
await rejects(rpc('C', 'select public.fco_pvp_live()'), /FCO_PVP_CLOSED/, 'thử nghiệm: người chơi thường chưa xem được');
ok(Array.isArray(await rpc('E', 'select public.fco_pvp_live()')), 'thử nghiệm: admin xem danh sách được');
await rpc('E', 'select public.fco_admin_pvp_open(true)');

// A gặp B (ghép ngẫu nhiên), C xem.
const a = await rpc('A', 'select public.fco_pvp_find()'); const b = await rpc('B', 'select public.fco_pvp_find()');
ok(a.id === b.id && b.status === 'playing', 'A và B vào cùng trận');
let live = await rpc('C', 'select public.fco_pvp_live()');
ok(live.length === 1 && live[0].id === a.id && live[0].p1.name && live[0].p2.name && live[0].round === 1, 'C thấy trận đang đá kèm tên hai bên');
ok((await rpc('A', 'select public.fco_pvp_live()')).every(x => x.id !== a.id), 'người trong trận không thấy trận của chính mình trong danh sách');
await db.exec('set role anon');
await rejects(db.query('select public.fco_pvp_live()'), /permission|denied/i, 'khách (anon) không gọi được');
await db.exec('reset role');

const seenBefore = await one('select p1_seen::text from public.fco_pvp_matches where id = $1', [a.id]);
let w = await rpc('C', 'select public.fco_pvp_watch($1)', [a.id]);
ok(w.status === 'playing' && w.round === 1 && [1, 2].includes(w.shooter) && w.rounds.length === 0 && w.picked[0] === false && w.picked[1] === false, 'xem: quả 1, chưa ai chốt');
ok(await one('select p1_seen::text from public.fco_pvp_matches where id = $1', [a.id]) === seenBefore, 'xem không ghi gì vào trận');

// Người sút quả 1 chốt trước: người xem chỉ biết "đã chốt", không thấy điểm sút.
const shooterKey = w.shooter === 1 ? 'A' : 'B', keeperKey = w.shooter === 1 ? 'B' : 'A';
await rpc(shooterKey, `select public.fco_pvp_pick($1, 1, $2::jsonb, null)`, [a.id, JSON.stringify({ x: .913, y: .777, kind: 'curl' })]);
w = await rpc('C', 'select public.fco_pvp_watch($1)', [a.id]);
ok(w.picked[w.shooter - 1] === true && w.picked[2 - w.shooter] === false && w.rounds.length === 0, 'xem: người sút đã chốt, thủ môn chưa');
ok(!JSON.stringify(w).includes('0.913') && !JSON.stringify(w).includes('0.777'), 'xem: KHÔNG lộ điểm sút đang giấu');

// Thủ môn chốt → quả 1 có kết quả, người xem thấy đủ điểm sút / bay người / kết quả.
await rpc(keeperKey, `select public.fco_pvp_pick($1, 1, null, $2::jsonb)`, [a.id, JSON.stringify({ x: -.5, y: .3 })]);
w = await rpc('C', 'select public.fco_pvp_watch($1)', [a.id]);
const r1 = w.rounds[0];
ok(w.rounds.length === 1 && r1.r === 1 && r1.shooter === (shooterKey === 'A' ? 1 : 2), 'xem: quả 1 đã có kết quả, đúng người sút (A là người 1)');
ok(Math.abs(r1.shot.x - .913) < 1e-9 && r1.shot.kind === 'curl' && Math.abs(r1.dive.x + .5) < 1e-9 && ['goal', 'save', 'miss'].includes(r1.o), 'xem: quả đã xong có điểm sút, hướng bay người, kết quả');
ok(w.round === 2 && w.score[0] + w.score[1] === (r1.o === 'goal' ? 1 : 0), 'xem: sang quả 2, tỉ số khớp');

// Trận kết thúc (A rời) → người xem thấy người thắng; danh sách không còn trận này.
await rpc('A', 'select public.fco_pvp_leave($1)', [a.id]);
w = await rpc('C', 'select public.fco_pvp_watch($1)', [a.id]);
ok(w.status === 'done' && w.winner === 2, 'xem: A (người 1) rời → người 2 thắng');
ok(w.reason === 'leave', 'xem: lý do kết thúc');
ok((await rpc('C', 'select public.fco_pvp_live()')).length === 0, 'trận xong không còn trong danh sách');
await rejects(rpc('C', 'select public.fco_pvp_watch(987654)'), /FCO_PVP_NOT_FOUND/, 'trận không tồn tại');

// Chạy lại migration không lỗi.
const again = await (async () => { try { await db.exec(readFileSync(`${dir}/202611290002_fco_pvp_spectate.sql`, 'utf8')); return true; } catch (e) { return e.message; } })();
ok(again === true, 'chạy lại migration lần hai ' + (again === true ? '' : again));
console.log(fails ? `${fails} lỗi` : 'TẤT CẢ ĐẠT'); process.exit(fails ? 1 : 0);
