// BXH top 30 + quà vòng đua 7k/5k/3k FC (202612180002_fco_ranks_top30.sql) trên PGlite, áp mọi migration tới 202612180002.
// MODE=crlf (mặc định): trước khi chạy 0002, viết lại 4 hàm với xuống dòng CRLF như máy chủ thật (memory: thân hàm lưu \r\n) để chắc regex vẫn vá được.
// Chạy: node fco-ranks-top30.pglite.mjs <thư mục dự án>  (từ thư mục có @electric-sql/pglite, ví dụ D:\FCOvv-tmp\pg)
import { PGlite } from '@electric-sql/pglite';
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto';
import { readFileSync, readdirSync } from 'node:fs';
import assert from 'node:assert/strict';

const root = process.argv[2], MODE = process.env.MODE ?? 'crlf';
const TARGET = '202612180002_fco_ranks_top30.sql';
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
const FNS = ['public.fco_leaderboard()', 'public.fco_ranked_state()', 'public.fco_custom_leaderboard()', 'public.fco_view_lineup(text, integer)'];
for (const f of readdirSync(dir).filter(f => f.endsWith('.sql') && f <= TARGET).sort()) {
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
assert.ok(!errs.some(x => /^202611080001|^202611120002|^202611140017|^202612130012|^202612180002/.test(x)), 'migration BXH lỗi: ' + errs.join(' | '));
console.log('migrations áp xong (MODE=' + MODE + '), migration khác lỗi (bỏ qua):', errs.length);

// 1. Quà vòng đua.
assert.deepEqual(await one('select prizes from public.fco_rank_round where id = 1'), [7000, 5000, 3000]);
assert.equal(await one(`select column_default from information_schema.columns where table_name = 'fco_rank_round' and column_name = 'prizes'`), "'{7000,5000,3000}'::integer[]");

// 2. 35 HLV trên mọi bảng → mỗi bảng trả 30. Chốt trước các vòng đã quá hạn (vòng 1 hết 15/11/2026) để không reset dữ liệu thử giữa chừng.
await db.query('select public.fco_rank_round_tick()');
assert.deepEqual(await one('select prizes from public.fco_rank_round where id = 1'), [7000, 5000, 3000], 'chốt vòng giữ quà mới');
const ids = Array.from({ length: 35 }, (_, i) => `00000000-0000-0000-0000-${String(i + 1).padStart(12, '0')}`);
for (const [i, id] of ids.entries()) {
  await db.query('insert into auth.users(id, email) values ($1, $2)', [id, `ranktop${String(i).padStart(2, '0')}@gmail.com`]);
  await db.query('insert into public.fco_wallets(user_id) values ($1) on conflict do nothing', [id]);
  await db.query('insert into public.fco_verified_accounts(user_id) values ($1) on conflict do nothing', [id]);
  await db.query(`insert into public.fco_ranks(user_id, best_ovr, best_player, best_level, best_at, squad_value, squad_at, penalty_best, penalty_at)
                  values ($1, 100 + $2, 1, 5, now(), 1000000 + $2, now(), 1 + $2, now())`, [id, i]);
  await db.query('insert into public.fco_ranked(user_id, points, wins) values ($1, 1000 + $2, 1)', [id, i]);
  await db.query('insert into public.fco_custom_ranks(user_id, best_ovr, best_player, best_level) values ($1, 100 + $2, 4836, 3)', [id, i]);
}
for (let k = 0; k < 15; k++) await db.query(`insert into public.fco_ranked_matches(user_id, opponent, goals_for, goals_against, delta, points) values ($1, 'Đội máy', 0, 1, -10, 1000)`, [ids[0]]);
await db.query(`select set_config('test.uid', $1, false)`, [ids[0]]);
const lb = await one('select public.fco_leaderboard()');
assert.deepEqual([lb.ovr.length, lb.squad.length, lb.penalty.length], [30, 30, 30], 'Đập thẻ OVR / Giá trị ĐH / Penalty top 30');
assert.equal(lb.squad[0].value, 1000034); assert.equal(lb.squad[29].value, 1000005);
assert.equal(lb.me.squadRank, 35, 'hạng của tôi vẫn đúng khi ngoài top 30');
const rk = await one('select public.fco_ranked_state()');
assert.equal(rk.top.length, 30, 'GLXH top 30 (trước 20)');
assert.equal(rk.history.length, 10, 'lịch sử trận GLXH vẫn 10 trận');
assert.equal((await one('select public.fco_custom_leaderboard()')).top.length, 30, 'Thẻ đặc biệt top 30');

// 3. Xem đội hình tới hạng 30, hạng 31 bị chặn.
for (const board of ['ovr', 'squad', 'penalty', 'ranked', 'special']) {
  await one('select public.fco_view_lineup($1, 30)', [board]);
  await assert.rejects(db.query('select public.fco_view_lineup($1, 31)', [board]), /FCO_BAD_RANK/, board);
}

// 4. Chốt vòng: Top 1–3 GLXH và Penalty nhận 7.000 / 5.000 / 3.000 FC.
await db.query(`update public.fco_rank_round set ends_at = now() - interval '1 minute' where id = 1`);
await db.query('select public.fco_rank_round_tick()');
const won = (await db.query(`select board, rank, fc, user_id from public.fco_rank_winners order by board, rank`)).rows;
assert.deepEqual(won.filter(w => w.board !== 'plus8').map(w => [w.board, w.rank, w.fc]), [['penalty', 1, 7000], ['penalty', 2, 5000], ['penalty', 3, 3000], ['ranked', 1, 7000], ['ranked', 2, 5000], ['ranked', 3, 3000]]);
assert.equal(won[0].user_id, ids[34]);

// 5. Chạy lại được (đã top 30 thì không đổi gì, không lỗi); quyền không đổi.
await db.exec(readFileSync(`${dir}/${TARGET}`, 'utf8'));
assert.equal((await one('select public.fco_leaderboard()')).squad.length, 30);
for (const fn of FNS) {
  assert.equal(await one(`select has_function_privilege('authenticated', '${fn}', 'execute')`), true, fn);
  assert.equal(await one(`select has_function_privilege('anon', '${fn}', 'execute')`), false, fn);
}
// 6. Máy chủ chưa chạy 202612130012 (không có fco_custom_leaderboard): file vẫn chạy được, bỏ qua hàm đó (lỗi thật 2026-12-18).
await db.exec('drop function public.fco_custom_leaderboard()');
await db.exec(readFileSync(`${dir}/${TARGET}`, 'utf8'));
assert.deepEqual(await one('select prizes from public.fco_rank_round where id = 1'), [7000, 5000, 3000]);
assert.equal(await one("select pg_get_functiondef(to_regprocedure('public.fco_custom_leaderboard()'))"), null);
console.log('PASSED: BXH top 30 + quà 7k/5k/3k');
