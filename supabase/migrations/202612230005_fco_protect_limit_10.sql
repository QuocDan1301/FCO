-- Bảo vệ nâng cấp bằng BP: mức gốc 10 lượt / ngày (người dùng 2026-12-23: "Mỗi ngày người chơi chỉ có 10 lượt bảo vệ bằng bp gốc mỗi ngày").
--   → mọi tài khoản 10 lượt / ngày, hạng Imperial 10 + 10 = 20 lượt (fco_protect_imperial_bonus giữ nguyên 10).
-- 202612230004_fco_imperial.sql đặt mức gốc 20 (theo yêu cầu cũ 2026-12-21); file này chỉ hạ mức gốc, không đụng tới hàm đập, bộ đếm hay hạng.
--
-- CHẠY SAU 202612230004_fco_imperial.sql. Nếu sau này chạy lại 202612230004 thì chạy lại file này (file kia đặt lại mức gốc 20).
-- Chạy lại nhiều lần được. Không cần "Đồng bộ dữ liệu". Lượt đã dùng hôm nay vẫn giữ: ai đã dùng từ 10 lượt trở lên thì hết lượt tới 0h (giờ Việt Nam).

do $$
begin
  if to_regprocedure('public.fco_protect_limit_for(uuid)') is null then
    raise exception 'Chưa chạy 202612230004_fco_imperial.sql: chạy file đó trước rồi mới chạy file này.';
  end if;
end $$;

create or replace function public.fco_protect_limit() returns integer language sql immutable set search_path = '' as $$ select 10 $$;
revoke all on function public.fco_protect_limit() from public, anon, authenticated;

notify pgrst, 'reload schema';

-- Kết quả (chỉ đọc): mức gốc, mức thêm của Imperial, tổng lượt của Imperial.
select public.fco_protect_limit() as luot_goc, public.fco_protect_imperial_bonus() as imperial_them,
  public.fco_protect_limit() + public.fco_protect_imperial_bonus() as imperial_tong;
