// Đua top Tuyển chọn siêu sao 2 đợt (202612190005_fco_tcss_race.sql + 202612190006_fco_tcss_race_rewards.sql).
// Chạy: node fco-tcss-race.pglite.mjs <thư mục dự án>
import { PGlite } from '@electric-sql/pglite';
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto';
import { readFileSync, readdirSync } from 'node:fs';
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
const files = readdirSync(dir).filter(f => f.endsWith('.sql')).sort();
const run = async f => {
  let text = readFileSync(`${dir}/${f}`, 'utf8');
  if (f.startsWith('202611220004')) text = text.replace(/if n > 0 then raise exception/, 'if false then raise exception');
  if (f.startsWith('20261122000')) text = text.replace(/do \$\$\nbegin\n  if \(select count\(\*\) from public\.fco_cat_packs[\s\S]*?end \$\$;\n/, '');
  if (/^2026121(10006|90006)/.test(f)) text = text.replace(/do \$\$\r?\ndeclare missing text;[\s\S]*?end \$\$;\r?\n/, '');   // DB trống chưa có gói
  try { await db.exec(text); } catch (e) { errs.push(f + ': ' + e.message.slice(0, 200)); try { await db.exec('rollback'); } catch {} }
};
let fails = 0; const ok = (c, m) => { console.log(c ? 'PASS' : 'FAIL', m); if (!c) fails++; };
for (const f of files.filter(f => f < '202612190005' && !f.startsWith('202612180014'))) await run(f);
const A = '00000000-0000-0000-0000-0000000000a1', B = '00000000-0000-0000-0000-0000000000b1', C = '00000000-0000-0000-0000-0000000000c1', S = '00000000-0000-0000-0000-0000000000d1';
for (const [u, e] of [[A, 'tcssracea@gmail.com'], [B, 'tcssraceb@gmail.com'], [C, 'tcssracec@gmail.com'], [S, 'tcssraces@gmail.com']]) {
  await db.query(`insert into auth.users(id, email) values ($1, $2)`, [u, e]);
  await db.query(`select public.fco_wallet_lock($1::uuid)`, [u]);
  await db.query(`insert into public.fco_verified_accounts(user_id) values ($1::uuid)`, [u]);
  await db.query(`insert into public.fco_tcss_players(user_id) values ($1::uuid)`, [u]);
}
async function as(U, sql) {
  await db.exec(`reset role; select set_config('test.uid', '${U}', false); set role authenticated;`);
  try { return Object.values((await db.query(sql)).rows[0])[0]; } finally { await db.exec('reset role'); }
}
const add = (u, d) => db.query(`update public.fco_tcss_players set points = points + $2, updated_at = now() where user_id = $1::uuid`, [u, d]);
// Trước 0005: A đã có 30 điểm từ đầu sự kiện → chuyển vào Đợt 1.
await add(A, 30);
await run(files.find(f => f.startsWith('202612190005')));
await run(files.find(f => f.startsWith('202612190006')));
ok(!errs.some(e => e.startsWith('202612190005') || e.startsWith('202612190006')), 'migration 0005 / 0006 chạy được ' + errs.filter(e => e.startsWith('20261219')).join(' | '));
const rounds = (await db.query(`select round, starts_at, ends_at from public.fco_tcss_races order by round`)).rows;
ok(rounds.length === 2 && +rounds[0].starts_at === Date.parse('2026-12-18T00:00:00+07:00') && +rounds[0].ends_at === Date.parse('2026-12-20T23:00:00+07:00')
  && +rounds[1].starts_at === Date.parse('2026-12-21T00:00:00+07:00') && +rounds[1].ends_at === Date.parse('2026-12-23T23:00:00+07:00'), 'đợt 1: 0h 18/12 → 23h 20/12, đợt 2: 0h 21/12 → 23h 23/12');
const rw = (await db.query(`select rank, rewards from public.fco_tcss_race_rewards order by rank`)).rows;
ok(rw.length === 10 && rw[0].rewards.length === 4 && rw[0].rewards[0].pack === 'tct-pxr-c1' && rw[0].rewards[3].bp === 50e12 && rw[9].rewards[3].bp === 5e12, 'quà Top 1–10: 3 gói chỉ định + BP (50.000 tỷ … 5.000 tỷ)');
// Đợt 1 đang diễn ra, đợt 2 chưa tới (test chạy ngày nào cũng được).
await db.exec(`update public.fco_tcss_races set starts_at = now() - interval '1 day', ends_at = now() + interval '1 hour' where round = 1;
  update public.fco_tcss_races set starts_at = now() + interval '2 hours', ends_at = now() + interval '1 day' where round = 2;`);
await add(B, 40); await add(C, 10);
await db.query(`update public.fco_tcss_players set points = points - 5 where user_id = $1::uuid`, [C]);   // giảm không trừ điểm đua
await add(C, 5);                                                                                          // C = 15
await db.query(`update public.fco_tcss_players set free = free + 3 where user_id = $1::uuid`, [B]);      // đổi cột khác không cộng
let t = await as(A, 'select public.fco_tcss_race_top()');
ok(Array.isArray(t.rounds) && t.rounds.length === 2, 'trả cả 2 đợt');
ok(t.rounds[0].top.map(r => r.points).join() === '40,30,15' && t.rounds[0].me.rank === 2 && t.rounds[0].me.points === 30, 'đợt 1: B 40, A 30 (điểm trước đó), C 15; A hạng 2');
ok(t.rounds[1].top.length === 0 && t.rounds[1].me.points === 0 && t.rounds[1].me.rank === null, 'đợt 2 chưa có ai');
ok(t.rounds[0].rewards.length === 10 && t.rounds[1].rewards.length === 10, 'quà Top 1–10 dùng cho cả 2 đợt');
// Acc phụ không lên bảng.
if ((await db.query(`select to_regclass('public.fco_sub_accounts') is not null as ok`)).rows[0].ok) {
  await db.query(`insert into public.fco_sub_accounts(user_id) values ($1::uuid)`, [S]);
  await db.exec(`alter table public.fco_tcss_race_points disable trigger a_fco_sub_skip`);
  await db.query(`insert into public.fco_tcss_race_points(round, user_id, points) values (1, $1::uuid, 999)`, [S]);
  await db.exec(`alter table public.fco_tcss_race_points enable trigger a_fco_sub_skip`);
  t = await as(A, 'select public.fco_tcss_race_top()');
  ok(!t.rounds[0].top.some(r => r.points === 999), 'acc phụ không vào bảng');
}
// Chạy lại 0005 không cộng trùng, không đổi giờ đợt.
await run(files.find(f => f.startsWith('202612190005')));
ok(Number((await db.query(`select points from public.fco_tcss_race_points where round = 1 and user_id = $1::uuid`, [A])).rows[0].points) === 30
  && (await db.query(`select ends_at > now() as ok from public.fco_tcss_races where round = 1`)).rows[0].ok && !errs.some(e => e.startsWith('202612190005')), 'chạy lại 0005 được (không cộng trùng, giữ giờ đợt)');
// Hết đợt 1 → khoảng nghỉ (không tính) → đợt 2.
await db.exec(`update public.fco_tcss_races set ends_at = now() - interval '1 minute' where round = 1`);
await add(A, 100);
await db.exec(`update public.fco_tcss_races set starts_at = now() - interval '1 second' where round = 2`);
await add(C, 50);
t = await as(B, 'select public.fco_tcss_race_top()');
ok(t.rounds[0].ended && t.rounds[0].top.map(r => r.points).join() === '40,30,15' && t.rounds[0].me.rank === 1, 'đợt 1 chốt: B hạng 1');
ok(!t.rounds[1].ended && t.rounds[1].top.length === 1 && t.rounds[1].top[0].points === 50, 'đợt 2: chỉ điểm kiếm trong đợt 2 (C 50)');
let gifts = (await db.query(`select user_id, note, rewards from public.fco_admin_gifts order by id`)).rows;
ok(gifts.length === 3 && gifts[0].user_id === B && gifts[0].note === 'Quà Top 1 Đua top Tuyển chọn siêu sao đợt 1' && gifts[1].user_id === A && gifts[2].user_id === C
  && gifts[0].rewards.some(x => x.pack === 'tct-my-c1-8') && gifts[2].rewards.some(x => x.bp === 40e12), 'đợt 1 gửi quà Top 1–3 vào Quà từ Admin');
await db.exec(`update public.fco_tcss_races set ends_at = now() - interval '1 second' where round = 2`);
await add(C, 70);
t = await as(C, 'select public.fco_tcss_race_top()');
await as(A, 'select public.fco_tcss_race_top()');
gifts = (await db.query(`select user_id, note from public.fco_admin_gifts order by id`)).rows;
ok(t.rounds[1].ended && t.rounds[1].me.rank === 1 && t.rounds[1].me.points === 50, 'đợt 2 chốt: C hạng 1 với 50 điểm');
ok(gifts.length === 4 && gifts[3].user_id === C && gifts[3].note === 'Quà Top 1 Đua top Tuyển chọn siêu sao đợt 2', 'đợt 2 gửi quà 1 lần');
await db.exec(`reset role; set role anon;`);
let denied = false; try { await db.query('select public.fco_tcss_race_top()'); } catch { denied = true; }
await db.exec('reset role');
ok(denied, 'anon không gọi được');
console.log(fails ? `${fails} FAIL` : 'ALL PASS');
process.exit(fails ? 1 : 0);
