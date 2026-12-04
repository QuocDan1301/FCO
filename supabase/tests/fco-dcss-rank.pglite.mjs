// Đường chuyền siêu sao · BXH ngày + BXH tổng (202612040019_fco_dcss_rank.sql). Chạy: node supabase/tests/fco-dcss-rank.pglite.mjs <thư mục dự án>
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
const strip = text => text.replace(/do \$\$\nbegin\n  if \(select count\(\*\) from public\.fco_cat_packs[\s\S]*?end \$\$;\n/, '');
for (const f of readdirSync(dir).filter(f => f.endsWith('.sql')).sort()) {
  let text = readFileSync(`${dir}/${f}`, 'utf8').replace(/\r\n/g, '\n');
  if (f.startsWith('202611220004')) text = text.replace(/if n > 0 then raise exception/, 'if false then raise exception');
  if (f.startsWith('20261122000') || f.startsWith('202612040002') || f.startsWith('202612040004') || f.startsWith('202612040006') || f.startsWith('202612040009')) text = strip(text);
  if (f.startsWith('202612040011')) text = text.replace('if n < 59 then', 'if false then');
  if (f.startsWith('202612040014')) text = text.replace('if not exists (select 1 from public.fco_cat_players where id = 4684) then', 'if false then');
  if (f.startsWith('202612040016') || f.startsWith('202612040019')) text = text.replaceAll('if have < need then', 'if false then'); // máy thử không có gói dcssm-* / dcsst-* / thẻ EL
  if (f.startsWith('202612040021')) text = text.replace("if not exists (select 1 from public.fco_cat_packs where id = 'dcsst-tkl-c5-13') then", 'if false then'); // máy thử không có gói dcsst-tkl-c5-13
  if (f.startsWith('202612040022')) text = text.replace("'dcsst-tkl-c5-13')) < 3 then", "'dcsst-tkl-c5-13')) < 0 then"); // máy thử không có gói dcsst-ty26-all-12 / c4-11
  try { await db.exec(text); } catch (e) { errs.push(f + ': ' + e.message.slice(0, 200)); try { await db.exec('rollback'); } catch {} }
}
let fails = 0; const ok = (c, m) => { console.log(c ? 'PASS' : 'FAIL', m); if (!c) fails++; };
ok(!errs.some(e => e.startsWith('20261204')), `Migration DCSS chạy được ${errs.filter(e => e.startsWith('20261204')).join(' ')}`);
const as = uid => db.query(`select set_config('test.uid', $1, false)`, [uid]);
const call = async (uid, sql, params = []) => { await as(uid); try { return { r: (await db.query(`select ${sql} as r`, params)).rows[0].r }; } catch (e) { return { e: e.message } } };
const id = n => `00000000-0000-0000-0000-0000000001${String(n).padStart(2, '0')}`;
const mk = async (n) => {
  await db.query(`insert into auth.users(id, email) values ($1, $2)`, [id(n), `dcssrank${n}@gmail.com`]);
  await as(id(n)); await db.query(`select public.fco_wallet_lock(auth.uid())`);
  await db.query(`update public.fco_wallets set fc = 100000000 where user_id = $1`, [id(n)]);
  await db.query(`insert into public.fco_dcss_players (user_id, first_done) values ($1, true) on conflict do nothing`, [id(n)]);
};
const add = (n, pts) => db.query(`update public.fco_dcss_players set points = points + $2 where user_id = $1`, [id(n), pts]);
const dayPts = async n => Number((await db.query(`select coalesce(sum(points), 0) p from public.fco_dcss_day_points where user_id = $1`, [id(n)])).rows[0].p);
const allPts = async n => Number((await db.query(`select coalesce(sum(points), 0) p from public.fco_dcss_all_points where user_id = $1`, [id(n)])).rows[0].p);
const sleep = ms => new Promise(r => setTimeout(r, ms));

const rw = (await db.query(`select board, rank, rewards from public.fco_dcss_rank_rewards order by board, rank`)).rows;
ok(rw.length === 20 && rw.every(r => r.rewards.length === 4), 'Quà BXH: 10 hạng ngày + 10 hạng tổng, mỗi hạng 4 quà');
ok(rw.find(r => r.board === 'day' && r.rank === 5).rewards.map(x => x.pack ?? x.bp).join() === 'dcsst-el131,dcsst-tkl-c5-13,dcsst-ty26-all-12,600000000000', 'Top 5 ngày (0021 + 0022): EL 131+, TKL Chỉ định 5 (+13), 26TY All (+12), 600 tỷ BP');
ok(rw.find(r => r.board === 'day' && r.rank === 6).rewards[2].pack === 'dcsst-ty26-c4-11', 'Top 6 ngày (0022): 26TY Chỉ định 4 (+11)');
ok(JSON.stringify(rw.find(r => r.board === 'day' && r.rank === 1).rewards) === JSON.stringify([{ pack: 'dcsst-el135', count: 1 }, { pack: 'dcsst-tkl-c1-13', count: 1 }, { pack: 'dcsst-ty26-c5-12', count: 1 }, { bp: 1000000000000 }]), 'Top 1 ngày: EL 135+, TKL chỉ định 1, 26TY chỉ định 5, 1.000 tỷ BP');

for (const n of [1, 2, 3, 4, 5]) await mk(n);
// 1. Sự kiện đóng: cộng điểm không lên bảng (admin chơi thử).
await db.query(`update public.fco_dcss_state set open = false where id = 1`);
await add(1, 50);
ok(await dayPts(1) === 0 && await allPts(1) === 0, 'Sự kiện đóng: điểm không vào BXH');
await db.query(`update public.fco_dcss_state set open = true where id = 1`);

// 2. Cộng điểm: ngày + tổng; bằng điểm thì ai đạt trước xếp trên.
await add(1, 100); await sleep(20); await add(2, 300); await sleep(20); await add(3, 100); await sleep(20); await add(4, 40);
ok(await dayPts(1) === 100 && await allPts(1) === 100 && await dayPts(2) === 300, 'Điểm tăng thêm vào BXH ngày + BXH tổng (chỉ phần tăng, không tính 50 điểm lúc đóng)');
// Acc phụ + tài khoản bị khoá.
await db.query(`insert into public.fco_sub_accounts (user_id) values ($1)`, [id(5)]);
await add(5, 999);
ok(await allPts(5) === 0, 'Acc phụ: không ghi điểm BXH');
await db.query(`update auth.users set banned_until = now() + interval '1 day' where id = $1`, [id(4)]);
let r = (await call(id(1), `public.fco_dcss_top()`)).r;
ok(r && r.day.top.map(x => x.points).join(',') === '300,100,100' && r.day.top[1].mine === true && r.day.top[2].mine === false, `BXH ngày: 300 / 100 (đạt trước) / 100, bỏ tài khoản khoá (${r?.day.top.map(x => x.points)})`);
ok(r.day.me.rank === 2 && r.day.me.points === 100 && r.all.me.rank === 2 && !r.all.ended, 'Hạng của tôi: #2 cả hai bảng');
ok(!JSON.stringify(r).includes(id(2)), 'Không lộ uid người khác');
await db.query(`update auth.users set banned_until = null where id = $1`, [id(4)]);

// 3. Chơi thật (fco_dcss_play_cards) cũng lên bảng qua trigger.
const before = await allPts(3);
const play = (await call(id(3), `public.fco_dcss_play_cards(10)`)).r;
const got = play.plays.reduce((s, p) => s + p.points, 0);
ok(await allPts(3) - before === got && got > 0, `Lượt chơi thật cộng ${got} điểm vào BXH tổng`);

// 4. Sang ngày mới: chốt BXH hôm qua, trao quà Top 10, tin LIVE top 3.
await db.exec(`update public.fco_dcss_day_points set day = day - 1 where true; update public.fco_dcss_rank_days set day = day - 1 where true`);
r = (await call(id(2), `public.fco_dcss_top()`)).r;
const days = (await db.query(`select * from public.fco_dcss_rank_days order by day`)).rows;
ok(days.length === 1 && days[0].settled_at && days[0].winners.length === 4 && days[0].winners[0].uid === id(2), 'Ngày cũ đã chốt, lưu Top (4 người có điểm)');
const gifts = (await db.query(`select user_id, rewards, note from public.fco_admin_gifts order by id`)).rows;
ok(gifts.length === 4 && gifts[0].user_id === id(2) && gifts[0].note.includes('Top 1 BXH ngày') && gifts[0].rewards[0].pack === 'dcsst-el135', `Quà Top ngày vào "Quà từ Admin" (${gifts.length} phần, ${gifts[0]?.note})`);
ok(r.day.top.length === 0 && r.day.me.points === 0, 'BXH ngày hôm nay trống sau khi chốt');
r = (await call(id(2), `public.fco_dcss_top()`)).r;
ok((await db.query(`select count(*) n from public.fco_admin_gifts`)).rows[0].n == 4, 'Gọi lại không trao quà lần 2');
const live = (await db.query(`select count(*) n from public.fco_live_feed where text like '%BXH ngày%'`)).rows[0].n;
ok(Number(live) === 3, `Tin LIVE cho Top 1–3 (${live})`);

// 5. Hết sự kiện: chốt BXH tổng, điểm sau đó không tính.
await add(1, 5);
await db.query(`update public.fco_dcss_rank_cfg set ends_at = now() - interval '1 second' where id = 1`);
r = (await call(id(1), `public.fco_dcss_top()`)).r;
const allGifts = (await db.query(`select user_id, rewards, note from public.fco_admin_gifts where note like '%BXH tổng%' order by id`)).rows;
ok(r.all.ended && r.all.top[0].points === 300 && allGifts.length === 4 && allGifts[0].rewards[3].bp === 10000000000000, `BXH tổng chốt: Top 1 nhận 10.000 tỷ BP (${allGifts.length} phần quà)`);
ok(r.all.me.rank != null && r.all.top.some(x => x.mine), 'BXH tổng đã chốt vẫn hiện hạng của tôi');
const p1 = await allPts(1); await add(1, 50);
ok(await allPts(1) === p1, 'Sau giờ kết thúc: điểm không cộng vào BXH');

// 6. Reset tài khoản (xoá dòng người chơi) xoá điểm xếp hạng.
await db.query(`delete from public.fco_dcss_players where user_id = $1`, [id(3)]);
ok(await allPts(3) === 0 && await dayPts(3) === 0, 'Xoá tiến trình DCSS (reset) xoá điểm BXH');

// 7. Quyền.
const priv = (await db.query(`select has_function_privilege('authenticated', 'public.fco_dcss_top()', 'execute') a, has_function_privilege('anon', 'public.fco_dcss_top()', 'execute') b,
  has_function_privilege('authenticated', 'public.fco_dcss_rank_tick()', 'execute') c, has_function_privilege('authenticated', 'public.fco_dcss_rank_award(text, jsonb, text)', 'execute') d,
  has_table_privilege('authenticated', 'public.fco_dcss_all_points', 'select') e`)).rows[0];
ok(priv.a && !priv.b && !priv.c && !priv.d && !priv.e, 'Quyền: người chơi chỉ gọi fco_dcss_top; bảng điểm + hàm nội bộ khoá');

console.log(fails ? `${fails} FAIL` : 'ALL PASS');
process.exit(fails ? 1 : 0);