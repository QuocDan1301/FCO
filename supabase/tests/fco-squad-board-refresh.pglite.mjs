// BXH giá trị đội hình tự cập nhật (202612240013_fco_squad_board_refresh.sql) trên PGlite, áp mọi migration tới file đó.
// MODE=crlf (mặc định): trước khi chạy 0013, viết lại 4 hàm với xuống dòng CRLF như máy chủ thật (memory: thân hàm lưu \r\n) để chắc regex vẫn vá được.
// Chạy: node fco-squad-board-refresh.pglite.mjs <thư mục dự án>  (từ thư mục có @electric-sql/pglite, ví dụ D:\FCOvv-tmp\pg)
import { PGlite } from '@electric-sql/pglite';
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto';
import { readFileSync, readdirSync } from 'node:fs';
import assert from 'node:assert/strict';

const root = process.argv[2], MODE = process.env.MODE ?? 'crlf';
const TARGET = '202612240013_fco_squad_board_refresh.sql';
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
const one = async (sql, params) => Object.values((await db.query(sql, params)).rows[0])[0];
const FNS = ['public.fco_leaderboard()', 'public.fco_squad_value(uuid)'];
// Dữ liệu có sẵn TRƯỚC khi chạy migration: 130 HLV, giá trị lưu cũ sai hết.
const uidOf = i => `00000000-0000-0000-0000-${String(i + 1).padStart(12, '0')}`;
const N = 130;
const lineup = (i, extra = {}) => ({ version: '1', cards: [{ uid: 'a', playerId: 900001, level: 1 + (i % 5) }, { uid: 'b', playerId: 900002, level: 1 }, { uid: 'sub', playerId: 900002, level: 9 }],
  squad: ['a', 'b', 'sub'], lineups: { active: 0, sets: [{ slots: ['a', null, 'b', 'a'], subs: ['sub'] }] }, balance: 0, unopened: {}, ...extra });
const setPrices = (a, b) => db.query(`insert into public.fco_cat_players(id, name, ovrs, prices, fixed, insurance) values
  (900001, 'A', array_fill(100, array[13]), (select array_agg(g * $1::bigint) from generate_series(1, 13) g), true, 0), (900002, 'B', array_fill(100, array[13]), (select array_agg(g * $2::bigint) from generate_series(1, 13) g), true, 0)
  on conflict (id) do update set prices = excluded.prices`, [a, b]);
