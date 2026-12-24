begin;

-- BẢO VỆ NÂNG CẤP BẰNG BP: tối đa 20 lần / ngày / tài khoản (người dùng 2026-12-21: "Giới hạn số lần bảo vệ cầu thủ bằng bp 20 lần 1 ngày").
--   · 1 lần = 1 lần đập có p_protect > 0 (trả phí bảo vệ bằng BP), dù thành công hay thất bại. Ngày theo giờ VN (0h Asia/Ho_Chi_Minh).
--   · KHÔNG sửa thân fco_inv_upgrade (bản trên máy chủ thật khác repo — 202612130011 từng hỏng vì vá thẳng): đổi tên bản đang chạy thành
--     fco_inv_upgrade_core (thu quyền gọi trực tiếp), tạo fco_inv_upgrade mới cùng chữ ký: đếm lượt rồi gọi core. Cùng một giao dịch nên
--     đập lỗi (core báo lỗi) thì lượt đếm cũng huỷ theo.
--   · Vá fco_inv_upgrade về sau bằng pg_get_functiondef: vá fco_inv_upgrade_core, không phải hàm bọc này.
--   · Quá lượt: FCO_PROTECT_DAILY_LIMIT. Game hỏi lượt còn lại qua fco_protect_today() → {used, limit}; kết quả đập có thêm protectUsed.
-- Chạy SAU 202611100013_fco_inventory_server.sql. Chạy lại được (đã đổi tên thì giữ nguyên core, chỉ tạo lại hàm bọc).

create table if not exists public.fco_protect_daily (
  user_id uuid not null references auth.users(id) on delete cascade,
  day date not null,
  used integer not null default 0 check (used >= 0),
  primary key (user_id, day)
);
alter table public.fco_protect_daily enable row level security;
revoke all on public.fco_protect_daily from public, anon, authenticated;

create or replace function public.fco_protect_limit() returns integer language sql immutable set search_path = '' as $$ select 20 $$;
create or replace function public.fco_protect_day() returns date language sql stable set search_path = '' as $$ select (now() at time zone 'Asia/Ho_Chi_Minh')::date $$;

do $$
begin
  if to_regprocedure('public.fco_inv_upgrade_core(text, text, text[], integer)') is null then
    if to_regprocedure('public.fco_inv_upgrade(text, text, text[], integer)') is null then
      raise exception 'Máy chủ chưa có fco_inv_upgrade: chạy 202611100013_fco_inventory_server.sql trước.';
    end if;
    alter function public.fco_inv_upgrade(text, text, text[], integer) rename to fco_inv_upgrade_core;
    raise notice 'Đã đổi tên fco_inv_upgrade → fco_inv_upgrade_core';
  else
    raise notice 'fco_inv_upgrade_core đã có từ trước, chỉ tạo lại hàm bọc';
  end if;
end $$;
revoke all on function public.fco_inv_upgrade_core(text, text, text[], integer) from public, anon, authenticated;

create or replace function public.fco_inv_upgrade(p_catalog text, p_target text, p_materials text[], p_protect integer default 0) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare uid uuid := public.fco_require_user(); n integer; res jsonb;
begin
  if coalesce(p_protect, 0) > 0 then
    insert into public.fco_protect_daily as d (user_id, day, used) values (uid, public.fco_protect_day(), 1)
    on conflict (user_id, day) do update set used = d.used + 1 where d.used < public.fco_protect_limit()
    returning used into n;
    if n is null then raise exception 'FCO_PROTECT_DAILY_LIMIT' using errcode = 'P0001'; end if;
  end if;
  res := public.fco_inv_upgrade_core(p_catalog, p_target, p_materials, p_protect);
  return case when n is null then res else res || jsonb_build_object('protectUsed', n, 'protectLimit', public.fco_protect_limit()) end;
end;
$$;
revoke all on function public.fco_inv_upgrade(text, text, text[], integer) from public, anon;
grant execute on function public.fco_inv_upgrade(text, text, text[], integer) to authenticated;

create or replace function public.fco_protect_today() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('used', coalesce((select d.used from public.fco_protect_daily d where d.user_id = public.fco_require_user() and d.day = public.fco_protect_day()), 0),
    'limit', public.fco_protect_limit());
$$;
revoke all on function public.fco_protect_today() from public, anon;
grant execute on function public.fco_protect_today() to authenticated;

notify pgrst, 'reload schema';

commit;
