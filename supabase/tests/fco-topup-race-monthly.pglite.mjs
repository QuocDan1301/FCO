// Top Đặc Huấn hàng tháng 3 chặng — 202612020001_fco_topup_race_monthly.sql trên PGlite, áp mọi migration theo thứ tự.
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
for (const f of readdirSync(dir).filter(f => f.endsWith('.sql')).sort()) {
  // Bỏ bước chặn 'chưa đồng bộ gói ctp-*' (máy thử không có dữ liệu kho thẻ).
  let text = readFileSync(`${dir}/${f}`, 'utf8');
  if (f.startsWith('202611220004')) text = text.replace(/if n > 0 then raise exception/, 'if false then raise exception');
  if (f.startsWith('20261122000')) text = text.replace(/do \$\$\nbegin\n  if \(select count\(\*\) from public\.fco_cat_packs[\s\S]*?end \$\$;\n/, '');
  try { await db.exec(text); } catch (e) { errs.push(f + ': ' + e.message.slice(0, 160)); try { await db.exec('rollback'); } catch {} }
}
let fails = 0; const ok = (c, m) => { console.log(c ? 'PASS' : 'FAIL', m); if (!c) fails++; };
ok(!errs.some(e => e.startsWith('202612020001')), 'Migration 202612020001 chạy được ' + errs.filter(e => e.startsWith('202612020001')).join(' | '));
const one = async (sql, p) => Object.values((await db.query(sql, p)).rows[0])[0];
const as = uid => db.query(`select set_config('test.uid', $1, false)`, [uid]);
// Chặng theo ngày (giờ VN).
const st = async at => (await db.query(`select stage_key, idx, name, to_char(starts_at at time zone 'Asia/Ho_Chi_Minh', 'DD/MM HH24:MI') s, to_char(ends_at at time zone 'Asia/Ho_Chi_Minh', 'DD/MM HH24:MI') e from public.fco_topup_stage($1::timestamptz)`, [at])).rows[0];
let s = await st('2026-12-01 00:00+07'); ok(s.idx === 1 && s.name === 'Khởi động' && s.s === '01/12 00:00' && s.e === '11/12 00:00' && s.stage_key === '202612-1', 'Khởi động 1/12 → hết 10/12 ' + JSON.stringify(s));
s = await st('2026-12-10 23:59+07'); ok(s.idx === 1, '23:59 ngày 10 vẫn là Khởi động');
s = await st('2026-12-11 00:00+07'); ok(s.idx === 2 && s.name === 'Tăng tốc' && s.s === '11/12 00:00' && s.e === '22/12 00:00', 'Tăng tốc 11/12 → hết 21/12 ' + JSON.stringify(s));
s = await st('2026-12-22 00:00+07'); ok(s.idx === 3 && s.name === 'Tổng kết' && s.s === '22/12 00:00' && s.e === '01/01 00:00', 'Tổng kết 22/12 → hết 31/12 ' + JSON.stringify(s));
s = await st('2026-12-01 06:59+07'); ok(s.idx === 1 && s.stage_key === '202612-1', 'mốc ngày theo giờ VN, không theo UTC');
s = await st('2027-02-25 12:00+07'); ok(s.idx === 3 && s.e === '01/03 00:00', 'tháng 2: Tổng kết tới hết 28/2');
s = await st('2026-11-30 23:59+07'); ok(s.stage_key === '202611-3', 'tháng trước vẫn tính được chặng');
// Người chơi: A (admin), U, V, W, X (acc phụ), K (khoá).
const A = '00000000-0000-0000-0000-0000000000a1', U = '00000000-0000-0000-0000-0000000000d1', V = '00000000-0000-0000-0000-0000000000d2', W = '00000000-0000-0000-0000-0000000000d3', K = '00000000-0000-0000-0000-0000000000d4';
await db.query(`insert into auth.users(id, email) values ($1, 'raceadminx@gmail.com'), ($2, 'raceplayeru@gmail.com'), ($3, 'raceplayerv@gmail.com'), ($4, 'raceplayerw@gmail.com'), ($5, 'raceplayerk@gmail.com')`, [A, U, V, W, K]);
await db.query('insert into public.fco_admins(user_id) values ($1)', [A]);
await db.query(`insert into public.fco_verified_accounts(user_id) values ($1), ($2), ($3) on conflict do nothing`, [U, V, W]); // từ 202612100020 phải xác nhận tài khoản
for (const x of [A, U, V, W, K]) await db.query(`select public.fco_wallet_lock($1)`, [x]);
await db.query(`update auth.users set banned_until = now() + interval '1 day' where id = $1`, [K]);
const pay = (u, fc, at) => db.query(`insert into public.fco_fc_ledger(user_id, delta, balance, reason, detail, created_at) values ($1, $2, 0, 'admin', '{}', $3::timestamptz)`, [u, fc, at]);
// Chặng đang chạy hôm nay: nạp trong chặng hiện tại + một lần trước chặng (không tính).
const cur = (await db.query(`select * from public.fco_topup_stage(now())`)).rows[0];
const inCur = new Date(new Date(cur.starts_at).getTime() + 60_000).toISOString();
const before = new Date((await db.query(`select date_trunc('month', now() at time zone 'Asia/Ho_Chi_Minh') at time zone 'Asia/Ho_Chi_Minh' t`)).rows[0].t.getTime() - 60_000).toISOString(); // cuối tháng trước: chặng Tổng kết cộng cả tháng (202612060006) nên phải lùi ra ngoài tháng
await pay(U, 30000, inCur);          // 45.000 điểm
await pay(V, 25000, inCur);          // 37.500 điểm
await pay(V, 90000, before);         // trước chặng: không tính
await pay(W, 10000, inCur);          // 15.000 điểm < 30.000: không vào bảng
await pay(A, 99000, inCur);          // admin: bỏ
await pay(K, 99000, inCur);          // khoá: bỏ
await as(U);
let t = await one(`select public.fco_topup_top()`);
ok(t.stage.index === cur.idx && t.current === cur.idx && t.stages.length === 3 && t.stages.map(x => x.name).join() === 'Khởi động,Tăng tốc,Tổng kết', 'trả chặng đang chạy + 3 chặng của tháng ' + JSON.stringify(t.stage));
ok(t.top.length === 2 && t.top[0].mine && t.top[0].points === 45000 && t.top[1].points === 37500, 'bảng chặng: chỉ điểm trong chặng, bỏ admin / acc khoá / người dưới ngưỡng ' + JSON.stringify(t.top.map(r => r.points)));
ok(t.me.rank === 1 && t.me.points === 45000 && !t.ended && !t.upcoming, 'hạng của mình');
ok(!JSON.stringify(t).includes('amount'), 'bảng công khai không lộ số FC nạp');
await as(W);
t = await one(`select public.fco_topup_top()`);
ok(t.me.rank === null && t.me.points === 15000 && t.minPoints === 30000, 'chưa đủ 30.000 điểm: không có hạng nhưng thấy điểm của mình');
if (cur.idx < 3) {
  t = await one(`select public.fco_topup_top(3)`);
  ok(t.upcoming && t.top.length === 0 && t.stage.name === 'Tổng kết', 'xem chặng chưa tới: bảng trống, upcoming');
}
let bad = ''; try { await db.query(`select public.fco_topup_top(4)`); } catch (e) { bad = e.message; } ok(bad.includes('FCO_BAD_REQUEST'), 'chặng 4 bị chặn');
// Trao quà chặng đã hết: lùi tháng đầu về 11/2026 để thử với các chặng tháng 11 (đã hết).
await db.query(`create or replace function public.fco_topup_stage_first() returns timestamp language sql immutable set search_path = '' as $$ select timestamp '2026-11-01 00:00' $$`);
await pay(U, 20000, '2026-11-05 10:00+07'); await pay(V, 40000, '2026-11-06 10:00+07');   // chặng 1 tháng 11: V hạng 1, U hạng 2
await pay(U, 50000, '2026-11-25 10:00+07');                                             // chặng 3 tháng 11: U hạng 1
ok(Number(await one(`select public.fco_topup_stage_settle()`)) === 0, 'chưa có quà: chưa trao, chưa đánh dấu xong');
await db.query(`insert into public.fco_topup_stage_rewards(stage, rank_from, rank_to, rewards) values (1, 1, 1, '[{"bp": 111}]'), (1, 2, 50, '[{"bp": 22}]'), (3, 1, 50, '[{"bp": 3}]')`);
const n = Number(await one(`select public.fco_topup_stage_settle()`));
const gifts = (await db.query(`select user_id, rewards, note from public.fco_admin_gifts order by id`)).rows;
// Chặng 3 tháng 11 còn có lần nạp 90.000 FC của V lúc 23:59 30/11 (lần "trước chặng" ở trên) → V hạng 1, U hạng 2.
ok(n === 4 && gifts.length === 4, `trao 4 phần quà (Khởi động 11/2026: V, U; Tổng kết 11/2026: V, U) — ${n}`);
ok(gifts.some(g => g.user_id === V && g.rewards[0].bp === 111 && g.note.includes('11/2026 · chặng Khởi động · Hạng 1')), 'V hạng 1 chặng Khởi động 11/2026 ' + gifts.map(g => g.note).join(' | '));
ok(gifts.some(g => g.user_id === U && g.rewards[0].bp === 22) && gifts.some(g => g.user_id === U && g.note.endsWith('Tổng kết · Hạng 2')) && gifts.some(g => g.user_id === V && g.note.endsWith('Tổng kết · Hạng 1')), 'U hạng 2 Khởi động; Tổng kết: V hạng 1, U hạng 2');
ok(Number(await one(`select public.fco_topup_stage_settle()`)) === 0 && (await db.query(`select 1 from public.fco_admin_gifts`)).rows.length === 4, 'gọi lại không trao lặp');
ok(Number(await one(`select count(*) from public.fco_topup_stage_settled where stage_key like '202611-%'`)) === 2, 'chặng 2 tháng 11 chưa có quà nên chưa đánh dấu xong');
await as(V);
t = await one(`select public.fco_topup_top()`);
ok(t.month === new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Ho_Chi_Minh', month: '2-digit', year: 'numeric' }).format(new Date()), 'tháng đang chạy ' + t.month);
// Chạy lại migration không lỗi.
let rerun = ''; try { await db.exec(readFileSync(`${dir}/202612020001_fco_topup_race_monthly.sql`, 'utf8')); } catch (e) { rerun = e.message; }
ok(!rerun, 'chạy lại migration không lỗi ' + rerun);
console.log(fails ? `CÓ ${fails} LỖI` : 'TẤT CẢ ĐẠT'); process.exit(fails ? 1 : 0);