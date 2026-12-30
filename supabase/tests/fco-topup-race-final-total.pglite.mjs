// Chặng Tổng kết tính tổng cả 3 chặng — 202612060006_fco_topup_race_final_total.sql trên PGlite, áp mọi migration theo thứ tự.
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
const one = async (sql, p) => Object.values((await db.query(sql, p)).rows[0])[0];
ok(!errs.some(e => e.startsWith('202612060006')), 'Migration 202612060006 chạy được ' + errs.filter(e => e.startsWith('202612060006')).join(' | '));
const F = `${dir}/202612060006_fco_topup_race_final_total.sql`;
let rerun = ''; try { await db.exec(readFileSync(F, 'utf8')); } catch (e) { rerun = e.message; try { await db.exec('rollback'); } catch {} }
ok(!rerun, 'chạy lại lần 2 không lỗi ' + rerun);
const top = (await db.query(`select pg_get_functiondef('public.fco_topup_top(integer)'::regprocedure) d`)).rows[0].d;
ok((top.match(/fco_topup_race_rows_in\(public\.fco_topup_stage_count_from\(st\.starts_at, st\.idx\), st\.ends_at\)/g) ?? []).length === 2 && top.includes('fco_topup_race_amounts_in(public.fco_topup_stage_count_from(st.starts_at, st.idx), st.ends_at)') && !top.includes('rows_in(st.starts_at'), 'fco_topup_top: bảng + điểm của mình tính từ mốc mới');
const cf = async (at, idx) => one(`select to_char(public.fco_topup_stage_count_from(s.starts_at, s.idx) at time zone 'Asia/Ho_Chi_Minh', 'DD/MM HH24:MI') from public.fco_topup_stage($1::timestamptz, $2) s`, [at, idx]);
ok(await cf('2026-12-25 12:00+07', 3) === '01/12 00:00' && await cf('2026-12-25 12:00+07', 2) === '11/12 00:00' && await cf('2026-12-05 12:00+07', 1) === '01/12 00:00', 'mốc tính điểm: Tổng kết từ 0h ngày 1, Tăng tốc từ ngày 11, Khởi động từ ngày 1');
ok(await cf('2027-02-25 12:00+07', 3) === '01/02 00:00', 'tháng 2: Tổng kết tính từ 01/02');
// Người chơi + nạp trong tháng 11 (lùi tháng đầu về 11/2026 để thử chặng đã hết).
const U = '00000000-0000-0000-0000-0000000000f1', V = '00000000-0000-0000-0000-0000000000f2', W = '00000000-0000-0000-0000-0000000000f3';
await db.query(`insert into auth.users(id, email) values ($1, 'finaltotalu@gmail.com'), ($2, 'finaltotalv@gmail.com'), ($3, 'finaltotalw@gmail.com')`, [U, V, W]); await db.query(`insert into public.fco_verified_accounts(user_id) values ($1), ($2), ($3) on conflict do nothing`, [U, V, W]);
for (const x of [U, V, W]) await db.query(`select public.fco_wallet_lock($1)`, [x]);
const pay = (u, fc, at) => db.query(`insert into public.fco_fc_ledger(user_id, delta, balance, reason, detail, created_at) values ($1, $2, 0, 'admin', '{}', $3::timestamptz)`, [u, fc, at]);
await db.query(`create or replace function public.fco_topup_stage_first() returns timestamp language sql immutable set search_path = '' as $$ select timestamp '2026-11-01 00:00' $$`);
await pay(U, 30000, '2026-11-03 10:00+07');   // Khởi động: 45.000 điểm
await pay(U, 10000, '2026-11-15 10:00+07');   // Tăng tốc: 15.000 điểm (dưới ngưỡng ở chặng 2)
await pay(V, 25000, '2026-11-24 10:00+07');   // Tổng kết: 37.500 điểm
await pay(W, 15000, '2026-11-02 10:00+07'); await pay(W, 6000, '2026-11-26 10:00+07');   // 22.500 + 9.000: mỗi chặng dưới ngưỡng, cộng cả tháng 31.500
await db.query(`delete from public.fco_topup_stage_rewards`);
await db.query(`insert into public.fco_topup_stage_rewards(stage, rank_from, rank_to, rewards) values (1, 1, 50, '[{"bp": 1}]'), (2, 1, 50, '[{"bp": 2}]'), (3, 1, 1, '[{"bp": 31}]'), (3, 2, 2, '[{"bp": 32}]'), (3, 3, 50, '[{"bp": 33}]')`);
await one(`select public.fco_topup_stage_settle()`);
const g = (await db.query(`select user_id, rewards, note from public.fco_admin_gifts where note like '%11/2026%' order by note`)).rows;
const fin = g.filter(x => x.note.includes('Tổng kết'));
ok(fin.length === 3 && fin.find(x => x.user_id === U)?.note.endsWith('Hạng 1') && fin.find(x => x.user_id === V)?.note.endsWith('Hạng 2') && fin.find(x => x.user_id === W)?.note.endsWith('Hạng 3'),
  'Tổng kết = tổng cả tháng: U 60.000 hạng 1, V 37.500 hạng 2, W 31.500 (mỗi chặng dưới ngưỡng) hạng 3 — ' + fin.map(x => x.note.split('· ').pop()).join(', '));
const k1 = g.filter(x => x.note.includes('Khởi động')), k2 = g.filter(x => x.note.includes('Tăng tốc'));
ok(k1.length === 1 && k1[0].user_id === U && k2.length === 0, 'Khởi động / Tăng tốc vẫn chỉ tính trong chặng (Khởi động: U; Tăng tốc: không ai đủ ngưỡng)');
const awarded = (await db.query(`select user_id, points from public.fco_topup_stage_awarded where stage_key = '202611-3' order by rank`)).rows;
ok(awarded.map(a => Number(a.points)).join() === '60000,37500,31500', 'điểm ghi sổ chặng Tổng kết là điểm cả tháng ' + awarded.map(a => a.points).join());
await db.query(`select set_config('test.uid', $1, false)`, [U]);
const t = await one(`select public.fco_topup_top(3)`);
const startMonth = Date.parse(new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh', year: 'numeric', month: '2-digit' }).format(new Date()) + '-01T00:00:00+07:00');
ok(t.stage.index === 3 && t.stage.countFrom === startMonth && t.stage.countFrom < t.startsAt, 'fco_topup_top(3) trả stage.countFrom = 0h ngày 1 tháng này');
const t1 = await one(`select public.fco_topup_top(1)`);
ok(t1.stage.countFrom === t1.startsAt, 'chặng Khởi động: countFrom = lúc bắt đầu chặng');
console.log(fails ? `CÓ ${fails} LỖI` : 'TẤT CẢ ĐẠT'); process.exit(fails ? 1 : 0);
