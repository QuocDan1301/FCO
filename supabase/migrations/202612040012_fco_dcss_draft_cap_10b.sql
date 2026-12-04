begin;

-- Đường chuyền siêu sao · TỰ CHỌN SIÊU SAO: trần tổng giá trị cầu thủ 7.000M → 10.000M BP (người dùng 2026-12-04: "Tăng tổng giá trị cầu thủ cho phép lên 10.000M BP").
-- Chạy SAU 202612040010_fco_dcss_draft.sql. Chạy lại được. Chỉ định nghĩa lại hằng số fco_dcss_draft_rules() — fco_dcss_draft đọc trần từ đây.
-- Số người cần chọn giữ 10 / 8 / 7 / 5. Khớp src/dcss-play.ts DCSS_DRAFT.cap (tests/dcss.test.ts so khớp).

create or replace function public.fco_dcss_draft_rules() returns jsonb language sql immutable set search_path = '' as $$
  select '{"cap": 10000000000, "sizes": [10, 8, 7, 5]}'::jsonb
$$;
revoke all on function public.fco_dcss_draft_rules() from public, anon;

commit;