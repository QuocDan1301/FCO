// Vòng quay quà GLXH (202612170002_fco_glxh_wheel.sql + quà 202612170003_fco_glxh_wheel_prizes.sql + lịch sử 0004 + tỉ lệ 202612170005_fco_glxh_wheel_odds.sql + 30 lượt/ngày 202612170006_fco_glxh_wheel_cap30.sql + giấu tỉ lệ 202612170007_fco_glxh_wheel_hide_odds.sql + IP +8 còn 1% 202612180001_fco_glxh_wheel_ip_1pct.sql) trên PGlite, áp mọi migration tới 202612180001.
// Chạy: node fco-glxh-wheel.pglite.mjs <thư mục dự án>  (từ thư mục có @electric-sql/pglite, ví dụ D:\FCOvv-tmp\pg)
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
for (const f of readdirSync(dir).filter(f => f.endsWith('.sql') && f <= '202612180001_fco_glxh_wheel_ip_1pct.sql').sort()) {
  let text = readFileSync(`${dir}/${f}`, 'utf8');
  if (f.startsWith('202611220004')) text = text.replace(/if n > 0 then raise exception/, 'if false then raise exception');
  if (f.startsWith('20261122000')) text = text.replace(/do \$\$\nbegin\n  if \(select count\(\*\) from public\.fco_cat_packs[\s\S]*?end \$\$;\n/, '');
  try { await db.exec(text); } catch (e) { errs.push(f + ': ' + e.message.slice(0, 160)); try { await db.exec('rollback'); } catch {} }
}
assert.ok(!errs.some(x => /^202611120002|^202612170002|^202612170003|^202612170004|^202612170005|^202612170006|^202612170007|^202612180001/.test(x)), 'migration GLXH / vòng quay lỗi: ' + errs.join(' | '));
console.log('migrations áp xong, migration khác lỗi (bỏ qua):', errs.length);

const one = async (sql, params) => Object.values((await db.query(sql, params)).rows[0])[0];
const U = { A: '00000000-0000-0000-0000-0000000000e1', B: '00000000-0000-0000-0000-0000000000e2', S: '00000000-0000-0000-0000-0000000000e3' };
for (const [k, id] of Object.entries(U)) {
  await db.query(`insert into auth.users(id, email) values ($1, $2)`, [id, `wheel${k}@gmail.com`]);
  await db.query(`insert into public.fco_wallets(user_id) values ($1) on conflict do nothing`, [id]);
  await db.query(`insert into public.fco_verified_accounts(user_id) values ($1) on conflict do nothing`, [id]);
  await db.query(`insert into public.fco_game_saves(user_id, revision, data) values ($1, 1, '{"version":"1","cards":[],"balance":0,"unopened":{},"inv":"1"}') on conflict (user_id) do nothing`, [id]);
}
await db.query('insert into public.fco_sub_accounts(user_id) values ($1)', [U.S]);
const as = k => db.query(`select set_config('test.uid', $1, false)`, [U[k]]);
const rpc = async (k, sql, params = []) => { await as(k); return one(sql, params); };
const match = (k, gf, ga) => db.query(`insert into public.fco_ranked_matches(user_id, opponent, goals_for, goals_against, delta, points) values ($1, 'Đội máy', $2, $3, 0, 1000)`, [U[k], gf, ga]);
const state = k => rpc(k, 'select public.fco_glxh_wheel_state()');

// 1. Chưa thắng: 0 lượt. Thua / hoà không có lượt, thắng +1.
let s = await state('A');
assert.deepEqual([s.spins, s.earnedToday, s.cap], [0, 0, 30]);
assert.equal(s.weights, undefined, 'máy chủ không gửi tỉ lệ cho game (202612170007)');
assert.equal(s.prizes.length, 8); assert.equal(s.maxSpin, 50);
assert.deepEqual((await one('select public.fco_glxh_wheel_rules()')).weights, [450, 45, 135, 45, 90, 9, 18, 8], 'tỉ lệ thật vẫn ở máy chủ (202612180001: IP +8 = 8/800 = 1%)');
await match('A', 0, 1); await match('A', 2, 2);
assert.equal((await state('A')).spins, 0, 'thua / hoà: không có lượt');
await match('A', 3, 1); await match('A', 1, 0); await match('A', 2, 0);
s = await state('A');
assert.deepEqual([s.spins, s.earnedToday], [3, 3], 'thắng 3 trận = 3 lượt');

// 2. Tối đa 30 lượt nhận mỗi ngày (202612170006, trước 50).
for (let i = 0; i < 60; i++) await match('A', 1, 0);
s = await state('A');
assert.deepEqual([s.spins, s.earnedToday], [30, 30], 'mỗi ngày nhận tối đa 30 lượt');
// Sang ngày mới: nhận tiếp, lượt cũ cộng dồn.
await db.query(`update public.fco_glxh_wheel set earn_day = public.fco_today() - 1 where user_id = $1`, [U.A]);
s = await state('A');
assert.deepEqual([s.spins, s.earnedToday], [30, 0], 'qua ngày: lượt cũ giữ nguyên, bộ đếm hôm nay về 0');
await match('A', 4, 2);
s = await state('A');
assert.deepEqual([s.spins, s.earnedToday], [31, 1], 'ngày mới: cộng dồn 30 + 1');

// 2b. Ai đã nhận quá 30 lượt hôm nay (lúc giới hạn còn 50) giữ nguyên lượt, thắng thêm không nhận.
await db.query(`update public.fco_glxh_wheel set spins = spins + 40, earned = 41 where user_id = $1`, [U.A]);
await match('A', 1, 0);
s = await state('A');
assert.deepEqual([s.spins, s.earnedToday], [71, 30], 'quá giới hạn mới: không trừ lượt, không nhận thêm');
await db.query(`update public.fco_glxh_wheel set spins = 31 where user_id = $1`, [U.A]);

// 3. Acc phụ không nhận lượt.
await match('S', 5, 0);
assert.equal(Number(await one('select count(*) from public.fco_glxh_wheel where user_id = $1', [U.S])), 0);

// 4. Quay: sai số lượt / không đủ lượt bị chặn.
await assert.rejects(rpc('A', 'select public.fco_glxh_wheel_spin(0)'), /FCO_BAD_COUNT/);
await assert.rejects(rpc('A', 'select public.fco_glxh_wheel_spin(51)'), /FCO_BAD_COUNT/);
await assert.rejects(rpc('B', 'select public.fco_glxh_wheel_spin(1)'), /FCO_WHEEL_NO_SPINS/, 'chưa có lượt');
await match('B', 1, 0);
await assert.rejects(rpc('B', 'select public.fco_glxh_wheel_spin(2)'), /FCO_WHEEL_NO_SPINS/, 'có 1 lượt không quay được 2');

// 5. Kho trên máy chủ: quà vào kho (BP cộng, gói vào kho), lượt trừ đúng.
await db.query('insert into public.fco_inventory(id, enforced) values (1, true) on conflict (id) do update set enforced = true');
const r1 = await rpc('A', 'select public.fco_glxh_wheel_spin(10)');
assert.equal(r1.cells.length, 10); assert.equal(r1.rewards.length, 10);
assert.equal(r1.state.spins, 21); assert.equal(r1.state.used, 10);
assert.ok(r1.save, 'kho máy chủ trả bản lưu sau khi cộng quà');
const bp = r1.rewards.filter(r => r.bp).reduce((a, r) => a + r.bp, 0);
const data = await one('select data from public.fco_game_saves where user_id = $1', [U.A]);
assert.equal(Number(data.balance ?? 0), bp, 'BP quà cộng vào kho');
const packs = r1.rewards.filter(r => r.pack);
for (const p of new Set(packs.map(r => r.pack))) {
  const n = packs.filter(r => r.pack === p).length;
  assert.equal(Number(await one('select public.fco_inv_stock($1, $2)', [data, p])), n, `gói ${p} vào kho`);
}
// rewards khớp ô theo luật.
const rules = await one('select public.fco_glxh_wheel_rules()');
r1.cells.forEach((c, i) => assert.deepEqual(r1.rewards[i], rules.prizes[c]));

// 5b. Lịch sử đã nhận (202612170004): lần quay 10 lượt vừa rồi là 1 dòng, đúng ô / quà; người khác không thấy.
let hist = await rpc('A', 'select public.fco_glxh_wheel_history()');
assert.equal(hist.length, 1); assert.equal(hist[0].count, 10);
assert.deepEqual(hist[0].cells, r1.cells); assert.deepEqual(hist[0].rewards, r1.rewards);
await rpc('A', 'select public.fco_glxh_wheel_spin(1)');
hist = await rpc('A', 'select public.fco_glxh_wheel_history()');
assert.deepEqual(hist.map(h => h.count), [1, 10], 'mới nhất trước');
assert.equal((await rpc('B', 'select public.fco_glxh_wheel_history()')).length, 0, 'chỉ thấy lịch sử của mình');

// 6. Tỉ lệ: 20.000 lượt gần đúng trọng số / tổng trọng số (±1,5 điểm %).
await db.query('update public.fco_glxh_wheel set spins = 100000 where user_id = $1', [U.B]);
await db.query('update public.fco_inventory set enforced = false where id = 1');
const hits = new Array(8).fill(0);
for (let i = 0; i < 400; i++) { const r = await rpc('B', 'select public.fco_glxh_wheel_spin(50)'); for (const c of r.cells) hits[c]++; }
const total = hits.reduce((a, b) => a + b, 0);
const sumW = rules.weights.reduce((a, b) => a + b, 0);
rules.weights.forEach((w, i) => assert.ok(Math.abs(hits[i] / total * 100 - w / sumW * 100) < 1.5, `ô ${i}: ${(hits[i] / total * 100).toFixed(2)}% so với ${(w / sumW * 100).toFixed(2)}%`));
assert.equal((await rpc('B', 'select public.fco_glxh_wheel_history()')).length, 100, 'giữ 100 lần quay gần nhất');
console.log('tỉ lệ thực tế (%):', hits.map(h => (h / total * 100).toFixed(2)).join(' / '));

// 7. Quyền: hàm nội bộ khoá, hàm người chơi chỉ tài khoản đăng nhập; bảng không đọc thẳng được.
for (const fn of ['fco_glxh_wheel_rules()', 'fco_glxh_wheel_on_win()', 'fco_glxh_wheel_view(uuid)', 'fco_glxh_wheel_log_add(uuid, integer, jsonb, jsonb)'])
  assert.equal(await one(`select has_function_privilege('authenticated', 'public.${fn}', 'execute')`), false, fn);
assert.equal(await one(`select has_table_privilege('authenticated', 'public.fco_glxh_wheel_log', 'select')`), false);
for (const fn of ['fco_glxh_wheel_state()', 'fco_glxh_wheel_spin(integer)', 'fco_glxh_wheel_history()']) {
  assert.equal(await one(`select has_function_privilege('authenticated', 'public.${fn}', 'execute')`), true, fn);
  assert.equal(await one(`select has_function_privilege('anon', 'public.${fn}', 'execute')`), false, fn);
}
assert.equal(await one(`select has_table_privilege('authenticated', 'public.fco_glxh_wheel', 'select')`), false);
// Chạy lại migration được.
await db.exec(readFileSync(`${dir}/202612170002_fco_glxh_wheel.sql`, 'utf8'));
await db.exec(readFileSync(`${dir}/202612170003_fco_glxh_wheel_prizes.sql`, 'utf8'));
await db.exec(readFileSync(`${dir}/202612170004_fco_glxh_wheel_history.sql`, 'utf8'));
await db.exec(readFileSync(`${dir}/202612170005_fco_glxh_wheel_odds.sql`, 'utf8'));
await db.exec(readFileSync(`${dir}/202612170006_fco_glxh_wheel_cap30.sql`, 'utf8'));
await db.exec(readFileSync(`${dir}/202612170007_fco_glxh_wheel_hide_odds.sql`, 'utf8'));
await db.exec(readFileSync(`${dir}/202612180001_fco_glxh_wheel_ip_1pct.sql`, 'utf8'));
assert.equal((await state('A')).cap, 30, 'chạy lại theo thứ tự vẫn 30 lượt/ngày');
assert.deepEqual((await one('select public.fco_glxh_wheel_rules()')).weights, [450, 45, 135, 45, 90, 9, 18, 8], 'chạy lại theo thứ tự vẫn ra tỉ lệ mới');
assert.equal((await state('A')).weights, undefined, 'chạy lại vẫn không gửi tỉ lệ');
assert.equal((await state('A')).spins, 20, 'chạy lại không mất lượt');
assert.equal((await rpc('A', 'select public.fco_glxh_wheel_history()')).length, 2, 'chạy lại không mất lịch sử');
console.log('PASSED: vòng quay quà GLXH');
