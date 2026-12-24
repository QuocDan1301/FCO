import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
// Giới hạn Bảo vệ nâng cấp bằng BP 20 lần / ngày (202612210003_fco_protect_daily_limit.sql) — fco_inv_upgrade giả lập bằng hàm nhỏ.
// Chạy: node supabase/tests/fco-protect-daily-limit.pglite.mjs <thư mục repo>
const root = process.argv[2] ?? process.cwd();
const db = new PGlite();
const ok = (c, m) => { if (!c) { console.log('FAIL', m); process.exitCode = 1; } else console.log('PASS', m); };
await db.exec(`
create schema auth; create table auth.users (id uuid primary key);
create role authenticated; create role anon;
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('t.uid', true), '')::uuid $$;
create function public.fco_require_user() returns uuid language plpgsql stable set search_path = '' as $$
begin if auth.uid() is null then raise exception 'FCO_AUTH'; end if; return auth.uid(); end $$;
create table public.calls (n serial, protect integer);
create function public.fco_inv_upgrade(p_catalog text, p_target text, p_materials text[], p_protect integer default 0) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  if p_target = 'bad' then raise exception 'FCO_CARD_MISSING'; end if;
  insert into public.calls (protect) values (p_protect);
  return jsonb_build_object('success', true, 'protect', p_protect);
end $$;
grant execute on function public.fco_inv_upgrade(text, text, text[], integer) to authenticated;
insert into auth.users values ('00000000-0000-0000-0000-000000000001'), ('00000000-0000-0000-0000-000000000002');
`);
const mig = readFileSync(`${root}/supabase/migrations/202612210003_fco_protect_daily_limit.sql`, 'utf8').replace(/notify pgrst[^\n]*\n/, '');
await db.exec(mig);
await db.exec(mig); // chạy lại được
const as = async (u) => db.exec(`select set_config('t.uid', '00000000-0000-0000-0000-00000000000${u}', false)`);
const up = async (target, protect) => (await db.query(`select public.fco_inv_upgrade('c', $1, array['m'], $2) r`, [target, protect])).rows[0].r;
const err = async (f) => { try { await f(); return null; } catch (e) { return e.message; } };
await as(1);
for (let i = 1; i <= 20; i++) { const r = await up('t', 50); if (i === 20) ok(r.protectUsed === 20 && r.protectLimit === 20 && r.protect === 50, 'lượt 20 trả protectUsed 20'); }
ok(await err(() => up('t', 30)) === 'FCO_PROTECT_DAILY_LIMIT', 'lượt 21 bị chặn');
const r0 = await up('t', 0); ok(r0.success && r0.protectUsed === undefined, 'đập không bảo vệ vẫn được, không tính lượt');
ok((await db.query('select count(*)::int c from public.calls where protect > 0')).rows[0].c === 20, 'core chỉ chạy 20 lần có bảo vệ');
const t = (await db.query('select public.fco_protect_today() r')).rows[0].r; ok(t.used === 20 && t.limit === 20, 'fco_protect_today = 20/20');
await as(2);
ok(await err(() => up('bad', 100)) === 'FCO_CARD_MISSING', 'đập lỗi báo lỗi core');
ok((await db.query('select public.fco_protect_today() r')).rows[0].r.used === 0, 'đập lỗi không mất lượt');
ok((await up('t', 100)).protectUsed === 1, 'tài khoản khác đếm riêng');
await db.exec(`update public.fco_protect_daily set day = day - 1 where user_id = '00000000-0000-0000-0000-000000000001'`);
await as(1);
ok((await up('t', 10)).protectUsed === 1, 'sang ngày mới mở lại lượt');
const g = (await db.query(`select has_function_privilege('authenticated', 'public.fco_inv_upgrade_core(text, text, text[], integer)', 'execute') a,
  has_function_privilege('authenticated', 'public.fco_inv_upgrade(text, text, text[], integer)', 'execute') b,
  has_function_privilege('anon', 'public.fco_inv_upgrade(text, text, text[], integer)', 'execute') c`)).rows[0];
ok(!g.a && g.b && !g.c, 'core không gọi trực tiếp được, hàm bọc chỉ cho authenticated');

// Gỡ giới hạn (202612220001_fco_protect_daily_limit_off.sql): hàm gốc trở lại tên fco_inv_upgrade, không còn đếm lượt.
const off = readFileSync(`${root}/supabase/migrations/202612220001_fco_protect_daily_limit_off.sql`, 'utf8').replace(/notify pgrst[^\n]*\n/, '');
await db.exec(off);
await db.exec(off); // chạy lại được
await as(1);
let free = true;
for (let i = 0; i < 25; i++) { const r = await up('t', 100); if (r.protectUsed !== undefined || r.protect !== 100) free = false; }
ok(free, 'gỡ xong: 25 lần bảo vệ liền không bị chặn, kết quả không còn protectUsed');
const g2 = (await db.query(`select to_regprocedure('public.fco_inv_upgrade_core(text, text, text[], integer)') is null a,
  to_regprocedure('public.fco_protect_today()') is null b,
  has_function_privilege('authenticated', 'public.fco_inv_upgrade(text, text, text[], integer)', 'execute') c,
  has_function_privilege('anon', 'public.fco_inv_upgrade(text, text, text[], integer)', 'execute') d,
  position('calls' in pg_get_functiondef('public.fco_inv_upgrade(text, text, text[], integer)'::regprocedure)) > 0 e`)).rows[0];
ok(g2.a && g2.b && g2.c && !g2.d && g2.e, 'hàm gốc về tên cũ, quyền authenticated như trước, bỏ fco_protect_today');
