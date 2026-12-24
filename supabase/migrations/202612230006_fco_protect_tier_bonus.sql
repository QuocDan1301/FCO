-- Lượt bảo vệ nâng cấp bằng BP mỗi ngày theo hạng tài khoản (người dùng 2026-12-23: "Đạt hạng premium thêm 10 lượt mỗi ngày, đạt hạng luxury thêm
-- 20 lượt mỗi ngày, đạt hạng Royal thêm 30 lượt mỗi ngày, đạt hạng Supreme thêm 40 lượt mỗi ngày, đạt hạng Imperial thêm 60 lượt mỗi ngày").
--   Mức gốc 10 lượt / ngày (người dùng cùng ngày: "Mỗi ngày người chơi chỉ có 10 lượt bảo vệ bằng bp gốc mỗi ngày") + phần thêm của hạng ĐANG CÓ
--   (không cộng dồn các hạng dưới):
--     Classic 10 · Premium 10 + 10 = 20 · Luxury 10 + 20 = 30 · Royal 10 + 30 = 40 · Supreme 10 + 40 = 50 · Imperial 10 + 60 = 70.
--   Tài khoản admin là Imperial (fco_account_tier) nên có 70 lượt.
-- File này đặt cả mức gốc 10 nên THAY cho 202612230005_fco_protect_limit_10.sql (đã chạy 0005 rồi cũng không sao).
-- Chỉ đổi cách tính số lượt; không đụng tới hàm đập, bộ đếm lượt đã dùng hay hạng tài khoản. fco_protect_today vẫn trả 'bonus' = phần thêm của hạng.
--
-- CHẠY SAU 202612230004_fco_imperial.sql. Nếu sau này chạy lại 202612230004 thì chạy lại file này (file kia đặt lại mức gốc 20, chỉ Imperial +10).
-- Chạy lại nhiều lần được. Không cần "Đồng bộ dữ liệu". Khớp src/market.ts (PROTECT_DAILY_LIMIT, PROTECT_TIER_BONUS).
begin;

do $$
begin
  if to_regprocedure('public.fco_protect_limit_for(uuid)') is null or to_regprocedure('public.fco_protect_today()') is null then
    raise exception 'Chưa chạy 202612230004_fco_imperial.sql: chạy file đó trước rồi mới chạy file này.';
  end if;
end $$;

-- Mức gốc của mọi tài khoản.
create or replace function public.fco_protect_limit() returns integer language sql immutable set search_path = '' as $$ select 10 $$;

-- Phần thêm theo hạng đang có hiệu lực (hạng lạ / Classic: 0).
create or replace function public.fco_protect_tier_bonus(p_tier text) returns integer language sql immutable set search_path = '' as $$
  select case p_tier when 'premium' then 10 when 'luxury' then 20 when 'royal' then 30 when 'supreme' then 40 when 'imperial' then 60 else 0 end
$$;
-- Giữ hàm cũ của 202612230004 cho khớp con số mới (không còn nơi nào gọi).
create or replace function public.fco_protect_imperial_bonus() returns integer language sql immutable set search_path = '' as $$ select public.fco_protect_tier_bonus('imperial') $$;

create or replace function public.fco_protect_limit_for(p_uid uuid) returns integer language sql stable security definer set search_path = '' as $$
  select public.fco_protect_limit() + public.fco_protect_tier_bonus(public.fco_account_tier(p_uid))
$$;

revoke all on function public.fco_protect_limit() from public, anon, authenticated;
revoke all on function public.fco_protect_tier_bonus(text) from public, anon, authenticated;
revoke all on function public.fco_protect_imperial_bonus() from public, anon, authenticated;
revoke all on function public.fco_protect_limit_for(uuid) from public, anon, authenticated;

notify pgrst, 'reload schema';
commit;

-- Kết quả (chỉ đọc): số lượt mỗi ngày của từng hạng.
select t.tier as hang, public.fco_protect_limit() as goc, public.fco_protect_tier_bonus(t.tier) as them,
       public.fco_protect_limit() + public.fco_protect_tier_bonus(t.tier) as tong_luot_moi_ngay
  from (values ('classic', 1), ('premium', 2), ('luxury', 3), ('royal', 4), ('supreme', 5), ('imperial', 6)) t(tier, thu_tu) order by t.thu_tu;
