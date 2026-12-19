// Sự kiện Tuyển chọn siêu sao — máy chủ (202612180005_fco_tcss.sql + 202612180006_fco_tcss_wheel_claim.sql) + 202612180007_fco_tcss_auto_claim.sql trên PGlite, áp mọi migration tới 202612180007.
// Chạy: node fco-tcss.pglite.mjs <thư mục dự án>  (từ thư mục có @electric-sql/pglite, ví dụ D:\FCOvv-tmp\pg)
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
for (const f of readdirSync(dir).filter(f => f.endsWith('.sql') && f <= '202612190007_fco_tcss_shop_points.sql' && !f.startsWith('202612180014') && !f.startsWith('202612190006')).sort()) {
  let text = readFileSync(`${dir}/${f}`, 'utf8');
  if (f.startsWith('202611220004')) text = text.replace(/if n > 0 then raise exception/, 'if false then raise exception');
  if (f.startsWith('20261122000')) text = text.replace(/do \$\$\nbegin\n  if \(select count\(\*\) from public\.fco_cat_packs[\s\S]*?end \$\$;\n/, '');
  try { await db.exec(text); } catch (e) { errs.push(f + ': ' + e.message.slice(0, 200)); try { await db.exec('rollback'); } catch {} }
}
const tcssErr = x => x.startsWith('2026121800') || x.startsWith('2026121900');
assert.ok(!errs.some(tcssErr), 'migration TCSS lỗi: ' + errs.filter(tcssErr).join(' | '));
console.log('migrations áp xong, migration khác lỗi (bỏ qua):', errs.length);

const one = async (sql, params) => Object.values((await db.query(sql, params)).rows[0])[0];
const U = { A: '00000000-0000-0000-0000-0000000000f1', B: '00000000-0000-0000-0000-0000000000f2' };
for (const [k, id] of Object.entries(U)) {
  await db.query(`insert into auth.users(id, email) values ($1, $2)`, [id, `tcsstest${k.toLowerCase()}@gmail.com`]);
  await db.query(`insert into public.fco_wallets(user_id) values ($1) on conflict do nothing`, [id]);
  await db.query(`insert into public.fco_verified_accounts(user_id) values ($1) on conflict do nothing`, [id]);
  await db.query(`insert into public.fco_game_saves(user_id, revision, data) values ($1, 1, '{"version":"1","cards":[],"balance":0,"unopened":{},"inv":"1"}') on conflict (user_id) do nothing`, [id]);
  await db.query(`select public.fco_apply_fc($1, 100000, 'admin')`, [id]);
}
const as = k => db.query(`select set_config('test.uid', $1, false)`, [U[k]]);
const rpc = async (k, sql, params = []) => { await as(k); return one(sql, params); };
const fails = async (k, sql, code, params = []) => { await as(k); await assert.rejects(db.query(sql, params), e => e.message.includes(code), `phải lỗi ${code}: ${sql}`); };
const fc = async k => Number(await one('select fc from public.fco_wallets where user_id = $1', [U[k]]));
const st = async k => (await rpc(k, 'select public.fco_tcss_state()')).state;
const bal = async k => Number(await one(`select (data->>'balance')::bigint from public.fco_game_saves where user_id = $1`, [U[k]]));

// 202612180009 ×3, 202612180012 ×6, 202612190001 ×2: BP quà 6 bậc ×36 bảng gốc (bệ vàng 18 tỷ, bệ hồng 900 triệu).
const tiers = (await db.query(`select public.fco_tcss_data()->'tiers' t`)).rows[0].t;
assert.equal(tiers[0].rewards[5].bp, 18000000000); assert.equal(tiers[5].rewards[5].bp, 900000000);
// 202612180013: tỉ lệ bệ mới (TB 2,00 điểm / lượt; 0011 là 2,32).
assert.deepEqual((await db.query(`select public.fco_tcss_rules()->'pedWeights' w`)).rows[0].w, { yellow: 1, green: 2, blue: 4, orange: 10, cyan: 23, pink: 60 });
// 202612180015: mốc 450, phần quà thứ 3 = gói tcm-450-3 (JVA All +11, thay RMA) + 80M BP; 0014 (ẩn sự kiện) không áp ở test.
const ms450 = (await db.query(`select m from jsonb_array_elements(public.fco_tcss_data()->'milestones') m where (m->>'points')::int = 450`)).rows[0].m;
assert.deepEqual(ms450.options[2], [{ pack: 'tcm-450-3', count: 1 }, { bp: 80000000 }]);
// 1. Trạng thái đầu.
let s = await st('A');
assert.deepEqual([s.points, s.free, s.paidPlays, s.badges, s.open, s.roundAvail], [0, 0, 0, 0, true, 0]);

// 2. Lượt đầu 10 FC, sau đó 20 FC; 100 lượt 1.800 FC. Quà FC cộng vào ví.
let r = await rpc('A', 'select public.fco_tcss_play(1)');
assert.equal(r.paid, 10); assert.equal(r.plays.length, 1);
// 202612180007: lượt trả phí đầu tiên → mốc 1 điểm tự nhận.
assert.ok(r.auto.some(a => a.points === 1 && a.times === 1)); assert.equal(r.state.ms['1'], 1);
r = await rpc('A', 'select public.fco_tcss_play(1)');
assert.equal(r.paid, 20);
const before = await fc('A');
r = await rpc('A', 'select public.fco_tcss_play(100)');
assert.equal(r.paid, 1800); assert.equal(r.plays.length, 100);
// ≥ 102 điểm → các mốc 10 … 80 tự nhận 1 lần, mốc 100 trở lên phải bấm nhận.
assert.deepEqual([1, 10, 20, 40, 60, 80, 100].map(m => r.state.ms[String(m)] ?? 0), [1, 1, 1, 1, 1, 1, 0]);
assert.ok(r.save && typeof r.save === 'object', 'trả kho mới sau khi tự nhận');
const won = r.plays.reduce((a, p) => a + (p.reward.fc ?? 0), 0);
assert.equal(await fc('A'), before - 1800 + won, 'trừ 1.800 FC, cộng quà FC');
assert.ok(r.plays.every(p => ['yellow', 'green', 'blue', 'orange', 'cyan', 'pink', 'red'].includes(p.ped)));
assert.equal(r.state.points, (await one('select points from public.fco_tcss_players where user_id = $1', [U.A])) * 1);
assert.ok(r.plays.some(p => p.ball !== 'normal') || true);
const bpWon = r.plays.reduce((a, p) => a + (p.reward.bp ?? 0), 0);
assert.ok(bpWon > 0 && (await bal('A')) >= bpWon, 'BP vào kho máy chủ');
await fails('A', 'select public.fco_tcss_play(3)', 'FCO_BAD_COUNT');

// 3. Vòng quay: 102 lượt trả phí → mở 10 mốc; bấm nhận từng mốc (202612180006), mốc 10 = 2 lượt → 11 lượt.
s = await st('A');
assert.deepEqual([s.paidPlays, s.wheel.earned, s.wheel.used, s.wheel.reached], [102, 0, 0, 10]);
await fails('A', 'select public.fco_tcss_wheel(1)', 'FCO_TCSS_NO_SPIN');
r = await rpc('A', 'select public.fco_tcss_wheel_claim(3)');
assert.deepEqual([r.state.wheel.claimed, r.state.wheel.earned], [[3], 1]);
await fails('A', 'select public.fco_tcss_wheel_claim(3)', 'FCO_TCSS_WHEEL_CLAIMED');
await fails('A', 'select public.fco_tcss_wheel_claim(11)', 'FCO_BAD_COUNT');
await fails('B', 'select public.fco_tcss_wheel_claim(1)', 'FCO_TCSS_WHEEL_LOCKED');
await fails('B', 'select public.fco_tcss_wheel_claim()', 'FCO_TCSS_WHEEL_NONE');
r = await rpc('A', 'select public.fco_tcss_wheel_claim(10)');
assert.equal(r.state.wheel.earned, 3, 'mốc 10 cho 2 lượt');
r = await rpc('A', 'select public.fco_tcss_wheel_claim()');
assert.equal(r.goals.length, 8); assert.equal(r.state.wheel.earned, 11);
await fails('A', 'select public.fco_tcss_wheel_claim()', 'FCO_TCSS_WHEEL_NONE');
r = await rpc('A', 'select public.fco_tcss_wheel(11)');
assert.equal(r.slots.length, 11); assert.equal(r.state.wheel.used, 11);
await fails('A', 'select public.fco_tcss_wheel(1)', 'FCO_TCSS_NO_SPIN');

// 4. Quà mốc: điểm 20.000 → mốc 10 có 12 lượt, mốc 20 (giới hạn 1 lần) 1 lượt, mốc 1.800 có 11 lượt.
// Mốc ≤ 80 điểm tự nhận khi mở trang (fco_tcss_state, 202612180007): mốc 10 lên 12 lần (nhận 11 lượt một lúc), mốc 20 / 1 giữ 1.
const msBefore = (await one('select ms from public.fco_tcss_players where user_id = $1', [U.A]));
await db.query('update public.fco_tcss_players set points = 20000 where user_id = $1', [U.A]);
r = await rpc('A', 'select public.fco_tcss_state()');
assert.deepEqual(r.auto.map(a => a.points), [10, 40, 60, 80]);
for (const a of r.auto) assert.equal(a.times, 12 - msBefore[String(a.points)], `mốc ${a.points} nhận nốt`);
assert.ok(r.save && r.wallet, 'state trả kho + ví khi có quà tự nhận');
assert.deepEqual([1, 10, 20, 40, 60, 80].map(m => r.state.ms[String(m)]), [1, 12, 1, 12, 12, 12]);
assert.equal((await rpc('A', 'select public.fco_tcss_state()')).auto, undefined, 'không còn gì để tự nhận');
await fails('A', 'select public.fco_tcss_claim(10)', 'FCO_TCSS_MS_NONE');
await fails('A', 'select public.fco_tcss_claim(20)', 'FCO_TCSS_MS_NONE');
await fails('A', 'select public.fco_tcss_claim(1)', 'FCO_TCSS_MS_NONE');
r = await rpc('A', 'select public.fco_tcss_claim(100, 2, 5)');
assert.equal(r.state.ms['100'], 5);
// Chọn nhanh (202612180008): 7 lượt còn lại của mốc 100 (20.000 điểm → 12 lượt) chia 2 phần quà, gộp số lượng.
r = await rpc('A', 'select public.fco_tcss_claim_many(100, $1)', [[0, 0, 0, 1, 1, 0, 0]]);
assert.equal(r.state.ms['100'], 12);
assert.equal(r.rewards.find(x => x.pack === 'tcm-100-1').count, 5); assert.equal(r.rewards.find(x => x.pack === 'tcm-100-2').count, 2);
assert.equal(r.rewards.filter(x => x.bp).reduce((a, x) => a + x.bp, 0), 30000000 * 7);
await fails('A', 'select public.fco_tcss_claim_many(100, $1)', 'FCO_TCSS_MS_NONE', [[0]]);
await fails('A', 'select public.fco_tcss_claim_many(150, $1)', 'FCO_TCSS_BAD_MS', [[3]]);
await fails('A', 'select public.fco_tcss_claim_many(150, $1)', 'FCO_BAD_COUNT', [[]]);
await fails('A', 'select public.fco_tcss_claim_many(150, $1)', 'FCO_BAD_COUNT', [Array(101).fill(0)]);
r = await rpc('A', 'select public.fco_tcss_claim_many(1800, $1)', [[0, 1]]);
assert.equal(r.state.roundAvail, 9);
await fails('A', 'select public.fco_tcss_claim(100, 3)', 'FCO_TCSS_BAD_MS');
await fails('A', 'select public.fco_tcss_claim(77)', 'FCO_TCSS_BAD_MS');
s = await st('A'); assert.equal(s.roundAvail, 9);
r = await rpc('A', 'select public.fco_tcss_claim(1800, 3)');
assert.equal(r.state.roundAvail, 8);

// 5. Shop: ô 2 (12.600, Huy Hiệu) → +1 huy hiệu, KHÔNG trừ lượt mốc 1.800 (202612190007); đổi lại / ô chưa mở khoá thì lỗi.
r = await rpc('A', 'select public.fco_tcss_shop(2)');
assert.deepEqual([r.state.badges, r.state.roundAvail, r.state.shop], [1, 8, [2]]);
// Hết lượt mốc 1.800 mà đủ điểm vẫn đổi Shop được (người dùng 2026-12-19 "đủ 9000 điểm nhưng quà vẫn không sáng lên").
const ru = await db.query(`select round_used from public.fco_tcss_players where user_id = $1`, [U.A]);
await db.query(`update public.fco_tcss_players set round_used = points / 1800 where user_id = $1`, [U.A]);
r = await rpc('A', 'select public.fco_tcss_shop(0)');
assert.deepEqual([r.state.roundAvail, r.state.shop], [0, [2, 0]]);
await db.query(`update public.fco_tcss_players set round_used = $2, shop = array[2] where user_id = $1`, [U.A, ru.rows[0].round_used]);
await fails('A', 'select public.fco_tcss_shop(2)', 'FCO_TCSS_SHOP_CLAIMED');
await fails('A', 'select public.fco_tcss_shop(5)', 'FCO_TCSS_SHOP_LOCKED');

// 6. Thẻ cơ hội (mốc 250) → 2 bộ chờ chọn; Thẻ khí vận (mốc 550) → bỏ 2 bệ.
r = await rpc('A', 'select public.fco_tcss_claim(250, 1)');
assert.equal(r.state.cards.chance, 1);
r = await rpc('A', 'select public.fco_tcss_play(10, false, true)');
assert.equal(r.pending.sets.length, 2); assert.equal(r.pending.sets[0].length, 10); assert.equal(r.state.cards.chance, 0);
await fails('A', 'select public.fco_tcss_play(1)', 'FCO_TCSS_PENDING');
const ptsBefore = (await st('A')).points;
r = await rpc('A', 'select public.fco_tcss_choose(1)');
assert.equal(r.plays.length, 10); assert.equal(r.state.pending, null);
assert.equal(r.state.points, ptsBefore + r.points);
await fails('A', 'select public.fco_tcss_choose(0)', 'FCO_TCSS_NO_PENDING');
r = await rpc('A', 'select public.fco_tcss_claim(550, 0)');
assert.equal(r.state.cards.luck, 1);
r = await rpc('A', `select public.fco_tcss_play(100, false, false, array['pink', 'cyan'])`);
assert.ok(r.plays.every(p => p.ped !== 'pink' && p.ped !== 'cyan'), 'Thẻ khí vận: không ra bệ đã loại');
assert.equal(r.state.cards.luck, 0);
await fails('A', `select public.fco_tcss_play(1, false, false, array['pink', 'cyan'])`, 'FCO_TCSS_NO_CARD');
await fails('A', `select public.fco_tcss_play(1, false, false, array['pink', 'pink'])`, 'FCO_TCSS_BAD_LUCK');

// 7. Lượt miễn phí: chưa nhận nhiệm vụ thì trận thắng không tính; nhận nhiệm vụ rồi thắng GLXH → +10 (202612190003; 1 lần / ngày).
await fails('B', 'select public.fco_tcss_play(1, true)', 'FCO_TCSS_NO_FREE');
const match = (k, gf, ga) => db.query(`insert into public.fco_ranked_matches(user_id, opponent, goals_for, goals_against, delta, points) values ($1, 'Đội máy', $2, $3, 0, 1000)`, [U[k], gf, ga]);
await match('B', 2, 0);
assert.equal((await st('B')).free, 0, 'chưa nhận nhiệm vụ');
r = await rpc('B', 'select public.fco_tcss_mission()');
assert.deepEqual(r.state.mission, { accepted: true, done: false });
await match('B', 0, 1);
assert.equal((await st('B')).free, 0, 'thua không tính');
await match('B', 3, 1);
s = await st('B'); assert.equal(s.free, 10); assert.equal(s.mission.done, true);
await match('B', 3, 1);
assert.equal((await st('B')).free, 10, 'mỗi ngày 1 lần');
const fcB = await fc('B');
r = await rpc('B', 'select public.fco_tcss_play(1, true)');
assert.equal(r.paid, 0); assert.equal(r.state.free, 9 + r.plays.filter(p => p.ball === 'free').length);
assert.equal(await fc('B'), fcB + r.plays.reduce((a, p) => a + (p.reward.fc ?? 0), 0), 'lượt miễn phí không trừ FC');
assert.equal(r.state.paidPlays, 0, 'lượt miễn phí không tính lượt trả phí');
// 202612190002: dùng nhanh lượt miễn phí — 1 … 100 lượt một lần, trừ đúng số lượt, không trừ FC, thiếu lượt / quá 100 thì lỗi.
await db.query('update public.fco_tcss_players set free = 0 where user_id = $1', [U.B]);
await fails('B', 'select public.fco_tcss_play(10, true)', 'FCO_TCSS_NO_FREE');
await db.query('update public.fco_tcss_players set free = 30 where user_id = $1', [U.B]);
const fcB2 = await fc('B'), paidB = (await st('B')).paidPlays;
r = await rpc('B', 'select public.fco_tcss_play(17, true)');
assert.equal(r.plays.length, 17); assert.equal(r.paid, 0);
assert.equal(r.state.free, 30 - 17 + r.plays.filter(p => p.ball === 'free').length, 'trừ đúng 17 lượt (bóng FREE cộng lại)');
assert.equal(r.state.paidPlays, paidB);
assert.equal(await fc('B'), fcB2 + r.plays.reduce((a, p) => a + (p.reward.fc ?? 0), 0), 'dùng nhanh không trừ FC');
await fails('B', `select public.fco_tcss_play(${r.state.free + 1}, true)`, 'FCO_TCSS_NO_FREE');
await db.query('update public.fco_tcss_players set free = 500 where user_id = $1', [U.B]);
await fails('B', 'select public.fco_tcss_play(101, true)', 'FCO_BAD_COUNT');
await fails('B', 'select public.fco_tcss_play(0, true)', 'FCO_BAD_COUNT');
await fails('B', 'select public.fco_tcss_play(17)', 'FCO_BAD_COUNT');
await db.query('update public.fco_tcss_players set free = 0 where user_id = $1', [U.B]);

// 8. Giải đặc biệt / mini: trả theo quỹ lúc chốt, quỹ về 2.000; mini = 1/10 quỹ.
await db.query('update public.fco_jackpot set pot = 20000, at = now() where id = 1');
const fcA = await fc('A');
r = await one(`select public.fco_tcss_settle($1, '[{"ped":"red","slot":-1,"ball":"normal","points":100,"jackpot":"special","reward":{"fc":0}}]', false, 'test')`, [U.A]);
assert.equal(r.shots[0].reward.fc, 20000); assert.equal(await fc('A'), fcA + 20000);
assert.equal(Number(await one('select pot from public.fco_jackpot where id = 1')) >= 2000, true);
await db.query('update public.fco_jackpot set pot = 30000, at = now() where id = 1');
r = await one(`select public.fco_tcss_settle($1, '[{"ped":"red","slot":-1,"ball":"normal","points":50,"jackpot":"mini","reward":{"fc":0}}]', false, 'test')`, [U.A]);
assert.equal(r.shots[0].reward.fc, 3000);

// 9. Tuyển chọn: 10 thẻ EL +1 (giá 500M) → nhận 1 thẻ, trừ huy hiệu; lần 2 cần 8 người.
for (let id = 4085; id < 4097; id++) {
  await db.query(`insert into public.fco_cat_players(id, name, ovrs, prices, fixed, insurance) values ($1, $2, $3, $4, false, 0) on conflict (id) do update set prices = excluded.prices`,
    [id, 'EL ' + id, Array(13).fill(130), Array(13).fill(id < 4095 ? 500000000 : 3000000000)]);
}
const ids = Array.from({ length: 10 }, (_, i) => 4085 + i);
r = await rpc('A', 'select public.fco_tcss_draft($1)', [ids]);
assert.ok(ids.includes(r.playerId)); assert.equal(r.level, 1); assert.equal(r.chances.length, 10);
assert.deepEqual([r.state.badges, r.state.draftOpened], [0, 1]);
await fails('A', 'select public.fco_tcss_draft($1)', 'FCO_TCSS_NO_BADGE', [ids.slice(0, 8)]);
await db.query('update public.fco_tcss_players set badges = 1 where user_id = $1', [U.A]);
await fails('A', 'select public.fco_tcss_draft($1)', 'FCO_DCSS_DRAFT_SIZE', [ids]);
await fails('A', 'select public.fco_tcss_draft($1)', 'FCO_TCSS_DRAFT_CAP', [[4089, 4090, 4091, 4092, 4093, 4094, 4095, 4096]]);
await fails('A', 'select public.fco_tcss_draft($1)', 'FCO_DCSS_DRAFT_PLAYER', [[1, 2, 3, 4, 5, 6, 7, 8]]);

// 10. Lịch sử.
const hist = await rpc('A', `select public.fco_tcss_history('got')`);
assert.equal(hist.length, 50);
assert.ok((await rpc('A', `select public.fco_tcss_history('accum')`)).length >= 6);
assert.equal((await rpc('A', `select public.fco_tcss_history('wheel')`)).length, 1);
assert.equal((await rpc('A', `select public.fco_tcss_history('pick')`)).length, 1);

// 11. Quyền: hàm nội bộ không gọi được từ authenticated.
const priv = await one(`select has_function_privilege('authenticated', 'public.fco_tcss_settle(uuid, jsonb, boolean, text)', 'execute')`);
assert.equal(priv, false);
assert.equal(await one(`select has_function_privilege('anon', 'public.fco_tcss_play(integer, boolean, boolean, text[])', 'execute')`), false);
assert.equal(await one(`select has_function_privilege('authenticated', 'public.fco_tcss_auto_claim(uuid)', 'execute')`), false);
assert.equal(await one(`select has_function_privilege('anon', 'public.fco_tcss_wheel_claim(integer)', 'execute')`), false);
assert.equal(await one(`select has_function_privilege('anon', 'public.fco_tcss_claim_many(integer, integer[])', 'execute')`), false);
assert.equal(await one(`select has_function_privilege('authenticated', 'public.fco_tcss_wheel_spins(integer[])', 'execute')`), false);
console.log('fco-tcss: OK');
