begin;

-- BỎ HẲN giới hạn lượt Bảo vệ nâng cấp bằng BP mỗi ngày (người dùng 2026-12-27: "Thôi bỏ toàn bộ cơ chế lượt giới hạn đi").
--   · fco_inv_upgrade chỉ còn gọi thẳng fco_inv_upgrade_core: không đếm lượt, không chặn, không phân biệt hạng tài khoản.
--     Thân hàm đập (fco_inv_upgrade_core: phí bảo vệ, tỉ lệ, nhảy bậc, nhật ký…) GIỮ NGUYÊN, không đọc cũng không sửa.
--   · Xoá mức gốc và phần thêm theo hạng (fco_protect_limit / _limit_for / _tier_bonus / _imperial_bonus / _day).
--   · fco_protect_today vẫn còn để bản game cũ đang mở không báo lỗi: luôn trả "không giới hạn".
--   · GIỮ bảng fco_protect_daily (số liệu cũ, không ai đọc nữa).
-- Thay cho 202612230005, 202612230006, 202612250005: chưa chạy các file đó thì bỏ qua. Sau file này đừng chạy lại 202612210003 và
-- 202612230004 (hai file đó bật lại giới hạn); lỡ chạy lại thì chạy lại file này. Chạy lại được. Không cần Đồng bộ dữ liệu.
-- Có hiệu lực ngay, chạy trước hay sau khi đẩy bản game mới đều được.
do $$
begin
  if to_regprocedure('public.fco_inv_upgrade_core(text, text, text[], integer)') is null then
    if to_regprocedure('public.fco_inv_upgrade(text, text, text[], integer)') is null then raise exception 'Máy chủ chưa có hàm nâng cấp fco_inv_upgrade.'; end if;
    alter function public.fco_inv_upgrade(text, text, text[], integer) rename to fco_inv_upgrade_core;
  end if;
end $$;

create or replace function public.fco_inv_upgrade(p_catalog text, p_target text, p_materials text[], p_protect integer default 0) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
begin
  return public.fco_inv_upgrade_core(p_catalog, p_target, p_materials, p_protect); -- 202612270007: không giới hạn lượt bảo vệ
end;
$$;
revoke all on function public.fco_inv_upgrade_core(text, text, text[], integer) from public, anon, authenticated;
revoke all on function public.fco_inv_upgrade(text, text, text[], integer) from public, anon;
grant execute on function public.fco_inv_upgrade(text, text, text[], integer) to authenticated;

create or replace function public.fco_protect_today() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.fco_require_user();
  return jsonb_build_object('used', 0, 'limit', null, 'bonus', 0);
end;
$$;
revoke all on function public.fco_protect_today() from public, anon;
grant execute on function public.fco_protect_today() to authenticated;

drop function if exists public.fco_protect_limit_for(uuid);
drop function if exists public.fco_protect_imperial_bonus();
drop function if exists public.fco_protect_tier_bonus(text);
drop function if exists public.fco_protect_limit();
drop function if exists public.fco_protect_day();

notify pgrst, 'reload schema';
commit;

-- Kiểm tra: phải ra true, true.
select to_regprocedure('public.fco_protect_limit()') is null and to_regprocedure('public.fco_protect_limit_for(uuid)') is null as "đã bỏ giới hạn",
       has_function_privilege('authenticated', 'public.fco_inv_upgrade(text, text, text[], integer)', 'execute') as "đập thẻ được";