let old;
const seed = async () => {
  await setPrices(1000, 7);
  for (let i = 0; i < N; i++) {
    await db.query('insert into auth.users(id, email) values ($1, $2)', [uidOf(i), `squadb${i}@gmail.com`]);
    await db.query('insert into public.fco_wallets(user_id) values ($1) on conflict do nothing', [uidOf(i)]);
    await db.query('insert into public.fco_verified_accounts(user_id) values ($1) on conflict do nothing', [uidOf(i)]);
    await db.query('insert into public.fco_game_saves(user_id, revision, data) values ($1, 1, $2) on conflict (user_id) do update set data = excluded.data', [uidOf(i), lineup(i)]);
    await db.query('insert into public.fco_ranks(user_id, squad_value, squad_at) values ($1, $2, now())', [uidOf(i), 999999 - i]);
  }
  // Dữ liệu lạ: hàm mới phải cho cùng kết quả hàm cũ.
  const odd = [{ squad: ['b'] }, { lineups: { active: 9, sets: [{ slots: ['a'] }, {}, { slots: ['b'] }] } }, { lineups: null }, { squad: 5 }, { cards: [{ uid: 'a', playerId: 900001, level: 3 }, { uid: 'a', playerId: 900001, level: 9 }] },
    { lineups: { active: 0, sets: [{ slots: [...Array(11).fill(null), 'a'] }] } }, { lineups: { active: 1, sets: [{ slots: ['a'] }] } }, { cards: [{ uid: 'a', playerId: 1234567, level: 1 }, { uid: 'b', playerId: 900002, level: 99 }] }];
  for (const [i, x] of odd.entries()) await db.query('update public.fco_game_saves set data = $2 where user_id = $1', [uidOf(i), lineup(i, x)]);
  old = (await db.query('select user_id, public.fco_squad_value(user_id) v from public.fco_ranks order by user_id')).rows.map(r => Number(r.v));
};
for (const f of readdirSync(dir).filter(f => f.endsWith('.sql') && f <= TARGET).sort()) {
  if (f === TARGET) await seed();
  if (f === TARGET && MODE === 'crlf') for (const fn of FNS) {
    const def = await one(`select pg_get_functiondef('${fn}'::regprocedure)`);
    await db.exec(def.replace(/\r?\n/g, '\r\n'));
    assert.match(await one(`select pg_get_functiondef('${fn}'::regprocedure)`), /\r\n/, `${fn} giả lập CRLF`);
  }
  let text = readFileSync(`${dir}/${f}`, 'utf8');
  if (f.startsWith('202611220004')) text = text.replace(/if n > 0 then raise exception/, 'if false then raise exception');
  if (f.startsWith('20261122000')) text = text.replace(/do \$\$\nbegin\n  if \(select count\(\*\) from public\.fco_cat_packs[\s\S]*?end \$\$;\n/, '');
  try { await db.exec(text); } catch (e) { errs.push(f + ': ' + e.message.slice(0, 200)); try { await db.exec('rollback'); } catch {} }
}
assert.ok(!errs.some(x => /^202611080001|^202611120002|^202611140017|^202612130012|^202612240013/.test(x)), 'migration BXH lỗi: ' + errs.filter(x => /^(202611080001|202611120002|202611140017|202612130012|202612240013)/.test(x)).join(' | '));
console.log('migrations áp xong (MODE=' + MODE + '), migration khác lỗi (bỏ qua):', errs.length);


const saved = async () => (await db.query('select squad_value v from public.fco_ranks order by user_id')).rows.map(r => Number(r.v));
const real = async () => (await db.query('select public.fco_squad_value(user_id) v from public.fco_ranks order by user_id')).rows.map(r => Number(r.v));
const board = async i => { await db.exec(`select set_config('test.uid', '${uidOf(i)}', false); set role authenticated;`); try { return await one('select public.fco_leaderboard()'); } finally { await db.exec('reset role'); } };
const later = sql => db.exec(`update public.fco_squad_board set at = now() - interval '${sql}' where id = 1`);

// 1. Hàm mới = hàm cũ trên mọi dữ liệu; chạy migration xong bảng đã đúng.
assert.deepEqual(await real(), old, 'fco_squad_value mới cho cùng kết quả');
assert.deepEqual(old.slice(0, 8), [7, 7, 0, 0, 3000, 0, 0, 0]);
assert.equal(old[9], 5007, 'chỉ 11 người đá chính, không tính trùng, không tính dự bị');
assert.deepEqual(await saved(), old, 'tính lại một lần cho mọi HLV');
assert.equal(await one("select provolatile::text from pg_proc where oid = 'public.fco_leaderboard()'::regprocedure"), 'v');
await db.exec(readFileSync(`${dir}/${TARGET}`, 'utf8')); // chạy lại được
assert.equal((await one("select pg_get_functiondef('public.fco_leaderboard()'::regprocedure)")).match(/fco_squad_board_refresh/g).length, 1);

// 2. Đổi giá không Đồng bộ (như dao động): trong 10 phút chưa đổi; quá 10 phút, người khác mở BXH → đầu bảng đúng ngay.
await setPrices(2000, 7);
assert.equal((await board(100)).squad[0].value, 5007, 'chưa tới 10 phút');
await later('11 minutes');
const t = await board(100);
assert.deepEqual(t.squad.map(r => r.value), (await real()).sort((a, b) => b - a).slice(0, 30), 'top 30 đã theo giá mới'); assert.equal(t.squad[0].value, 10007);
let guard = 0;
while (JSON.stringify(await saved()) !== JSON.stringify(await real())) { assert.ok(++guard < 9, 'xoay vòng phải hết danh sách'); await later('11 minutes'); await board(100); }
console.log('xoay vòng đủ 130 HLV sau', guard + 1, 'lượt');

// 3. Đồng bộ dữ liệu: quét nhanh, không đợi 10 phút.
await setPrices(5000, 11);
await db.exec('update public.fco_inventory set synced_at = now() where id = 1'); await later('30 seconds');
await board(5); assert.equal(await one('select sweeping from public.fco_squad_board'), true);
await later('21 seconds'); await board(6);
assert.equal(await one('select sweeping from public.fco_squad_board'), false);
assert.deepEqual(await saved(), await real(), 'hết 130 HLV sau 2 lượt quét');

// 4. Không đăng nhập / người chơi không gọi thẳng được; lỗi khi tính lại không làm hỏng BXH; danh mục trống không xoá số.
await db.exec('set role authenticated');
await assert.rejects(db.query('select public.fco_squad_board_refresh()'), /permission denied/);
await assert.rejects(db.query('select * from public.fco_squad_board'), /permission denied/);
await db.exec('reset role');
await db.query('update public.fco_game_saves set data = $2 where user_id = $1', [uidOf(20), lineup(20, { cards: [{ uid: 'a', playerId: 1e15, level: 1 }] })]);
await setPrices(6000, 11); await later('11 minutes'); assert.equal((await board(1)).squad[0].value, 30011, 'một bản lưu hỏng không làm kẹt lượt tính');
await db.query('update public.fco_game_saves set data = $2 where user_id = $1', [uidOf(20), lineup(20)]);
const before = await saved(); await db.exec('delete from public.fco_cat_players where true'); await later('11 minutes'); await board(1);
assert.deepEqual(await saved(), before); await setPrices(5000, 11);

// 5. Tốc độ: mỗi HLV 500 thẻ (trần kho).
const many = Array.from({ length: 500 }, (_, k) => ({ uid: 'x' + k, playerId: 900001, level: 1, received: 1766000000000 + k }));
const data = lineup(1, { cards: many, squad: many.slice(0, 30).map(c => c.uid), lineups: { active: 0, sets: [{ slots: many.slice(0, 11).map(c => c.uid) }] } });
await db.query('update public.fco_game_saves set data = $1 where true', [data]);
await later('11 minutes'); const t0 = Date.now(); assert.equal((await board(1)).squad[0].value, 55000);
console.log('mở BXH có tính lại 60 HLV × 500 thẻ:', Date.now() - t0, 'ms'); const t1 = Date.now(); await board(2); console.log('mở BXH bình thường:', Date.now() - t1, 'ms');
console.log('OK');
