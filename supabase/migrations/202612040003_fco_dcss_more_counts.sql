-- Đường chuyền siêu sao: thêm giá 50 lượt (900 FC) và 100 lượt (1.800 FC) (người dùng 2026-12-04: "Lỗi chơi 50 lần và 100 lần").
-- Nguyên nhân: máy chủ đã chạy bản 202612040002_fco_dcss.sql CŨ (chỉ có 1 / 10 lượt) trước khi file đó được bổ sung 50 / 100 lượt,
-- nên fco_dcss_play(50 / 100) báo FCO_BAD_COUNT ("Số lượng không hợp lệ"). File này chỉ định nghĩa lại bảng giá, khớp DCSS_RULES ở src/dcss-play.ts.
-- Chạy SAU 202612040002_fco_dcss.sql. Chạy lại được.
begin;

create or replace function public.fco_dcss_rules() returns jsonb language sql immutable set search_path = '' as $$
  select jsonb_build_object(
    'prices', '[{"count":1,"price":20},{"count":10,"price":190},{"count":50,"price":900},{"count":100,"price":1800}]'::jsonb,
    'firstPrice', 10,                         -- lượt đầu tiên của mỗi tài khoản (chỉ khi mua 1 lượt)
    'points', '[1,2,3,5,10,20]'::jsonb)       -- điểm của từng ô quà trong hàng xu
$$;
revoke all on function public.fco_dcss_rules() from public, anon, authenticated;

commit;