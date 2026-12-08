// Giải đấu Penalty loại trực tiếp (202612070003_fco_pk_cup.sql) trên PGlite, áp mọi migration của dự án theo thứ tự.
// Chạy: node fco-pk-cup.pglite.mjs <thư mục dự án>  (từ thư mục có @electric-sql/pglite, ví dụ D:\FCOvv-tmp\pg)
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
// Kiểm tra luật gốc của 202612070003 (4 / 8 / 16 / 32 đội); file chỉ còn 8 đội (202612080001) chạy ở cuối.
for (const f of readdirSync(dir).filter(f => f.endsWith('.sql') && f <= '202612070003_fco_pk_cup.sql').sort()) {
  let text = readFileSync(`${dir}/${f}`, 'utf8');
  if (f.startsWith('202611220004')) text = text.replace(/if n > 0 then raise exception/, 'if false then raise exception');
  if (f.startsWith('20261122000')) text = text.replace(/do \$\$\nbegin\n  if \(select count\(\*\) from public\.fco_cat_packs[\s\S]*?end \$\$;\n/, '');
  try { await db.exec(text); } catch (e) { errs.push(f + ': ' + e.message.slice(0, 160)); try { await db.exec('rollback'); } catch {} }
}
assert.ok(!errs.some(x => x.startsWith('20261207000')), 'migration giải đấu lỗi: ' + errs.join(' | '));
console.log('migrations áp xong, migration khác lỗi (bỏ qua):', errs.length);

const one = async (sql, params) => Object.values((await db.query(sql, params)).rows[0])[0];
const users = {};
for (const [k, n] of [['A', 1], ['B', 2], ['C', 3], ['D', 4], ['E', 5], ['S', 6]]) {
  users[k] = `00000000-0000-0000-0000-0000000000c${n}`;
  await db.query(`insert into auth.users(id, email) values ($1, $2)`, [users[k], `cuptester${n}@gmail.com`]);
  await db.query(`insert into public.fco_wallets(user_id) values ($1) on conflict do nothing`, [users[k]]);
}
await db.query('insert into public.fco_admins(user_id) values ($1)', [users.E]);
await db.query('insert into public.fco_sub_accounts(user_id) values ($1)', [users.S]);
const as = async k => db.query(`select set_config('test.uid', $1, false)`, [users[k]]);
const rpc = async (k, sql, params = []) => { await as(k); return one(sql, params); };
const fc = async k => Number(await one('select fc from public.fco_wallets where user_id = $1', [users[k]]));
const nameOf = Object.fromEntries(Object.entries(users).map(([k, v]) => [v, k]));

// Chưa mở đối kháng: người thường không tạo được giải.
await assert.rejects(rpc('A', 'select public.fco_pk_cup_create(4)'), /FCO_PVP_CLOSED/);
await rpc('E', 'select public.fco_admin_pvp_open(true)');

// Đá hết một trận giải: mỗi lượt người chưa chốt thì chốt (người sút: sút thường lực 0,7 hướng phải; thủ môn: đổ trái).
const playMatch = async (mid, only = null) => {
  for (let guard = 0; guard < 80; guard++) {
    const m = (await db.query('select * from public.fco_pvp_matches where id = $1', [mid])).rows[0];
    if (m.status !== 'playing') return m;
    let moved = false;
    for (const [side, uid] of [[1, m.p1], [2, m.p2]]) {
      if (!uid || m[`bot${side}`] || m[`pick${side}`]) continue;
      const k = nameOf[uid]; if (only && !only.includes(k)) continue;
      const shooting = (await one('select public.fco_pvp_shooter($1, $2)', [mid, m.round])) === side;
      await rpc(k, 'select public.fco_pvp_pick($1, $2, $3::jsonb, $4::jsonb)', [mid, m.round,
        shooting ? JSON.stringify({ kind: 'normal', power: .7, x: .8 }) : null, shooting ? null : JSON.stringify({ pos: 0, dive: 'left', dt: 0 })]);
      moved = true;
    }
    if (!moved) throw new Error('trận kẹt ' + mid);
  }
  throw new Error('trận quá dài ' + mid);
};
const cupRow = id => db.query('select * from public.fco_pk_cups where id = $1', [id]).then(r => r.rows[0]);
const games = id => db.query('select * from public.fco_pk_cup_games where cup_id = $1 order by round, idx', [id]).then(r => r.rows);
// Đá hết mọi trận đang diễn ra của giải cho tới khi giải xong.
const playCup = async id => {
  for (let guard = 0; guard < 40; guard++) {
    const c = await cupRow(id);
    if (c.status !== 'playing') return c;
    const live = (await db.query(`select m.id from public.fco_pk_cup_games g join public.fco_pvp_matches m on m.id = g.match_id
      where g.cup_id = $1 and m.status = 'playing'`, [id])).rows;
    assert.ok(live.length > 0, 'giải đang đá phải có trận đang diễn ra');
    for (const { id: mid } of live) await playMatch(Number(mid));
  }
  throw new Error('giải không kết thúc');
};

// 1. Tạo giải 4 đội, mời bằng mã.
await assert.rejects(rpc('A', 'select public.fco_pk_cup_create(6)'), /FCO_CUP_BAD_SIZE/);
let cup = await rpc('A', 'select public.fco_pk_cup_create(4)');
assert.equal(cup.status, 'open'); assert.equal(cup.size, 4); assert.equal(cup.isHost, true); assert.match(cup.code, /^[A-Z0-9]{6}$/);
assert.equal(cup.players.length, 1); assert.equal(cup.rounds, 2);
await assert.rejects(rpc('A', 'select public.fco_pk_cup_create(8)'), /FCO_CUP_BUSY/, 'một giải một lúc');
await assert.rejects(rpc('A', 'select public.fco_pvp_find()'), /FCO_CUP_BUSY/, 'đang ở giải thì không ghép đối kháng');
await assert.rejects(rpc('B', 'select public.fco_pk_cup_join($1)', ['ZZZZZZ']), /FCO_CUP_NOT_FOUND/);
let jb = await rpc('B', 'select public.fco_pk_cup_join($1)', [cup.code.toLowerCase()]);
assert.equal(jb.players.length, 2); assert.equal(jb.isHost, false); assert.equal(jb.code, cup.code, 'người vào thấy mã để mời tiếp');
assert.equal((await rpc('B', 'select public.fco_pk_cup_join($1)', [cup.code])).players.length, 2, 'vào lại không nhân đôi');
await assert.rejects(rpc('B', 'select public.fco_pk_cup_start($1)', [cup.id]), /FCO_CUP_NOT_FOUND/, 'chỉ chủ giải bắt đầu');
// C vào rồi rời (trước khi bắt đầu).
await rpc('C', 'select public.fco_pk_cup_join($1)', [cup.code]);
assert.equal((await rpc('C', 'select public.fco_pk_cup_leave($1)', [cup.id])).players.length, 2);
assert.equal(await rpc('C', 'select public.fco_pk_cup_current()'), null, 'rời rồi thì không còn giải');
assert.equal((await rpc('B', 'select public.fco_pk_cup_current()')).id, cup.id, 'B thấy giải hiện tại');

// 2. Bắt đầu: 2 người + 2 máy, vòng 1 hai trận, máy gặp máy mô phỏng ngay.
cup = await rpc('A', 'select public.fco_pk_cup_start($1)', [cup.id]);
assert.equal(cup.status, 'playing'); assert.equal(cup.code, null, 'bắt đầu rồi thì mã hết hiệu lực');
assert.equal(cup.players.length, 4); assert.equal(cup.players.filter(p => p.bot).length, 2);
assert.deepEqual(cup.players.map(p => p.slot).sort(), [0, 1, 2, 3]);
await assert.rejects(rpc('B', 'select public.fco_pk_cup_leave($1)', [cup.id]), /FCO_CUP_STARTED/);
let gs = await games(cup.id);
assert.ok(gs.filter(g => g.round === 1).length === 2, 'vòng 1: 2 trận');
for (const g of gs.filter(g => g.round === 1 && g.match_id === null)) assert.ok(g.winner_slot !== null, 'máy gặp máy có kết quả ngay');
const mineA = await rpc('A', 'select public.fco_pk_cup_state($1)', [cup.id]);
assert.ok(mineA.myMatch, 'A có trận để vào');
const viewA = await rpc('A', 'select public.fco_pvp_current()');
assert.equal(viewA.mode, 'cup'); assert.equal(viewA.cup, cup.id); assert.equal(viewA.status, 'playing');
if (viewA.opponent.bot) { assert.equal(viewA.opponent.name, 'Máy'); assert.equal(viewA.oppPicked, true, 'máy luôn sẵn sàng'); }
await playCup(cup.id);
let done = await cupRow(cup.id);
assert.equal(done.status, 'done'); assert.equal(Number(done.round), 2);
gs = await games(cup.id);
assert.equal(gs.length, 3, '4 đội: 2 trận vòng 1 + chung kết');
assert.ok(gs.every(g => g.winner_slot !== null));
const fin = gs.find(g => g.round === 2);
assert.equal(done.champion_slot, fin.winner_slot);
const outs = (await db.query('select * from public.fco_pk_cup_players where cup_id = $1', [cup.id])).rows;
assert.equal(outs.filter(p => p.out_round === null).length, 1, 'chỉ nhà vô địch không bị loại');
assert.equal(outs.find(p => p.out_round === null).slot, done.champion_slot);
const paid = Number(await one(`select coalesce(sum(delta), 0) from public.fco_fc_ledger where reason = 'pk_cup'`));
if (done.champion) {
  assert.equal(Number(done.prize), 500); assert.equal(paid, 500, 'người vô địch +500 FC');
  assert.equal(Number(await one(`select count(*) from public.fco_fc_ledger where reason = 'pk_cup' and user_id = $1`, [done.champion])), 1);
} else { assert.equal(Number(done.prize), 0); assert.equal(done.prize_note, 'bot'); assert.equal(paid, 0, 'máy vô địch: không ai nhận'); }
const sa = await rpc('A', 'select public.fco_pk_cup_state($1)', [cup.id]);
assert.equal(sa.status, 'done'); assert.equal(sa.active, false); assert.equal(sa.games.length, 3);
console.log('giải 4 đội xong, vô địch', done.champion ? nameOf[done.champion] : 'máy', 'tỉ số chung kết', fin.score_a, '-', fin.score_b);

// 3. Vắng mặt: máy đá thay, hai bên là máy thì đá nốt ngay; người vắng thắng vẫn đi tiếp.
let c2 = await rpc('C', 'select public.fco_pk_cup_create(32)');
c2 = await rpc('C', 'select public.fco_pk_cup_start($1)', [c2.id]);
gs = await games(c2.id);
assert.equal(gs.filter(g => g.round === 1).length, 16);
assert.equal(gs.filter(g => g.round === 1 && g.match_id !== null).length, 1, '32 đội 1 người: chỉ 1 trận có người, 15 trận máy gặp máy');
assert.equal(Number((await cupRow(c2.id)).round), 1, 'vòng 1 chờ trận có người');
for (let guard = 0; guard < 10 && (await cupRow(c2.id)).status === 'playing'; guard++) {
  await db.query(`update public.fco_pvp_matches set p1_seen = now() - interval '2 minutes' where cup_id = $1 and status = 'playing'`, [c2.id]);
  await db.query('select public.fco_pk_cup_drive($1)', [c2.id]);
}
const c2done = await cupRow(c2.id);
assert.equal(c2done.status, 'done', 'vắng mặt cả giải: máy đá thay tới hết');
assert.equal((await games(c2.id)).length, 31);
const awayM = (await db.query(`select * from public.fco_pvp_matches where cup_id = $1`, [c2.id])).rows;
assert.ok(awayM.every(m => m.bot1 && m.bot2 && m.status === 'done'), 'trận của C đều do máy đá thay');
assert.ok(awayM[0].rounds.every(r => r.bot.shot || r.bot.dive), 'mỗi quả có máy');
if (c2done.champion) assert.equal(c2done.prize_note, 'away', 'máy đá thay ở chung kết: không nhận 500 FC');

// 4. Rời trận giải = thua; trận người gặp máy.
let c3 = await rpc('D', 'select public.fco_pk_cup_create(4)');
c3 = await rpc('D', 'select public.fco_pk_cup_start($1)', [c3.id]);
const md = await rpc('D', 'select public.fco_pvp_current()');
assert.equal(md.opponent.bot, true);
const left = await rpc('D', 'select public.fco_pvp_leave($1)', [md.id]);
assert.equal(left.winner, 'opp', 'rời = thua (máy thắng)');
const c3done = await cupRow(c3.id);
assert.equal(c3done.status, 'done', 'D bị loại, phần còn lại máy gặp máy');
assert.equal(c3done.champion, null); assert.equal(c3done.prize_note, 'bot');
assert.equal(await rpc('D', 'select public.fco_pk_cup_current()').then(x => x.active), false);
const free = await rpc('D', 'select public.fco_pvp_find()');
assert.equal(free.status, 'waiting', 'bị loại thì đá đối kháng được'); await rpc('D', 'select public.fco_pvp_leave($1)', [free.id]);

// 5. Trả quà: 1 lần / ngày, acc phụ không nhận, chỉ một lần mỗi giải.
const fakeCup = async (k, size = 4) => {
  const id = Number(await one(`insert into public.fco_pk_cups(host, size, status, round, champion, champion_slot, finished_at) values ($1, $2, 'done', 2, $1, 0, now()) returning id`, [users[k], size]));
  await db.query(`insert into public.fco_pk_cup_games(cup_id, round, idx, slot_a, slot_b, winner_slot) values ($1, 2, 0, 0, 1, 0)`, [id]);
  await db.query('select public.fco_pk_cup_pay($1)', [id]);
  return cupRow(id);
};
const b0 = await fc('B');
const p1 = await fakeCup('B');
if (Number(await one(`select count(*) from public.fco_pk_cups where champion = $1 and prize > 0 and id <> $2`, [users.B, p1.id])) === 0) {
  assert.equal(Number(p1.prize), 500); assert.equal(await fc('B'), b0 + 500);
  const p2 = await fakeCup('B');
  assert.equal(p2.prize_note, 'daily', 'mỗi ngày nhận 1 lần'); assert.equal(await fc('B'), b0 + 500);
}
const ps = await fakeCup('S');
assert.equal(ps.prize_note, 'sub', 'acc phụ không nhận');
assert.equal(await one(`select count(*)::integer from public.fco_fc_ledger where user_id = $1`, [users.S]), 0);

// 6. Hoà quá 30 quả: bốc thăm bên thắng (trận giải luôn có người đi tiếp).
const draws = [];
for (let i = 0; i < 20; i++) draws.push((await one('select public.fco_pk_cup_sim()'))[0]);
assert.ok(draws.every(x => x === 1 || x === 2));

// 7. Quyền: hàm nội bộ không gọi được từ game, hàm người chơi chỉ cho tài khoản đăng nhập.
for (const fn of ['fco_pk_cup_pay(bigint)', 'fco_pk_cup_advance(bigint)', 'fco_pk_cup_make_game(bigint, integer, integer, integer, integer)', 'fco_pk_cup_sim()',
  'fco_pk_cup_drive(bigint)', 'fco_pvp_finish(bigint, uuid, text)', 'fco_pvp_resolve(bigint)', 'fco_pvp_tick(bigint)'])
  assert.equal(await one(`select has_function_privilege('authenticated', 'public.${fn}', 'execute')`), false, fn);
for (const fn of ['fco_pk_cup_current()', 'fco_pk_cup_create(integer)', 'fco_pk_cup_join(text)', 'fco_pk_cup_leave(bigint)', 'fco_pk_cup_start(bigint)', 'fco_pk_cup_state(bigint)']) {
  assert.equal(await one(`select has_function_privilege('authenticated', 'public.${fn}', 'execute')`), true, fn);
  assert.equal(await one(`select has_function_privilege('anon', 'public.${fn}', 'execute')`), false, fn);
}
await assert.rejects(rpc('C', 'select public.fco_pk_cup_state($1)', [cup.id]), /FCO_CUP_NOT_FOUND/, 'không ở giải thì không xem');

// 8. Đối kháng thường vẫn như cũ: ghép ngẫu nhiên tính điểm, rời = thua.
const ra = await rpc('A', 'select public.fco_pvp_find()'); const rb = await rpc('B', 'select public.fco_pvp_find()');
assert.equal(rb.id, ra.id); assert.equal(rb.mode, 'random');
const rl = await rpc('A', 'select public.fco_pvp_leave($1)', [ra.id]);
assert.equal(rl.winner, 'opp'); assert.ok(rl.delta < 0, 'ghép ngẫu nhiên vẫn tính điểm');
// 9. Chỉ còn 8 đội (202612080001_fco_pk_cup_8.sql, người dùng 2026-12-08): cỡ khác bị chặn, giải 8 đội tạo được.
await db.exec(readFileSync(`${dir}/202612080001_fco_pk_cup_8.sql`, 'utf8'));
users.F = '00000000-0000-0000-0000-0000000000c7';
await db.query(`insert into auth.users(id, email) values ($1, 'cuptester7@gmail.com')`, [users.F]);
await db.query(`insert into public.fco_wallets(user_id) values ($1) on conflict do nothing`, [users.F]);
for (const n of [4, 16, 32, 6]) await assert.rejects(rpc('F', `select public.fco_pk_cup_create(${n})`), /FCO_CUP_BAD_SIZE/, `cỡ ${n} bị chặn`);
const c8 = await rpc('F', 'select public.fco_pk_cup_create(8)');
assert.equal(c8.size, 8); assert.equal(c8.rounds, 3); assert.equal(c8.status, 'open');
assert.deepEqual(await one(`select public.fco_pk_cup_rules()->'sizes'`), [8]);
assert.equal(await one(`select has_function_privilege('authenticated', 'public.fco_pk_cup_create(integer)', 'execute')`), true);
assert.equal(await one(`select has_function_privilege('anon', 'public.fco_pk_cup_create(integer)', 'execute')`), false);
await db.exec(readFileSync(`${dir}/202612080001_fco_pk_cup_8.sql`, 'utf8'));
console.log('PASSED: giải đấu Penalty (gồm bản chỉ 8 đội)');
