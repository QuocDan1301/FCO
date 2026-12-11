// Đua top Bi Lắc (202612110005_fco_bilac_race.sql). Chạy: node fco-bilac-race.pglite.mjs <thư mục dự án>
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
const MIG = '202612110005';
const files = readdirSync(dir).filter(f => f.endsWith('.sql')).sort();
const run = async f => {
  let text = readFileSync(`${dir}/${f}`, 'utf8');
  if (f.startsWith('202611220004')) text = text.replace(/if n > 0 then raise exception/, 'if false then raise exception');
  if (f.startsWith('20261122000')) text = text.replace(/do \$\$\nbegin\n  if \(select count\(\*\) from public\.fco_cat_packs[\s\S]*?end \$\$;\n/, '');
  try { await db.exec(text); } catch (e) { errs.push(f + ': ' + e.message.slice(0, 200)); try { await db.exec('rollback'); } catch {} }
};
for (const f of files.filter(f => f <= MIG)) await run(f);
let fails = 0; const ok = (c, m) => { console.log(c ? 'PASS' : 'FAIL', m); if (!c) fails++; };
// 0004 cần gói trên máy chủ (Đồng bộ dữ liệu) nên báo lỗi trên DB trống — đúng thiết kế.
const bad = errs.filter(e => e.startsWith('20261211') && !e.startsWith('202612110004'));
ok(!bad.length, 'migration 202612110002 / 0003 / 0005 chạy được ' + bad.join(' | '));
await run(files.find(f => f.startsWith(MIG)));
ok(!errs.some(e => e.startsWith(MIG)), 'chạy lại 0005 được');
const A = '00000000-0000-0000-0000-0000000000a1', B = '00000000-0000-0000-0000-0000000000b1', C = '00000000-0000-0000-0000-0000000000c1', S = '00000000-0000-0000-0000-0000000000d1';
for (const [u, e] of [[A, 'bilacracetesta@gmail.com'], [B, 'bilacracetestb@gmail.com'], [C, 'bilacracetestc@gmail.com'], [S, 'bilacracetests@gmail.com']]) {
  await db.query(`insert into auth.users(id, email) values ($1, $2)`, [u, e]);
  await db.query(`select public.fco_wallet_lock($1::uuid)`, [u]);
  await db.query(`insert into public.fco_verified_accounts(user_id) values ($1::uuid)`, [u]);
}
async function as(U, sql) {
  await db.exec(`reset role; select set_config('test.uid', '${U}', false); set role authenticated;`);
  try { return Object.values((await db.query(sql)).rows[0])[0]; } finally { await db.exec('reset role'); }
}
const setPts = (u, p) => db.query(`update public.fco_wallets set bilac_points = $2 where user_id = $1::uuid`, [u, p]);
// Điểm cũ (đợt tháng 11) có sẵn trước khi đua: không tính; chỉ phần tăng thêm.
await db.exec(`alter table public.fco_wallets disable trigger fco_wallets_bilac_race`);
await setPts(A, 5000);
await db.exec(`alter table public.fco_wallets enable trigger fco_wallets_bilac_race`);
await setPts(A, 5030);               // +30
await setPts(B, 30);                 // +30, tới sau A
await setPts(C, 12); await setPts(C, 10); await setPts(C, 15);   // +12, giảm không trừ, +5 → 17
let t = await as(A, 'select public.fco_bilac_race_top()');
ok(t.ended === false && t.endsAt === Date.parse('2026-12-18T00:00:00+07:00'), 'chưa chốt, kết thúc 0h 18/12 giờ VN');
ok(t.top.map(r => r.points).join() === '30,30,17' && t.top[0].mine && t.top[0].rank === 1, 'xếp theo điểm đợt này (bỏ 5.000 điểm cũ), bằng điểm ai tới trước xếp trên: ' + JSON.stringify(t.top.map(r => [r.rank, r.points])));
ok(t.me.points === 30 && t.me.rank === 1, 'hạng của A = 1');
const tc = await as(C, 'select public.fco_bilac_race_top()');
ok(tc.me.points === 17 && tc.me.rank === 3 && Array.isArray(tc.rewards) && tc.rewards.length === 0, 'C hạng 3, chưa có quà (người dùng gửi sau)');
// Acc phụ không lên bảng.
const subOk = (await db.query(`select to_regclass('public.fco_sub_accounts') is not null as ok`)).rows[0].ok;
if (subOk) {
  await db.query(`insert into public.fco_sub_accounts(user_id) values ($1::uuid)`, [S]);
  await db.exec(`alter table public.fco_wallets disable trigger user`);
  await db.query(`update public.fco_wallets set bilac_points = 999 where user_id = $1::uuid`, [S]);
  await db.exec(`alter table public.fco_wallets enable trigger user`);
  await db.query(`insert into public.fco_bilac_race_points(user_id, points) values ($1::uuid, 999)`, [S]);
  const ts = await as(A, 'select public.fco_bilac_race_top()');
  ok(!ts.top.some(r => r.points === 999), 'acc phụ không vào bảng');
}
// Chốt: thêm quà hạng 1, 2; quá giờ → gửi Quà từ Admin, bảng đóng băng, điểm sau giờ không tính.
await db.exec(`insert into public.fco_bilac_race_rewards(rank, rewards) values (1, '[{"bp":1000}]'), (2, '[{"fc":10}]')`);
await db.exec(`update public.fco_bilac_race set ends_at = now() - interval '1 minute' where id = 1`);
await setPts(C, 500);                // sau giờ: không cộng
t = await as(B, 'select public.fco_bilac_race_top()');
ok(t.ended === true && t.top.length === 3 && t.me.rank === 2, 'đã chốt: bảng 3 người, B hạng 2');
const gifts = (await db.query(`select user_id, rewards, note from public.fco_admin_gifts order by id`)).rows;
ok(gifts.length === 2 && gifts[0].user_id === A && gifts[0].note === 'Quà Top 1 Đua top Bi Lắc' && gifts[1].user_id === B, 'gửi quà Top 1 / Top 2 vào Quà từ Admin, hạng 3 chưa có quà thì không gửi');
const cPts = Number((await db.query(`select points from public.fco_bilac_race_points where user_id = $1::uuid`, [C])).rows[0].points);
ok(cPts === 17, 'điểm sau giờ kết thúc không tính');
await as(A, 'select public.fco_bilac_race_top()');
ok((await db.query(`select count(*)::int n from public.fco_admin_gifts`)).rows[0].n === 2, 'chỉ chốt một lần');
await db.exec(`reset role; set role anon;`);
let denied = false; try { await db.query('select public.fco_bilac_race_top()'); } catch { denied = true; }
await db.exec('reset role');
ok(denied, 'anon không gọi được');
// 202612110006: quà Top 1–9 từ bảng người dùng. DB trống chưa có gói blt-* → báo thiếu gói (đúng thiết kế); bỏ khối kiểm gói thì điền đủ, chạy lại được.
const MIG6 = files.find(f => f.startsWith('202612110006'));
const sql6 = readFileSync(`${dir}/${MIG6}`, 'utf8');
let guard = ''; try { await db.exec(sql6); } catch (e) { guard = e.message; try { await db.exec('rollback'); } catch {} }
ok(/Chưa có gói blt-/.test(guard), '0006 chặn khi máy chủ chưa có gói blt-*');
const noGuard = sql6.replace(/do \$\$\ndeclare missing text;[\s\S]*?end \$\$;\n/, '');
await db.exec(noGuard); await db.exec(noGuard);
const rw = (await db.query(`select rank, rewards from public.fco_bilac_race_rewards order by rank`)).rows;
ok(rw.length === 9 && rw.map(r => r.rank).join() === '1,2,3,4,5,6,7,8,9', 'quà Top 1–9 (bảng không có Top 10)');
ok(rw.every(r => r.rewards.length === 4 && r.rewards.slice(0, 3).every(x => /^blt-/.test(x.pack) && x.count === 1)), 'mỗi hạng 3 gói blt-* + BP');
ok(rw[0].rewards[3].bp === 10000000000000 && rw[8].rewards[3].bp === 2000000000000, 'BP: Top 1 = 10.000 tỷ, Top 9 = 2.000 tỷ');
console.log(fails ? `${fails} FAIL` : 'ALL PASS');
process.exit(fails ? 1 : 0);