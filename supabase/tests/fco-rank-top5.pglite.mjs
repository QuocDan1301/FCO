// Quà đua BXH Top 1–5 (202612240008_fco_rank_top5_prizes.sql) trên PGlite: node fco-rank-top5.pglite.mjs <thư mục dự án> [early]
import { PGlite } from '@electric-sql/pglite';
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto';
import { readFileSync, readdirSync } from 'node:fs';
import assert from 'node:assert/strict';

const root = process.argv[2], MODE = process.argv[3] ?? 'all';
const TARGET = '202612240008_fco_rank_top5_prizes.sql';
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
const errs = [], WEEKLY = '202612240003_fco_ranked_weekly.sql';
const run = async f => {
  let text = readFileSync(`${dir}/${f}`, 'utf8');
  if (f.startsWith('202611220004')) text = text.replace(/if n > 0 then raise exception/, 'if false then raise exception');
  if (f.startsWith('20261122000')) text = text.replace(/do \$\$\nbegin\n  if \(select count\(\*\) from public\.fco_cat_packs[\s\S]*?end \$\$;\n/, '');
  try { await db.exec(text); } catch (e) { errs.push(f + ': ' + e.message.slice(0, 200)); try { await db.exec('rollback'); } catch {} }
};
const files = readdirSync(dir).filter(f => f.endsWith('.sql') && f <= TARGET).sort();
// 'early': máy chủ chưa có GLXH 2.0 lúc chạy file này, chạy 202612240003 sau.
if (MODE === 'early') { for (const f of files) if (f < WEEKLY) await run(f); await run(TARGET); await run(WEEKLY); }
else for (const f of files) await run(f);
await run(TARGET);  // chạy lại được
assert.ok(!errs.some(x => x.startsWith(TARGET) || x.startsWith(WEEKLY)), errs.join(' | '));
const WANT = [7000, 6000, 5000, 4000, 3000];
assert.deepEqual(await one('select prizes from public.fco_rank_round where id = 1'), WANT);
await db.query('select public.fco_rank_round_tick()');  // chốt các đợt đã quá hạn trước khi thêm dữ liệu
const ids = Array.from({ length: 7 }, (_, i) => `00000000-0000-0000-0000-${String(i + 1).padStart(12, '0')}`);
for (const [i, id] of ids.entries()) {
  await db.query('insert into auth.users(id, email) values ($1, $2)', [id, `top5x${i}@gmail.com`]);
  await db.query('insert into public.fco_wallets(user_id) values ($1) on conflict do nothing', [id]);
  await db.query('insert into public.fco_verified_accounts(user_id) values ($1) on conflict do nothing', [id]);
  await db.query('insert into public.fco_ranks(user_id, penalty_best, penalty_at) values ($1, 1 + $2, now())', [id, i]);
  await db.query("insert into public.fco_ranked(user_id, board, points, wins) values ($1, 'ranked', 1000 + $2, 1), ($1, 'weekly', 2000 - $2, 1)", [id, i]);
}
const before = new Map((await db.query('select user_id, fc from public.fco_wallets')).rows.map(r => [r.user_id, Number(r.fc)]));
await db.query("update public.fco_rank_round set ends_at = now() - interval '1 minute' where id = 1");
await db.query('select public.fco_rank_round_tick()');
const won = (await db.query('select board, rank, fc, user_id from public.fco_rank_winners order by board, rank')).rows;
for (const board of ['ranked', 'weekly', 'penalty']) {
  const list = won.filter(w => w.board === board);
  assert.deepEqual(list.map(w => [w.rank, w.fc]), WANT.map((fc, i) => [i + 1, fc]), board);
  assert.deepEqual(list.map(w => w.user_id), board === 'weekly' ? ids.slice(0, 5) : [...ids].reverse().slice(0, 5), board);
}
for (const id of ids) {
  const sum = won.filter(w => w.user_id === id).reduce((a, w) => a + w.fc, 0);
  assert.equal(Number(await one('select fc from public.fco_wallets where user_id = $1', [id])) - before.get(id), sum, 'ví cộng đúng tổng quà');
}
await db.query('select public.fco_rank_round_tick()');
assert.equal(won.length, await one('select count(*)::int from public.fco_rank_winners'), 'không phát hai lần');
await db.query("select set_config('test.uid', $1, false)", [ids[0]]);
const st = await one('select public.fco_rank_round_state()');
assert.deepEqual(st.prizes, WANT); assert.equal(st.last.penalty.length, 5);
console.log(`PASSED (${MODE}): Top 1–5 nhận 7k/6k/5k/4k/3k ở GLXH, GLXH 2.0, Penalty`);
