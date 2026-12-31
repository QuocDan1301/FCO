// Sự kiện quà mốc nạp riêng, tách khỏi sự kiện FC khuyến mãi (202612010003_fco_topup_gift_events.sql).
// Chạy: node ranked-ovr80.mjs <thư mục dự án>  (từ thư mục có @electric-sql/pglite, ví dụ D:\FCOvv-tmp\pg)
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
  let text = readFileSync(`${dir}/${f}`, 'utf8');
  if (f.startsWith('202611220004')) text = text.replace(/if n > 0 then raise exception/, 'if false then raise exception');
  if (f.startsWith('20261122000')) text = text.replace(/do \$\$\nbegin\n  if \(select count\(\*\) from public\.fco_cat_packs[\s\S]*?end \$\$;\n/, '');
  try { await db.exec(text); } catch (e) { errs.push(f + ': ' + e.message.slice(0, 160)); try { await db.exec('rollback'); } catch {} }
}
let fails = 0;
const ok = (cond, msg) => { console.log(cond ? 'PASS' : 'FAIL', msg); if (!cond) fails++; };
ok(!errs.some(e => e.startsWith('202612010003')), 'Migration 202612010003 chạy được ' + errs.filter(e => e.startsWith('202612010003')).join(' | '));
try { await db.exec(readFileSync(`${dir}/202612010003_fco_topup_gift_events.sql`, 'utf8')); ok(true, 'Chạy lại lần 2 không lỗi'); } catch (e) { ok(false, 'Chạy lại: ' + e.message); try { await db.exec('rollback'); } catch {} }
// Hàm nào khác còn đọc thẳng bảng sự kiện mà không lọc loại?
const leak = (await db.query(`select p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.prosrc ~ 'from public\.fco_topup_events' and p.prosrc !~ 'kind'`)).rows.map(r => r.proname);
console.log('hàm còn đọc fco_topup_events không lọc loại:', leak.join(', ') || 'không');
const A = 'dddddddd-0000-0000-0000-0000000000a1', P = 'dddddddd-0000-0000-0000-000000000001';
await db.exec(`insert into auth.users(id, email) values ('${A}', 'giftevadmin@gmail.com'), ('${P}', 'giftevplayer@gmail.com'); insert into public.fco_admins(user_id) values ('${A}');
  insert into public.fco_wallets(user_id) values ('${P}') on conflict (user_id) do nothing;`);
const call = async (uid, sql, params = []) => { await db.query(`select set_config('test.uid', $1, false)`, [uid]); try { return { r: (await db.query(`select ${sql} as r`, params)).rows[0].r }; } catch (e) { return { e: e.message } } };
const iso = h => new Date(Date.now() + h * 3600e3).toISOString();
// Sự kiện FC đang chạy; mốc quà 10.000đ (1 STP).
let r = await call(A, `public.fco_admin_topup_event_save(null, 'KM FC', $1, $2)`, [iso(-2), iso(48)]); ok(!r.e, 'tạo sự kiện FC ' + (r.e ?? ''));
r = await call(A, `public.fco_admin_topup_gift_tiers_save($1::jsonb)`, [JSON.stringify([{ vnd: 10000, rewards: [{ stp: 7 }] }])]); ok(!r.e, 'lưu mốc quà ' + (r.e ?? ''));
await db.query(`insert into public.fco_verified_accounts(user_id) select id from auth.users on conflict do nothing`);   // trang nạp chỉ mở cho tài khoản đã xác nhận
const credit = async (fc, ago = 0) => { await db.query(`update public.fco_wallets set fc = fc + $2 where user_id = $1`, [P, fc]); await db.query(`insert into public.fco_fc_ledger(user_id, delta, balance, reason, detail, actor, created_at) select $1, $2, fc, 'admin', '{}', $3, now() - make_interval(mins => $4) from public.fco_wallets where user_id = $1`, [P, fc, A, ago]); };
const stp = async () => Number((await db.query(`select coalesce(stp, 0) s from public.fco_wallets where user_id = $1`, [P])).rows[0].s);
await credit(20000, 60);  // nạp 1 giờ trước (trong sự kiện FC, trước đợt quà)
ok(await stp() === 0, 'chỉ có sự kiện FC: quà mốc KHÔNG trao (chưa có sự kiện quà) · STP ' + await stp());
r = await call(P, 'public.fco_topup_gifts_me()'); ok(!r.e && r.r.event === null, 'trang nạp: chưa có sự kiện quà ' + JSON.stringify(r.r?.event ?? r.e));
r = await call(P, 'public.fco_topup_tiers_me()'); ok(!r.e && r.r.event?.title === 'KM FC', 'thanh FC vẫn theo sự kiện FC: ' + (r.r?.event?.title ?? r.e));
// Sự kiện quà riêng, bắt đầu SAU lần nạp trên (giờ khác sự kiện FC, trùng giờ với FC vẫn được).
r = await call(A, `public.fco_admin_topup_gift_event_save(null, 'Quà tháng 12', $1, $2)`, [iso(-0.5), iso(24)]); ok(!r.e && r.r.events.length === 1 && r.r.events[0].title === 'Quà tháng 12', 'tạo sự kiện quà (trùng giờ sự kiện FC vẫn được) ' + (r.e ?? ''));
r = await call(A, `public.fco_admin_topup_gift_event_save(null, 'Trùng', $1, $2)`, [iso(1), iso(5)]); ok(/OVERLAP/.test(r.e ?? ''), 'hai sự kiện quà trùng giờ bị chặn: ' + (r.e ?? 'không lỗi'));
r = await call(A, 'public.fco_admin_topup_events()'); ok(r.r.events.length === 1 && r.r.events[0].title === 'KM FC', 'bảng sự kiện FC chỉ có sự kiện FC');
r = await call(P, 'public.fco_topup_gifts_me()'); ok(r.r.event?.title === 'Quà tháng 12' && r.r.totalVnd === 0, `trang nạp: sự kiện quà riêng, tổng nạp tính lại từ đầu đợt quà (${r.r.totalVnd}đ)`);
await new Promise(res => setTimeout(res, 20));
await credit(2000);
r = await call(P, 'public.fco_topup_gifts_me()'); ok(r.r.totalVnd === 10000 && r.r.tiers[0].claimed === true && await stp() === 7, `nạp 10.000đ trong đợt quà: tự trao quà mốc (tổng ${r.r.totalVnd}đ, STP ${await stp()})`);
r = await call(P, 'public.fco_topup_tiers_me()'); ok(r.r.totalVnd > 10000, `tổng nạp đợt FC vẫn tính cả lần nạp trước đợt quà (${r.r.totalVnd}đ)`);
r = await call(A, 'public.fco_admin_topup_gift_events()'); ok(r.r.events[0].claims === 1 && r.r.events[0].players === 1, 'bảng sự kiện quà đếm lượt nhận');
r = await call(A, `public.fco_admin_topup_gift_event_end($1)`, [r.r.events[0].id]); ok(!r.e, 'kết thúc sự kiện quà');
r = await call(P, 'public.fco_topup_gifts_me()'); ok(r.r.event === null || r.r.event.endsAt <= Date.now() + 1000, 'kết thúc xong: không còn sự kiện quà đang chạy');
r = await call(P, 'public.fco_topup_tiers_me()'); ok(r.r.event?.title === 'KM FC', 'kết thúc sự kiện quà không đụng sự kiện FC');
console.log(fails ? `CÓ ${fails} LỖI` : 'ALL PASS'); process.exit(fails ? 1 : 0);
