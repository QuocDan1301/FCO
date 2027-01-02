// Penalty kiểu FC Online (202612070001_fco_penalty_fco.sql) trên PGlite, áp mọi migration của dự án theo thứ tự.
// Chạy: node fco-penalty-fco.pglite.mjs <thư mục dự án>  (từ thư mục có @electric-sql/pglite, ví dụ D:\FCOvv-tmp\pg)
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
for (const f of readdirSync(dir).filter(f => f.endsWith('.sql')).sort()) {
  let text = readFileSync(`${dir}/${f}`, 'utf8');
  if (f.startsWith('202611220004')) text = text.replace(/if n > 0 then raise exception/, 'if false then raise exception');
  if (f.startsWith('20261122000')) text = text.replace(/do \$\$\nbegin\n  if \(select count\(\*\) from public\.fco_cat_packs[\s\S]*?end \$\$;\n/, '');
  try { await db.exec(text); } catch (e) { errs.push(f + ': ' + e.message.slice(0, 120)); try { await db.exec('rollback'); } catch {} }
}

console.log('migrations áp xong, migration khác lỗi (bỏ qua):', errs.length);
const one = async (sql, params) => Object.values((await db.query(sql, params)).rows[0])[0];
// 202612100020: tài khoản phải xác nhận mới chơi được → tài khoản thử nào tạo ra cũng xác nhận ngay.
await db.exec(`create function public.test_verify() returns trigger language plpgsql as $$ begin insert into public.fco_verified_accounts(user_id) values (new.id) on conflict do nothing; return null; end $$;
  create trigger zz_test_verify after insert on auth.users for each row execute function public.test_verify();`);
const users = {};
// ===== Penalty kiểu FC Online (202612070001_fco_penalty_fco.sql) =====
assert.ok(!errs.some(x => x.startsWith('20261207000') || x.startsWith('202701020004')), 'migration Penalty FCO lỗi: ' + errs.join(' | '));
// 202612070002_fco_penalty_fewer_deflects.sql: lõi 92%, chạm tay vẫn vào chỉ khi lực ≥ 0,85 và không phải panenka, phạt phản xạ từ 220 ms, thu 15–20%.
const near = (a, b, msg) => assert.ok(Math.abs(a - b) < 1e-9, `${msg}: ${a} ≠ ${b}`);
// 1. Bộ máy SQL khớp src/penaltyEngine.ts (supabase/tests/penalty-engine-cases.json do scripts/penalty-fixture.ts sinh).
const cases = JSON.parse(readFileSync(`${root}/supabase/tests/penalty-engine-cases.json`, 'utf8'));
for (const c of cases.targets) {
  const t = await one('select public.fco_pk_target($1, $2, $3)', [c.kind, c.power, c.x]);
  near(t[0], c.out.x, `target x ${JSON.stringify(c)}`); near(t[1], c.out.y, `target y ${JSON.stringify(c)}`);
}
for (const c of cases.radii) near(await one('select public.fco_pk_error_radius($1, $2, $3, $4, $5)', [c.kind, c.power, c.pen, c.comp, c.pressure]), c.out, `bán kính ${JSON.stringify(c)}`);
for (const c of cases.boxes) {
  const b = await one('select public.fco_pk_box($1, $2, $3, $4, $5, $6, $7, $8)', [c.dive, c.pos, c.div, c.ref, c.h, c.dt, c.slow, c.weak]);
  [c.out.x0, c.out.x1, c.out.y0, c.out.y1].forEach((v, i) => near(b[i], v, `hitbox ${c.dive} #${i}`));
}
for (const c of cases.weak) near(await one('select public.fco_pk_weak($1, $2)', [c.kind, c.power]), c.out, `độ yếu ${JSON.stringify(c)}`);
for (const c of cases.resolves) assert.equal(await one('select public.fco_pk_resolve($1, $2, $3, $4::double precision[], $5)', [c.fx, c.fy, c.power, c.box, c.kind]), c.out, `phân xử ${JSON.stringify(c)}`);
{
  const R = (x, p, k) => one(`select public.fco_pk_resolve($1, 0.3, $2, array[-0.3, 0.3, 0, 0.62]::double precision[], $3)`, [x, p, k]);
  assert.equal(await R(.29, .9, 'normal'), 'deflected', 'viền 8% + lực mạnh: chạm tay vẫn vào');
  assert.equal(await R(.29, .9, 'finesse'), 'deflected');
  assert.equal(await R(.29, .9, 'panenka'), 'saved', 'panenka không bật qua tay');
  assert.equal(await R(.29, .84, 'normal'), 'saved', 'lực < 0,85 thì bắt');
  assert.equal(await R(.27, 1, 'normal'), 'saved', 'lõi 92% luôn bắt');
  const w = b => b[1] - b[0], base = await one(`select public.fco_pk_box('right', 0, 100, 100, 188, 0, false, 0)`);
  assert.equal(w(await one(`select public.fco_pk_box('right', 0, 100, 100, 188, 220, false, 0)`)), w(base), 'trong 220 ms không bị co');
  near(1 - w(await one(`select public.fco_pk_box('right', 0, 100, 100, 188, 2000, false, 0)`)) / w(base), .2, 'co tối đa 20%');
}
for (const c of cases.dives) assert.equal(await one('select public.fco_pk_best_dive($1, $2)', [c.x, c.y]), c.out, `hướng đổ người ${c.x},${c.y}`);
console.log('bộ máy SQL khớp TS:', cases.targets.length + cases.radii.length + cases.boxes.length + cases.resolves.length + cases.dives.length, 'ca');

// 2. Sai số: điểm rơi nằm trong vòng sai số quanh điểm ngắm (y × 0,75), không dưới mặt cỏ; lực quá tay rơi xa hơn.
let farSweet = 0, farOver = 0;
for (let i = 0; i < 300; i++) {
  const s1 = await one(`select public.fco_pk_shoot('{"kind":"normal","power":0.7,"x":0.5}'::jsonb, false)`);
  const r1 = await one(`select public.fco_pk_error_radius('normal', 0.7, 100, 100, false)`), t1 = await one(`select public.fco_pk_target('normal', 0.7, 0.5)`);
  assert.ok(Math.hypot(s1.fx - t1[0], (s1.fy - t1[1]) / .75) <= r1 + .002 || s1.fy === 0, 'trong vòng sai số');
  assert.ok(s1.fy >= 0);
  farSweet += Math.hypot(s1.fx - t1[0], s1.fy - t1[1]);
  const s2 = await one(`select public.fco_pk_shoot('{"kind":"normal","power":1,"x":0.5}'::jsonb, false)`);
  farOver += Math.abs(s2.fx - .43);
}
assert.ok(farOver > farSweet * 1.5, 'lực đầy sai số lớn hơn nhiều lực tối ưu');

// 3. Thủ môn máy đoán đúng phía ~p_guess.
let right = 0;
for (let i = 0; i < 2000; i++) { const d = await one(`select public.fco_pk_ai_dive(0.7, 0.5, 0.45)`); if (d.dive.endsWith('right')) right++; assert.ok(Math.abs(d.pos) <= .1 && d.dt >= -150 && d.dt <= 140); }
assert.ok(right / 2000 > .4 && right / 2000 < .5, `đoán đúng phía ${(right / 20).toFixed(1)}% ≈ 45%`);

// 4. Đấu máy vai SÚT.
const P = '00000000-0000-0000-0000-0000000000f1';
await db.query(`insert into auth.users(id, email) values ($1, 'pkfcotester@gmail.com')`, [P]);
const asP = () => db.query(`select set_config('test.uid', $1, false)`, [P]);
const rp = async (sql, params = []) => { await asP(); return one(sql, params); };
const gap = () => db.query(`update public.fco_penalty_runs set last_shot = now() - interval '2 seconds' where user_id = $1`, [P]);
await assert.rejects(rp(`select public.fco_penalty_kick('normal', 0.7, 0.5)`), /FCO_PENALTY_NO_RUN/);
await rp('select public.fco_penalty_start()');
await assert.rejects(rp(`select public.fco_penalty_kick('power', 0.7, 0.5)`), /FCO_PENALTY_BAD_AIM/, 'kiểu sút lạ');
await assert.rejects(rp(`select public.fco_penalty_kick('normal', 1.2, 0.5)`), /FCO_PENALTY_BAD_AIM/, 'lực ngoài 0…1');
await assert.rejects(rp(`select public.fco_penalty_kick('normal', 'NaN', 0.5)`), /FCO_PENALTY_BAD_AIM/, 'NaN');
await assert.rejects(rp(`select public.fco_penalty_shoot(0.5, 0.5, 'normal')`), /FCO_PENALTY_UPDATE/, 'hàm cũ báo cập nhật');
await assert.rejects(rp(`select public.fco_penalty_keep(0.5, 0.5)`), /FCO_PENALTY_UPDATE/);
let goals = 0, kicks = 0, streak = 0;
for (let i = 0; i < 400; i++) {
  await gap();
  const r = await rp(`select public.fco_penalty_kick('finesse', 0.75, 0.9)`);
  kicks++;
  const judged = await one('select public.fco_pk_judge($1::jsonb, $2::jsonb, $3, $3, 188)', [JSON.stringify(r.shot), JSON.stringify(r.dive), Math.min(125, 95 + 2 * streak)]);
  assert.equal(judged, r.outcome, 'kết quả trả về khớp phân xử lại từ điểm rơi + thủ môn');
  assert.equal(r.pressure, streak + 1 >= 4, 'áp lực từ lượt 4');
  if (r.outcome === 'goal' || r.outcome === 'deflected') { goals++; streak++; assert.equal(r.streak, streak); assert.equal(r.over, false); }
  else { assert.equal(r.over, true); assert.equal(r.streak, streak); streak = 0; await rp('select public.fco_penalty_start()'); }
}
assert.ok(goals / kicks > .55 && goals / kicks < .95, `cứa lòng vào góc vào ${(goals / kicks * 100).toFixed(1)}%`);
assert.ok(await one('select penalty_best from public.fco_ranks where user_id = $1', [P]) >= 1, 'kỷ lục lên BXH');
await db.query(`update public.fco_penalty_runs set last_shot = now() where user_id = $1`, [P]);
await assert.rejects(rp(`select public.fco_penalty_kick('normal', 0.7, 0.5)`), /FCO_PENALTY_TOO_FAST/, 'sút liền tay bị chặn');

// 5. Đấu máy vai BẮT: cú sút chọn sẵn, giữ kín tới khi đổ người.
await rp('select public.fco_penalty_start()');
await assert.rejects(rp(`select public.fco_penalty_save(0, 'left', 0)`), /FCO_PENALTY_NO_SHOT/, 'chưa có cú sút');
await assert.rejects(rp(`select public.fco_penalty_save(0.5, 'left', 0)`), /FCO_PENALTY_BAD_DIVE/, 'bước quá vạch');
await assert.rejects(rp(`select public.fco_penalty_save(0, 'fly', 0)`), /FCO_PENALTY_BAD_DIVE/);
let saves = 0, tries = 0; streak = 0;
for (let i = 0; i < 300; i++) {
  await gap();
  const st = await rp('select public.fco_penalty_keep_start()');
  assert.equal(st.ready, true); assert.ok(!('shot' in st) && !JSON.stringify(st).includes('fx'), 'không lộ cú sút');
  const pending = (await db.query('select pending from public.fco_penalty_runs where user_id = $1', [P])).rows[0].pending;
  assert.ok(pending && 'fx' in pending, 'cú sút nằm kín trên máy chủ');
  const r = await rp(`select public.fco_penalty_save(0.1, 'up_right', -40)`);
  tries++;
  assert.deepEqual(r.shot, pending, 'lộ đúng cú sút đã chọn sẵn');
  assert.equal(r.outcome, await one('select public.fco_pk_judge($1::jsonb, $2::jsonb)', [JSON.stringify(pending), JSON.stringify(r.dive)]));
  if (['saved', 'post', 'miss'].includes(r.outcome)) { saves++; streak++; assert.equal(r.streak, streak); }
  else { assert.equal(r.over, true); streak = 0; await rp('select public.fco_penalty_start()'); }
  assert.equal((await db.query('select pending from public.fco_penalty_runs where user_id = $1', [P])).rows[0].pending, null, 'dùng xong xoá');
}
assert.ok(saves / tries > .05 && saves / tries < .6, `bắt cố định phải cao: ${(saves / tries * 100).toFixed(1)}%`);

// 6. Quyền: hàm nội bộ không gọi được từ trình duyệt.
for (const fn of ['fco_pk_shoot(jsonb, boolean, double precision, double precision)', 'fco_pk_ai_dive(double precision, double precision, double precision)', 'fco_penalty_settle(uuid, boolean)'])
  assert.equal(await one(`select has_function_privilege('authenticated', 'public.${fn}', 'execute')`), false, `${fn} kín`);
for (const fn of ['fco_penalty_kick(text, double precision, double precision)', 'fco_penalty_keep_start()', 'fco_penalty_save(double precision, text, integer)'])
  assert.equal(await one(`select has_function_privilege('authenticated', 'public.${fn}', 'execute')`), true, `${fn} mở cho người chơi`);

// 7. Đối kháng kiểu mới.
const U = {}; for (const [k, n] of [['A', 1], ['B', 2]]) { U[k] = `00000000-0000-0000-0000-0000000000c${n}`; await db.query(`insert into auth.users(id, email) values ($1, $2)`, [U[k], `pkpvp${n}@gmail.com`]); }
const AD = '00000000-0000-0000-0000-0000000000c9';
await db.query(`insert into auth.users(id, email) values ($1, 'pkpvpadmin@gmail.com')`, [AD]);
await db.query('insert into public.fco_admins(user_id) values ($1)', [AD]);
const rk = async (k, sql, params = []) => { await db.query(`select set_config('test.uid', $1, false)`, [k === 'AD' ? AD : U[k]]); return one(sql, params); };
await rk('AD', 'select public.fco_admin_pvp_open(true)');
let ma = await rk('A', 'select public.fco_pvp_find()'); let mb = await rk('B', 'select public.fco_pvp_find()');
assert.equal(mb.id, ma.id); ma = await rk('A', 'select public.fco_pvp_state($1)', [ma.id]);
const shot = { kind: 'finesse', power: .72, x: -.8 }, dive = { pos: .2, dive: 'right', dt: 30 };
const sK = ma.iShoot ? 'A' : 'B', kK = ma.iShoot ? 'B' : 'A';
await assert.rejects(rk(sK, `select public.fco_pvp_pick($1, 1, '{"x":0.5,"y":0.5,"kind":"normal"}'::jsonb, null)`, [ma.id]), /FCO_PENALTY_UPDATE/, 'lựa chọn kiểu cũ');
await assert.rejects(rk(sK, `select public.fco_pvp_pick($1, 1, '{"kind":"normal","power":2,"x":0}'::jsonb, null)`, [ma.id]), /FCO_PVP_BAD_PICK/);
await assert.rejects(rk(kK, `select public.fco_pvp_pick($1, 1, null, '{"pos":0.9,"dive":"left","dt":0}'::jsonb)`, [ma.id]), /FCO_PVP_BAD_PICK/);
let st = await rk(sK, 'select public.fco_pvp_pick($1, 1, $2::jsonb, null)', [ma.id, JSON.stringify(shot)]);
assert.equal(st.rounds.length, 0);
assert.ok(!JSON.stringify(await rk(kK, 'select public.fco_pvp_state($1)', [ma.id])).includes('-0.8'), 'không lộ hướng sút');
st = await rk(kK, 'select public.fco_pvp_pick($1, 1, null, $2::jsonb)', [ma.id, JSON.stringify(dive)]);
const r1 = st.rounds[0];
assert.equal(r1.shot.kind, 'finesse'); assert.equal(r1.shot.power, .72); assert.equal(r1.shot.x, -.8); assert.ok('fx' in r1.shot && 'res' in r1.shot);
assert.deepEqual(r1.dive, dive);
assert.equal(r1.shot.res, await one('select public.fco_pk_judge($1::jsonb, $2::jsonb)', [JSON.stringify(r1.shot), JSON.stringify(r1.dive)]), 'res đúng phân xử');
assert.equal(r1.o, ['goal', 'deflected'].includes(r1.shot.res) ? 'goal' : r1.shot.res === 'saved' ? 'save' : 'miss');
// Hết giờ: máy tự chọn theo kiểu mới.
await db.query(`update public.fco_pvp_matches set deadline = now() - interval '10 seconds' where id = $1`, [ma.id]);
st = await rk('A', 'select public.fco_pvp_state($1)', [ma.id]);
assert.equal(st.rounds.length, 2); assert.ok('power' in st.rounds[1].shot && 'dive' in st.rounds[1].dive, 'tự chọn kiểu mới');
// Xem trực tiếp thấy điểm rơi + kết quả chi tiết.
const W = '00000000-0000-0000-0000-0000000000c8';
await db.query(`insert into auth.users(id, email) values ($1, 'pkwatcher@gmail.com')`, [W]);
await db.query(`select set_config('test.uid', $1, false)`, [W]);
const w = await one('select public.fco_pvp_watch($1)', [ma.id]);
assert.ok('fx' in w.rounds[0].shot && 'res' in w.rounds[0].shot);
// Lựa chọn kiểu cũ còn treo lúc chạy migration vẫn tính được.
await db.query(`update public.fco_pvp_matches set pick1 = '{"shot":{"x":0.5,"y":0.4,"kind":"curl"},"dive":{"x":-0.5,"y":0.2}}'::jsonb, pick2 = '{"shot":{"x":-0.3,"y":0.6,"kind":"normal"},"dive":{"x":0.3,"y":0.7}}'::jsonb where id = $1`, [ma.id]);
await db.query('select public.fco_pvp_resolve($1)', [ma.id]);
const after = (await db.query('select rounds from public.fco_pvp_matches where id = $1', [ma.id])).rows[0].rounds;
assert.equal(after.length, 3); assert.ok('res' in after[2].shot);
console.log('Penalty FCO: ổn ·', `sút ${(goals / kicks * 100).toFixed(1)}% vào, bắt ${(saves / tries * 100).toFixed(1)}%`);
