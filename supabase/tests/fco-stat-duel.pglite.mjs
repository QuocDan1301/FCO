// BXH Đấu trí chỉ số (202701020005_fco_stat_duel_board.sql + 202701020006_fco_stat_duel_speed.sql) trên PGlite: node fco-stat-duel.pglite.mjs <thư mục dự án> [dữ liệu thật.json]
// dữ liệu thật.json = { players: catalogPlayers(), duel: duelCatalog() }; không có thì dùng 40 mùa giả.
import { PGlite } from '@electric-sql/pglite';
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto';
import { readFileSync, readdirSync } from 'node:fs';
import assert from 'node:assert/strict';

const root = process.argv[2], DATA = process.argv[3];
const TARGET = '202701020005_fco_stat_duel_board.sql';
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
const dir = `${root}/supabase/migrations`, one = async (sql, p) => Object.values((await db.query(sql, p)).rows[0])[0];
const errs = [];
const run = async (f, patch = t => t) => {
  let text = patch(readFileSync(`${dir}/${f}`, 'utf8'));
  if (f.startsWith('202611220004')) text = text.replace(/if n > 0 then raise exception/, 'if false then raise exception');
  if (f.startsWith('20261122000')) text = text.replace(/do \$\$\nbegin\n  if \(select count\(\*\) from public\.fco_cat_packs[\s\S]*?end \$\$;\n/, '');
  try { await db.exec(text); } catch (e) { errs.push(f + ': ' + e.message.slice(0, 200)); try { await db.exec('rollback'); } catch {} }
};
for (const f of readdirSync(dir).filter(f => f.endsWith('.sql') && f < TARGET).sort()) await run(f);
// Máy chủ thật: thân các hàm dán từ Windows có CRLF.
for (const fn of ['fco_rank_round_tick()', 'fco_rank_prize(integer,text,integer,uuid,integer,integer)', 'fco_reset_boards(uuid, timestamptz)'])
  await db.exec((await one(`select pg_get_functiondef('public.${fn}'::regprocedure)`)).replace(/\r?\n/g, '\r\n'));
await run(TARGET); await run(TARGET);  // chạy lại được
const SPEED = '202701020006_fco_stat_duel_speed.sql'; await run(SPEED); await run(SPEED);
assert.ok(!errs.some(x => x.startsWith(TARGET) || x.startsWith(SPEED)), errs.join(' | '));
await db.query('select public.fco_rank_round_tick()');

const as = id => db.query("select set_config('test.uid', $1, false)", [id ?? '']);
const ids = Array.from({ length: 9 }, (_, i) => `00000000-0000-0000-0000-${String(i + 1).padStart(12, '0')}`);
for (const [i, id] of ids.entries()) {
  await db.query('insert into auth.users(id, email) values ($1, $2)', [id, `duelxx${i}@gmail.com`]);
  await db.query('insert into public.fco_wallets(user_id) values ($1) on conflict do nothing', [id]);
  await db.query('insert into public.fco_verified_accounts(user_id) values ($1) on conflict do nothing', [id]);
}
// ----- dữ liệu thẻ -----
await as(ids[0]);
await assert.rejects(db.query('select public.fco_duel_start()'), /FCO_DUEL_NO_CARDS/, 'chưa đồng bộ');
let data;
if (DATA) data = JSON.parse(readFileSync(DATA, 'utf8'));
else {
  data = { players: [], duel: [] };
  for (let t = 0; t < 40; t++) for (let k = 0; k < 5; k++) {
    const id = t * 10 + k + 1, gk = k === 4, base = 100 + (t * 7 + k * 3) % 25;
    data.players.push([id, `Cầu thủ ${id}`, Array.from({ length: 16 }, (_, l) => base + l * 2)]);
    data.duel.push([id, `mua${t}`, Array.from({ length: gk ? 5 : 22 }, (_, j) => (id * 13 + j * 17) % 31 - 15)]);
  }
}
for (const p of data.players) await db.query('insert into public.fco_cat_players(id, name, ovrs, prices, fixed, insurance) values ($1, $2, $3, $4, false, 0) on conflict do nothing', [p[0], p[1], p[2], p[2].map(() => 1)]);
await assert.rejects(db.query("select public.fco_admin_duel_cards('[]')"), /FCO_|ADMIN/i, 'người chơi không gửi được');
await db.exec("create or replace function public.fco_require_catalog_writer() returns uuid language sql as $$ select null::uuid $$");
const sent = () => one('select public.fco_admin_duel_cards($1)', [JSON.stringify(data.duel)]);
assert.equal(await sent(), data.duel.length); assert.equal(await sent(), 0, 'gửi lại y hệt thì không ghi');

// ----- đề -----
const card = new Map(data.duel.map(d => [d[0], d])), player = new Map(data.players.map(p => [p[0], p]));
let slow = 0, left = 0, close = 0;
const N = 40;
for (let i = 0; i < N; i++) {
  const t0 = performance.now(), rounds = await one('select public.fco_duel_rounds()'); slow = Math.max(slow, performance.now() - t0);
  assert.equal(rounds.length, 10);
  const all = rounds.flatMap(r => [r.a, r.b]);
  assert.equal(new Set(all).size, 20); assert.equal(new Set(all.map(x => card.get(x)[1])).size, 20); assert.equal(new Set(all.map(x => player.get(x)[1])).size, 20);
  assert.equal(new Set(rounds.map(r => r.s)).size, 10);
  const gk = rounds.map(r => card.get(r.a)[2].length === 5); assert.equal(gk.filter(Boolean).length, 1); assert.ok([4, 5, 6].includes(gk.indexOf(true)));
  for (const [n, r] of rounds.entries()) {
    const names = await one('select public.fco_duel_names($1)', [gk[n]]), j = names.indexOf(r.s);
    for (const [id, level, v] of [[r.a, r.la, r.va], [r.b, r.lb, r.vb]]) assert.equal(v, Math.max(1, player.get(id)[2][level - 1] + card.get(id)[2][j]));
    assert.notEqual(r.la, r.lb); assert.equal(card.get(r.b)[2].length === 5, gk[n]);
    const gap = Math.abs(r.va - r.vb), [lo, hi] = gk[n] ? [1, 12] : n < 3 ? [6, 17] : n < 7 ? [3, 8] : [1, 3]; assert.ok(gap >= lo && gap <= hi, `${n}: ${gap}`);
    left += r.va > r.vb; close += Math.abs(player.get(r.a)[2][r.la - 1] - player.get(r.b)[2][r.lb - 1]) <= 8;
  }
}
assert.ok(left > N * 10 * .38 && left < N * 10 * .62, `bên trái đúng ${left}/${N * 10}`);

// ----- chơi -----
// Chơi một ván: right = số lượt chọn đúng (đầu ván), took = giây mỗi lượt, boost = lượt bật nhân đôi.
const play = async (id, right, took = 1, boost = -1) => {
  await as(id); await db.query("update public.fco_duel_runs set started_at = now() - interval '1 minute'");
  const s = await one('select public.fco_duel_start()'); let out;
  assert.deepEqual(Object.keys(s).sort(), ['best', 'pair', 'run'], 'không lộ đề');
  for (let n = 0; n < 10; n++) {
    const ask = await one('select public.fco_duel_ask($1, $2)', [s.run, n]); assert.ok(ask.stat && ask.left > 9000); assert.deepEqual(Object.keys(ask).sort(), ['left', 'stat']);
    await db.query('update public.fco_duel_runs set asked_at = asked_at - make_interval(secs => $2) where user_id = $1', [id, took]);
    const q = (await one('select rounds from public.fco_duel_runs where user_id = $1', [id]))[n], win = q.va > q.vb ? 0 : 1;
    out = await one('select public.fco_duel_answer($1, $2, $3, $4)', [s.run, n, n < right ? win : 1 - win, n === boost]);
    assert.deepEqual(out.values, [q.va, q.vb]); assert.equal(!!out.next, n < 9); assert.equal(!!out.end, n === 9);
  }
  return out;
};
// Điểm = phần gốc + thưởng tốc độ (1 điểm mỗi 0,1 giây còn lại); máy chạy test trễ vài ms nên cho hụt tối đa 3 điểm mỗi lượt.
const near = (score, base, turns, took) => { const top = base + turns * (100 - took * 10); assert.ok(score <= top && score >= top - turns * 3, `${score}, cần ~${top}`); return score; };
const a = await play(ids[0], 10, 2, 9);
near(a.score, 1900, 11, 2); assert.equal(a.end.record, true); assert.equal(a.end.best, a.score); assert.equal(a.end.me.rank, 1); assert.ok(a.end.me.ms >= 20000 && a.end.me.ms < 24000, a.end.me.ms);
const worse = await play(ids[0], 3); near(worse.score, 360, 3, 1); assert.equal(worse.end.record, false); assert.equal(worse.end.me.score, a.score, 'giữ ván cao nhất');
const faster = await play(ids[0], 10, 1, 9); near(faster.score, 1900, 11, 1); assert.equal(faster.end.me.score, faster.score); assert.ok(faster.end.me.ms < 14000, 'nhanh hơn thì điểm cao hơn');
assert.equal((await play(ids[1], 10, 3, 9)).end.me.rank, 2, 'chậm hơn xếp dưới');
near((await play(ids[2], 10, 5)).score, 1700, 10, 5); near((await play(ids[3], 5)).score, 700, 5, 1); near((await play(ids[4], 4)).score, 520, 4, 1); near((await play(ids[5], 2)).score, 220, 2, 1);
// Bằng điểm thì tổng giờ ít hơn xếp trên.
await db.query('update public.fco_duel_scores set score = 777, ms = case user_id when $1 then 9000 else 8000 end where user_id in ($1, $2)', [ids[3], ids[4]]);
assert.deepEqual([(await one('select public.fco_duel_me($1)', [ids[4]])).rank, (await one('select public.fco_duel_me($1)', [ids[3]])).rank], [4, 5]);
assert.equal((await play(ids[6], 0)).end.me, null, '0 điểm không vào bảng');
assert.equal((await play(ids[7], 10, 13)).score, 0, 'quá giờ thì không có điểm');

// Chống gian lận: nhân đôi hai lần, hỏi lại để thêm giờ, trả lời lại, sai ván, chưa hỏi đã trả lời.
await as(ids[7]); await db.query("update public.fco_duel_runs set started_at = now() - interval '1 minute'");
const g = await one('select public.fco_duel_start()');
await assert.rejects(db.query('select public.fco_duel_start()'), /FCO_DUEL_TOO_FAST/);
await assert.rejects(db.query('select public.fco_duel_answer($1, 0, 0, false)', [g.run]), /FCO_DUEL_RUN/, 'chưa hỏi');
await assert.rejects(db.query('select public.fco_duel_ask($1, 1)', [g.run]), /FCO_DUEL_RUN/, 'hỏi trước lượt sau');
await assert.rejects(db.query('select public.fco_duel_ask($1, 0)', [ids[0]]), /FCO_DUEL_RUN/, 'sai ván');
await one('select public.fco_duel_ask($1, 0)', [g.run]);
await db.query("update public.fco_duel_runs set asked_at = asked_at - interval '6 seconds' where user_id = $1", [ids[7]]);
assert.ok((await one('select public.fco_duel_ask($1, 0)', [g.run])).left <= 4000, 'hỏi lại không thêm giờ');
const key = async n => { const q = (await one('select rounds from public.fco_duel_runs where user_id = $1', [ids[7]]))[n]; return q.va > q.vb ? 0 : 1; };
const first = await one('select public.fco_duel_answer($1, 0, $2, true)', [g.run, await key(0)]); assert.ok(first.gain % 2 === 0 && first.gain > 200 && first.gain <= 280, `nhân đôi cả thưởng tốc độ: ${first.gain}`);
assert.deepEqual(await one('select public.fco_duel_answer($1, 0, $2, true)', [g.run, 1 - await key(0)]), first, 'gửi lại → kết quả cũ');
await one('select public.fco_duel_ask($1, 1)', [g.run]);
assert.equal((await one('select public.fco_duel_answer($1, 1, $2, true)', [g.run, await key(1)])).gain > 190, true); assert.ok((await one('select score from public.fco_duel_runs where user_id = $1', [ids[7]])) <= first.gain + 220, 'nhân đôi chỉ một lần');
await db.exec('set role authenticated');
for (const t of ['fco_duel_runs', 'fco_duel_cards', 'fco_duel_scores']) await assert.rejects(db.query(`select * from public.${t}`), /permission denied/, t);
for (const f of ['fco_duel_rounds()', "fco_duel_close(1, '{1}')", 'fco_duel_me(null)']) await assert.rejects(db.query(`select public.${f}`), /permission denied/, f);
await db.exec('reset role');

// Acc phụ không vào bảng.
await db.query('insert into public.fco_sub_accounts(user_id) values ($1)', [ids[8]]);
assert.equal((await play(ids[8], 10)).end.me, null); assert.equal(await one('select count(*)::int from public.fco_duel_scores where user_id = $1', [ids[8]]), 0);

// ----- bảng + chốt đợt -----
await as(ids[1]);
let board = await one('select public.fco_duel_board()');
const list = board.top.map(t => t.score); assert.equal(list.length, 6); assert.deepEqual(list, [...list].sort((x, y) => y - x)); assert.equal(board.top[3].ms, 8000); assert.equal(board.top[1].mine, true); assert.equal(board.me.rank, 2); assert.deepEqual(board.round.prizes, [7000, 6000, 5000, 4000, 3000]);
await db.query("update auth.users set banned_until = now() + interval '1 day' where id = $1", [ids[2]]);
const fc = async id => Number(await one('select fc from public.fco_wallets where user_id = $1', [id]));
const before = new Map(); for (const id of ids) before.set(id, await fc(id));
const round = board.round.round;
await db.query("update public.fco_rank_round set ends_at = now() - interval '1 minute' where id = 1");
board = await one('select public.fco_duel_board()');
assert.equal(board.round.round, round + 1); assert.deepEqual(board.top, []); assert.equal(board.me, null); assert.equal(board.best, list[1], 'kỷ lục giữ lại');
assert.deepEqual(board.round.last.duel.map(w => [w.rank, w.score, w.fc]), [[1, list[0], 7000], [2, list[1], 6000], [3, 777, 5000], [4, 777, 4000], [5, list[5], 3000]]);
for (const [i, want] of [[0, 7000], [1, 6000], [2, 0], [4, 5000], [3, 4000], [5, 3000]]) assert.equal(await fc(ids[i]) - before.get(ids[i]), want, `ví ${i}`);
await one('select public.fco_duel_board()'); assert.equal(await fc(ids[0]) - before.get(ids[0]), 7000, 'không phát hai lần');
assert.match(await one("select text from public.fco_live_feed where kind = 'rank_prize' order by id desc limit 1"), /Top \d BXH Đấu trí chỉ số/);
// Ván bắt đầu trước giờ chốt, xong sau giờ chốt: tính cho đợt mới.
await play(ids[3], 6); assert.equal((await one('select public.fco_duel_board()')).top.length, 1);
await one('select public.fco_reset_boards($1)', [ids[3]]); assert.equal(await one('select count(*)::int from public.fco_duel_scores where user_id = $1', [ids[3]]), 0, 'reset tài khoản xoá điểm');
console.log(`PASSED: ra đề ${N} ván (chậm nhất ${slow.toFixed(0)} ms, OVR lệch ≤ 8: ${Math.round(close / N * 10)}%), chấm, chống gian lận, acc phụ, chốt đợt Top 1–5${DATA ? ' — dữ liệu thật' : ''}`);
