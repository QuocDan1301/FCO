-- Bảo vệ nâng cấp bằng BP: mức gốc 10 → 20 lượt / ngày (người dùng 2026-12-25: "Nâng số lượt bảo vệ 1 ngày lên thêm 10 lần" = thêm 10 lượt).
-- Phần thêm theo hạng giữ nguyên (202612230006): Classic 20 · Premium 30 · Luxury 40 · Royal 50 · Supreme 60 · Imperial 80 lượt.
-- Có hiệu lực ngay cho lượt của hôm nay: ai đã hết lượt thì có thêm 10. Không đụng tới hàm đập, bộ đếm hay hạng tài khoản.
-- CHẠY SAU 202612230006_fco_protect_tier_bonus.sql (chạy lại 0005 / 0006 của ngày 23/12 thì chạy lại file này). Chạy lại được. Không cần Đồng bộ dữ liệu.
begin;

do $$
begin
  if to_regprocedure('public.fco_protect_tier_bonus(text)') is null then
    raise exception 'Chưa chạy 202612230006_fco_protect_tier_bonus.sql: chạy file đó trước rồi mới chạy file này.';
  end if;
end $$;

create or replace function public.fco_protect_limit() returns integer language sql immutable set search_path = '' as $$ select 20 $$;
revoke all on function public.fco_protect_limit() from public, anon, authenticated;

notify pgrst, 'reload schema';
commit;

-- Kết quả (chỉ đọc): số lượt mỗi ngày của từng hạng.
select t.tier as hang, public.fco_protect_limit() as goc, public.fco_protect_tier_bonus(t.tier) as them,
       public.fco_protect_limit() + public.fco_protect_tier_bonus(t.tier) as tong_luot_moi_ngay
  from (values ('classic', 1), ('premium', 2), ('luxury', 3), ('royal', 4), ('supreme', 5), ('imperial', 6)) t(tier, thu_tu) order by t.thu_tu;
