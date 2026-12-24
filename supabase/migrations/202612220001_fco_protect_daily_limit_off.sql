begin;

-- GỠ giới hạn Bảo vệ nâng cấp bằng BP 20 lần / ngày (202612210003_fco_protect_daily_limit.sql) — người dùng 2026-12-22: "đưa trở lại bth đã".
--   · Xoá hàm bọc fco_inv_upgrade, đổi tên fco_inv_upgrade_core về lại fco_inv_upgrade (đúng thân hàm đang chạy trước 0003), trả quyền gọi
--     cho authenticated như cũ. Xoá fco_protect_today / fco_protect_limit / fco_protect_day.
--   · GIỮ bảng fco_protect_daily (số lần đã dùng, không ai đọc) để bật lại sau này không mất số liệu.
-- Chạy SAU 202612210003_fco_protect_daily_limit.sql. Chạy lại được; máy chủ chưa chạy 0003 thì không đổi gì.

do $$
begin
  if to_regprocedure('public.fco_inv_upgrade_core(text, text, text[], integer)') is null then
    raise notice 'Không có fco_inv_upgrade_core (chưa chạy 0003 hoặc đã gỡ rồi): giữ nguyên fco_inv_upgrade';
    return;
  end if;
  drop function if exists public.fco_inv_upgrade(text, text, text[], integer);
  alter function public.fco_inv_upgrade_core(text, text, text[], integer) rename to fco_inv_upgrade;
  raise notice 'Đã gỡ giới hạn: fco_inv_upgrade_core → fco_inv_upgrade';
end $$;

revoke all on function public.fco_inv_upgrade(text, text, text[], integer) from public, anon;
grant execute on function public.fco_inv_upgrade(text, text, text[], integer) to authenticated;

drop function if exists public.fco_protect_today();
drop function if exists public.fco_protect_limit();
drop function if exists public.fco_protect_day();

notify pgrst, 'reload schema';

commit;
