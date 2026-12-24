// Sự kiện Thăng cấp đỉnh cao — máy chủ (202612240012_fco_tcdc.sql) trên PGlite, áp mọi migration tới file đó.
// Chạy: node fco-tcdc.pglite.mjs <thư mục dự án>  (từ thư mục có @electric-sql/pglite, ví dụ D:\FCOvv-tmp\pg)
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
for (const f of readdirSync(dir).filter(f => f.endsWith('.sql') && f <= '202612240012_fco_tcdc.sql').sort()) {
  let text = readFileSync(`${dir}/${f}`, 'utf8');
  if (f.startsWith('202611220004')) text = text.replace(/if n > 0 then raise exception/, 'if false then raise exception');
  if (f.startsWith('20261122000')) text = text.replace(/do \$\$\nbegin\n  if \(select count\(\*\) from public\.fco_cat_packs[\s\S]*?end \$\$;\n/, '');
  try { await db.exec(text); } catch (e) { errs.push(f + ': ' + e.message.slice(0, 200)); try { await db.exec('rollback'); } catch {} }
}
assert.ok(!errs.some(x => x.startsWith('202612240012')), errs.filter(x => x.startsWith('202612240012')).join(' | '));
await db.exec(readFileSync(`${dir}/202612240012_fco_tcdc.sql`, 'utf8')); // chạy lại được
console.log('migrations áp xong, migration khác lỗi (bỏ qua):', errs.length);

const one = async (sql, params) => Object.values((await db.query(sql, params)).rows[0])[0];
const U = { A: '00000000-0000-0000-0000-0000000000f1', B: '00000000-0000-0000-0000-0000000000f2', C: '00000000-0000-0000-0000-0000000000f3' };
for (const [k, id] of Object.entries(U)) {
  await db.query(`insert into auth.users(id, email) values ($1, $2)`, [id, `tcdctest${k.toLowerCase()}@gmail.com`]);
  await db.query(`insert into public.fco_wallets(user_id) values ($1) on conflict do nothing`, [id]);
  await db.query(`insert into public.fco_verified_accounts(user_id) values ($1) on conflict do nothing`, [id]);
  await db.query(`insert into public.fco_game_saves(user_id, revision, data) values ($1, 1, '{"version":"1","cards":[],"balance":0,"unopened":{},"inv":"1"}') on conflict (user_id) do nothing`, [id]);
  await db.query(`select public.fco_apply_fc($1, 100000, 'admin')`, [id]);
}
const as = k => db.query(`select set_config('test.uid', $1, false)`, [U[k]]);
const rpc = async (k, sql, params = []) => { await as(k); return one(sql, params); };
const fails = async (k, sql, code, params = []) => { await as(k); await assert.rejects(db.query(sql, params), e => e.message.includes(code), `phải lỗi ${code}: ${sql}`); };
const fc = async k => Number(await one('select fc from public.fco_wallets where user_id = $1', [U[k]]));
const st = async k => (await rpc(k, 'select public.fco_tcdc_state()')).state;
const bal = async k => Number(await one(`select (data->>'balance')::bigint from public.fco_game_saves where user_id = $1`, [U[k]]));


const set = (k, sql, params = []) => db.query(`update public.fco_tcdc_players set ${sql} where user_id = $1`, [U[k], ...params]);
const inbox = async k => await one(`select data->'unopened' from public.fco_game_saves where user_id = $1`, [U[k]]);
const fcOf = plays => plays.reduce((a, p) => a + (p.reward.fc ?? 0), 0);
const data = await one('select public.fco_tcdc_data()');
assert.deepEqual([data.ring.length, data.milestones.length, data.shop.length, data.gifts.length, data.daily.length], [8, 24, 16, 10, 8]);

// 1. Trạng thái đầu; không gọi được hàm nội bộ.
let s = await st('A');
assert.deepEqual([s.points, s.level, s.free, s.badges, s.open, s.dayPaid], [0, 1, 0, 0, true, false]);
await db.exec('set role authenticated');
for (const q of [`select public.fco_tcdc_give('${U.A}', '[{"fc":1000000}]', 'x', null, null)`, `select public.fco_tcdc_settle('${U.A}', '[]', false, 'x')`, 'select * from public.fco_tcdc_players', 'select public.fco_tcdc_data()'])
  await assert.rejects(db.query(q), /permission denied/, q);
await db.exec('reset role');

// 2. Giá: lượt trả phí đầu 10 FC, sau đó 20 / 1.800; quà FC, BP vào đúng.
let r = await rpc('A', 'select public.fco_tcdc_play(1)');
assert.equal(r.paid, 10); assert.equal(r.plays.length, 1); assert.equal(r.state.ms['1'], 1, 'mốc 1 tự nhận sau lượt trả phí'); assert.equal(r.state.dayPaid, true);
r = await rpc('A', 'select public.fco_tcdc_play(1)'); assert.equal(r.paid, 20);
let before = await fc('A'), bp0 = await bal('A');
r = await rpc('A', 'select public.fco_tcdc_play(100)');
assert.equal(r.paid, 1800); assert.equal(await fc('A'), before - 1800 + fcOf(r.plays));
const autoBp = [...r.stages, ...r.auto].flatMap(x => x.rewards).reduce((a, x) => a + (x.bp ?? 0), 0);
assert.equal(await bal('A'), bp0 + r.plays.reduce((a, p) => a + (p.reward.bp ?? 0), 0) + autoBp, 'BP phát đúng số trên ảnh');
// Mỗi lượt dùng bàn của cấp hiện tại; lên cấp giữa chừng thì đổi bàn.
let pts = r.state.points - r.points;
for (const p of r.plays) { assert.equal(p.lv, data.levels.filter(x => x <= pts).length); if (p.slot >= 0) { assert.deepEqual(p.reward, data.ring[p.lv - 1][p.slot].reward); assert.equal(p.points, data.ring[p.lv - 1][p.slot].points); } pts += p.points; }
assert.equal(pts, r.state.points); assert.ok(r.state.level >= 4, '≥ 100 điểm');
assert.equal((await one('select stage from public.fco_tcdc_players where user_id = $1', [U.A])), r.state.level, 'quà lên cấp trao đủ');
assert.deepEqual([10, 25, 50, 75].map(m => r.state.ms[m]), [1, 1, 1, 1]); assert.equal(r.state.ms['100'], undefined);
for (const q of ['3', '0', '-1', 'null', '101, true']) await fails('A', `select public.fco_tcdc_play(${q})`, 'FCO_BAD_COUNT');

// 3. Vòng quay đặc biệt: 102 lượt → 10 mốc, 11 lượt quay.
await fails('A', 'select public.fco_tcdc_wheel(1)', 'FCO_TCSS_NO_SPIN');
r = await rpc('A', 'select public.fco_tcdc_wheel_claim(10)'); assert.equal(r.state.wheel.earned, 2);
await fails('A', 'select public.fco_tcdc_wheel_claim(10)', 'FCO_TCSS_WHEEL_CLAIMED');
await fails('B', 'select public.fco_tcdc_wheel_claim(1)', 'FCO_TCSS_WHEEL_LOCKED');
r = await rpc('A', 'select public.fco_tcdc_wheel_claim()'); assert.equal(r.goals.length, 9); assert.equal(r.state.wheel.earned, 11);
r = await rpc('A', 'select public.fco_tcdc_wheel(11)'); assert.equal(r.slots.length, 11);
r.slots.forEach((k, i) => assert.deepEqual(r.rewards[i], data.gifts[k]));
await fails('A', 'select public.fco_tcdc_wheel(1)', 'FCO_TCSS_NO_SPIN');

// 4. Quà mốc chọn 1 trong 3 lặp mỗi vòng 1.300 điểm; Shop đổi lặp lại, dùng chung lượt vòng.
await set('A', `points = 9100, stage = 8, ms = '{"1":1,"10":7,"25":7,"50":7,"75":7}'`);
const box = await inbox('A');
r = await rpc('A', 'select public.fco_tcdc_claim(100, $1)', [[0, 0, 2]]); assert.equal(r.state.ms['100'], 3);
assert.equal((r.save.data ?? r.save).unopened?.['tdm-100-1'] ?? (await inbox('A'))['tdm-100-1'], (box['tdm-100-1'] ?? 0) + 2);
await fails('A', 'select public.fco_tcdc_claim(100, $1)', 'FCO_TCSS_MS_NONE', [[0, 0, 0, 0, 0]]);   // 9.100 điểm: mốc 100 có 7 lượt
await fails('A', 'select public.fco_tcdc_claim(100, $1)', 'FCO_TCSS_BAD_MS', [[3]]);
await fails('A', 'select public.fco_tcdc_claim(1, $1)', 'FCO_TCSS_MS_NONE', [[0]]);
r = await rpc('A', 'select public.fco_tcdc_claim(200, $1)', [[1, 1]]); assert.equal(r.state.cards.chance, 2);
r = await rpc('A', 'select public.fco_tcdc_claim(500, $1)', [[0]]); assert.equal(r.state.cards.luck, 1);
await fails('A', 'select public.fco_tcdc_shop(7)', 'FCO_TCSS_SHOP_LOCKED');
await fails('A', 'select public.fco_tcdc_shop(16)', 'FCO_TCSS_BAD_MS'); await fails('A', 'select public.fco_tcdc_shop(-1)', 'FCO_TCSS_BAD_MS');
r = await rpc('A', 'select public.fco_tcdc_shop(6)'); assert.equal(r.state.badges, 1); assert.equal(r.state.shop['6'], 1);
await fails('A', 'select public.fco_tcdc_shop(6)', 'FCO_TCSS_SHOP_LOCKED');
for (let i = 0; i < 6; i++) r = await rpc('A', 'select public.fco_tcdc_shop(0)');
assert.equal(r.state.shop['0'], 6);
await fails('A', 'select public.fco_tcdc_shop(0)', 'FCO_TCSS_MS_NONE'); // 7 vòng đã dùng hết

// 5. Thẻ cơ hội: 2 bộ, chọn 1; Thẻ khí vận: không ra ô đã loại.
r = await rpc('A', 'select public.fco_tcdc_play(10, false, true)');
assert.deepEqual(r.pending.sets.map(x => x.length), [10, 10]); assert.equal(r.state.points, 9100); assert.equal(r.state.cards.chance, 1);
await fails('A', 'select public.fco_tcdc_play(1)', 'FCO_TCSS_PENDING'); await fails('A', 'select public.fco_tcdc_choose(2)', 'FCO_BAD_COUNT');
const pend = r.pending;
r = await rpc('A', 'select public.fco_tcdc_choose(1)');
assert.deepEqual(r.plays.map(p => p.slot), pend.sets[1].map(p => p.slot)); assert.equal(r.state.pending, null); assert.equal(r.state.points, 9100 + r.points);
await fails('A', 'select public.fco_tcdc_choose(0)', 'FCO_TCSS_NO_PENDING');
await fails('A', 'select public.fco_tcdc_play(1, false, false, 8)', 'FCO_TCDC_BAD_LUCK');
r = await rpc('A', 'select public.fco_tcdc_play(100, false, false, 6)'); assert.ok(r.plays.every(p => p.slot !== 6)); assert.equal(r.state.cards.luck, 0);
await fails('A', 'select public.fco_tcdc_play(1, false, false, 6)', 'FCO_TCSS_NO_CARD');

// 6. Lượt miễn phí: nhận nhiệm vụ rồi thắng GLXH → +1, mỗi ngày 1 lần; không tính lượt trả phí.
const match = (k, gf, ga) => db.query(`insert into public.fco_ranked_matches(user_id, opponent, goals_for, goals_against, delta, points) values ($1, 'Đội máy', $2, $3, 0, 1000)`, [U[k], gf, ga]);
await match('B', 2, 0); assert.equal((await st('B')).free, 0, 'chưa nhận nhiệm vụ');
r = await rpc('B', 'select public.fco_tcdc_mission()'); assert.deepEqual(r.state.mission, { accepted: true, done: false });
await match('B', 0, 1); assert.equal((await st('B')).free, 0);
await match('B', 3, 1); s = await st('B'); assert.equal(s.free, 1); assert.equal(s.mission.done, true);
await match('B', 3, 1); assert.equal((await st('B')).free, 1);
before = await fc('B'); r = await rpc('B', 'select public.fco_tcdc_play(1, true)');
assert.equal(await fc('B'), before + fcOf(r.plays)); assert.deepEqual([r.state.free, r.state.paidPlays, r.state.ms['1']], [0, 0, undefined]);
await fails('B', 'select public.fco_tcdc_play(1, true)', 'FCO_TCSS_NO_FREE');

// 7. Quà hằng ngày: chỉ ngày có lượt trả phí, cấp cao nhất của ngày đó, trao 1 lần khi sang ngày.
await set('B', `day = public.fco_today() - 1`); r = await rpc('B', 'select public.fco_tcdc_state()'); assert.equal(r.daily, undefined, 'chỉ chơi miễn phí: không có quà ngày');
await rpc('B', 'select public.fco_tcdc_play(1)'); assert.equal((await rpc('B', 'select public.fco_tcdc_state()')).daily, undefined, 'chưa hết ngày');
await set('B', `day = public.fco_today() - 1, day_level = 5`);
r = await rpc('B', 'select public.fco_tcdc_state()'); assert.equal(r.daily.daily, 5); assert.deepEqual(r.daily.rewards, [{ pack: 'phieu-thue-40', count: 1 }]); assert.ok(r.save && r.wallet);
assert.equal((await inbox('B'))['phieu-thue-40'], 1);
r = await rpc('B', 'select public.fco_tcdc_state()'); assert.equal(r.daily, undefined); assert.equal(r.state.dayPaid, false);
await rpc('B', 'select public.fco_tcdc_play(1)'); await set('B', `day = public.fco_today() - 1, day_level = 1`);
r = await rpc('B', 'select public.fco_tcdc_play(1)'); assert.equal(r.daily.daily, 1); assert.equal((await inbox('B'))['phieu-thue-20'], 1, 'quà ngày + quà lượt cùng lệnh'); assert.equal(r.state.dayPaid, true);

// 8. Jackpot: ép tỷ lệ 100 % để kiểm trả quỹ; đặc biệt 1 lần / ngày, mini 2 lần / 24 giờ; acc phụ không trúng.
await db.exec(`create table t_rules as select public.fco_tcdc_rules() r; create or replace function public.fco_tcdc_rules() returns jsonb language sql stable set search_path = '' as $$ select jsonb_set(jsonb_set(r, '{jackpot,special}', '1'), '{jackpot,mini}', '1') from public.t_rules $$;`);
await db.query('update public.fco_jackpot set pot = 50000 where id = 1'); before = await fc('C');
r = await rpc('C', 'select public.fco_tcdc_play(1)');
assert.equal(r.plays[0].jackpot, 'special'); assert.equal(r.plays[0].points, 30); assert.equal(r.plays[0].reward.fc, 50001); assert.equal(await fc('C'), before - 10 + 50001);
assert.deepEqual([r.state.level, r.stages.length], [2, 1], '30 điểm → cấp 2, 1 quà lên cấp');
await db.query('update public.fco_jackpot set pot = 50000 where id = 1');
r = await rpc('C', 'select public.fco_tcdc_play(10)');
assert.deepEqual(r.plays.map(p => p.jackpot ?? '-').filter(x => x !== '-'), ['mini']); assert.equal(r.plays[0].reward.fc, 5000);
await db.query('update public.fco_jackpot set pot = 50000 where id = 1');
r = await rpc('C', 'select public.fco_tcdc_play(10)'); assert.equal(r.plays.filter(p => p.jackpot).length, 1);
await db.query('update public.fco_jackpot set pot = 50000 where id = 1');
r = await rpc('C', 'select public.fco_tcdc_play(10)'); assert.equal(r.plays.filter(p => p.jackpot).length, 0, 'mini tối đa 2 lần / 24 giờ');
await db.exec(`update public.t_rules set r = jsonb_set(r, '{endsAt}', '"2026-01-01T00:00:00+07:00"') where true`);
await fails('C', 'select public.fco_tcdc_play(1)', 'FCO_EVENT_CLOSED'); await fails('C', 'select public.fco_tcdc_mission()', 'FCO_EVENT_CLOSED');
await db.exec(readFileSync(`${dir}/202612240012_fco_tcdc.sql`, 'utf8'));

// 9. Tuyển chọn: thiếu Huy Hiệu, sai số người, ngoài danh sách, vượt trần, đúng → 1 thẻ.
await db.query(`create or replace function public.fco_inv_price(p_player integer, p_level integer, p_at timestamptz default now()) returns bigint language sql stable set search_path = '' as $$ select case when p_player = 1 then 299000000 when p_player = 4106 then 900000000 else 1000000 end::bigint $$`);
const ids = [4106, 893, 894, 895, 896, 897, 898, 899, 900, 901];
await fails('C', 'select public.fco_tcdc_draft($1)', 'FCO_TCDC_NO_BADGE', [ids]);
await fails('A', 'select public.fco_tcdc_draft($1)', 'FCO_DCSS_DRAFT_SIZE', [ids.slice(1)]);
await fails('A', 'select public.fco_tcdc_draft($1)', 'FCO_DCSS_DRAFT_SIZE', [[893, ...ids.slice(1)]]);
await fails('A', 'select public.fco_tcdc_draft($1)', 'FCO_DCSS_DRAFT_PLAYER', [[4836, ...ids.slice(1)]]);
await fails('A', 'select public.fco_tcdc_draft($1)', 'FCO_TCDC_DRAFT_CAP', [[1, ...ids.slice(1)]]);
r = await rpc('A', 'select public.fco_tcdc_draft($1)', [ids]);
assert.ok(ids.includes(r.playerId)); assert.equal(r.level, r.playerId === 4106 ? 1 : 8); assert.equal(r.total, 9000000); assert.equal(r.chances.length, 10); assert.ok(Math.abs(r.chances.reduce((a, c) => a + c.chance, 0) - 1) < 1e-4);
assert.deepEqual([r.state.badges, r.state.draftOpened], [0, 1]);
assert.ok((await one(`select data->'cards' from public.fco_game_saves where user_id = $1`, [U.A])).some(c => c.playerId === r.playerId));

// 10. Lịch sử.
for (const k of ['got', 'accum', 'pick', 'wheel']) assert.ok((await rpc('A', 'select public.fco_tcdc_history($1)', [k])).length > 0, k);
assert.ok((await one(`select count(*)::int from public.fco_tcdc_log where user_id = $1 and kind = 'got'`, [U.A])) <= 300);

// 11. Tỷ lệ: 40.000 lượt ở cấp 1 → điểm TB ≈ 1,96 + ô FC.
const sim = (await db.query(`select (public.fco_tcdc_roll(4000, 2500, null, '{"pot":0,"sub":true,"sp":false,"mini":false}')->>'points')::int p from generate_series(1, 5)`)).rows.reduce((a, x) => a + x.p, 0) / 20000;
console.log('điểm trung bình mỗi lượt', sim.toFixed(3)); assert.ok(sim > 1.85 && sim < 2.1);
console.log('OK tcdc');
