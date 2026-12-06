// Quà Top Đặc Huấn tháng 12/2026 theo chặng — 202612060004_fco_topup_race_t12_rewards.sql trên PGlite, áp mọi migration theo thứ tự.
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
  if (f.startsWith('202612060004')) text = text.replace(/\) < 76 then/, ') < 0 then'); // máy thử không có gói tdhm-* (bước chặn thử riêng ở dưới)
  try { await db.exec(text); } catch (e) { errs.push(f + ': ' + e.message.slice(0, 160)); try { await db.exec('rollback'); } catch {} }
}
let fails = 0; const ok = (c, m) => { console.log(c ? 'PASS' : 'FAIL', m); if (!c) fails++; };
const one = async (sql, p) => Object.values((await db.query(sql, p)).rows[0])[0];
ok(!errs.some(e => e.startsWith('202612060004')), 'Migration 202612060004 chạy được ' + errs.filter(e => e.startsWith('202612060004')).join(' | '));
const rows = (await db.query(`select stage, rank_from, rank_to, rewards from public.fco_topup_stage_rewards order by stage, rank_from`)).rows;
ok(rows.length === 30 && [1, 2, 3].every(s => rows.filter(r => r.stage === s).map(r => r.rank_from).join() === '1,2,3,4,5,6,7,8,9,10') && rows.every(r => r.rank_to === r.rank_from), '3 chặng × Top 1–10, mỗi hạng một dòng');
ok(rows.every(r => r.rewards.length === 3 && r.rewards.every(w => w.pack.startsWith('tdhm-') && w.count === 1)), 'mỗi hạng 3 gói tdhm-*');
ok(rows[0].rewards.map(w => w.pack).join() === 'tdhm-dr-c5-13,tdhm-ws-c5-13,tdhm-ip-c5-8', 'Top 1 Khởi động: DR / WS chỉ định 5 (+13), IP chỉ định 5 (+8)');
ok(rows[20].rewards.map(w => w.pack).join() === 'tdhm-my-c5-5,tdhm-ip-c5-9,tdhm-tsu-c5-12', 'Top 1 Tổng kết: MY 5 (+5), IP 5 (+9), TSUBASA 5 (+12)');
// Bước chặn: máy chủ chưa Đồng bộ gói tdhm-* thì báo lỗi, không đổi bảng quà.
const text = readFileSync(`${dir}/202612060004_fco_topup_race_t12_rewards.sql`, 'utf8');
let guard = ''; try { await db.exec(text); } catch (e) { guard = e.message; try { await db.exec('rollback'); } catch {} }
ok(guard.includes('Chưa có đủ 76 gói tdhm-*') && Number(await one('select count(*) from public.fco_topup_stage_rewards')) === 30, 'chưa Đồng bộ gói: báo lỗi, bảng quà giữ nguyên — ' + guard.slice(0, 80));
// Trao quà: thử với chặng Khởi động tháng 11 (đã hết) bằng cách lùi tháng đầu về 11/2026; bảng quà dùng chung mọi tháng.
const A = '00000000-0000-0000-0000-0000000000e1', B = '00000000-0000-0000-0000-0000000000e2', C = '00000000-0000-0000-0000-0000000000e3';
await db.query(`insert into auth.users(id, email) values ($1, 'tdhmplayera@gmail.com'), ($2, 'tdhmplayerb@gmail.com'), ($3, 'tdhmplayerc@gmail.com')`, [A, B, C]);
for (const x of [A, B, C]) await db.query(`select public.fco_wallet_lock($1)`, [x]);
const pay = (u, fc, at) => db.query(`insert into public.fco_fc_ledger(user_id, delta, balance, reason, detail, created_at) values ($1, $2, 0, 'admin', '{}', $3::timestamptz)`, [u, fc, at]);
await db.query(`create or replace function public.fco_topup_stage_first() returns timestamp language sql immutable set search_path = '' as $$ select timestamp '2026-11-01 00:00' $$`);
await pay(A, 50000, '2026-11-03 10:00+07'); await pay(B, 30000, '2026-11-04 10:00+07'); await pay(C, 1000, '2026-11-05 10:00+07');
const n = Number(await one(`select public.fco_topup_stage_settle()`));
const gifts = (await db.query(`select user_id, rewards, note from public.fco_admin_gifts where note like '%11/2026 · chặng Khởi động%'`)).rows;
ok(gifts.length === 2 && gifts.find(g => g.user_id === A)?.rewards.map(w => w.pack).join() === 'tdhm-dr-c5-13,tdhm-ws-c5-13,tdhm-ip-c5-8' && gifts.find(g => g.user_id === B)?.rewards[0].pack === 'tdhm-dr-c7-13' && !gifts.some(g => g.user_id === C),
  `Khởi động: hạng 1 / 2 nhận gói, người dưới ngưỡng không nhận (${n} phần quà) ` + gifts.map(g => g.note).join(' | '));
// Chạy lại migration (bỏ bước chặn) không lỗi, không trao lại.
let rerun = ''; try { await db.exec(text.replace(/\) < 76 then/, ') < 0 then')); } catch (e) { rerun = e.message; }
ok(!rerun && Number(await one(`select public.fco_topup_stage_settle()`)) === 0, 'chạy lại không lỗi, không trao lặp ' + rerun);
console.log(fails ? `CÓ ${fails} LỖI` : 'TẤT CẢ ĐẠT'); process.exit(fails ? 1 : 0);
