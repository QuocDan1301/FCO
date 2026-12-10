begin;

-- Sự kiện G.O.A.T (2026-12-10) — ô 8 đổi quà (người dùng: "Thay ô số 8 thành gói ITM All (7~8)").
--   · Ô 8 (chỉ số 7): 150B BP → gói goat-itm-all-7-8 (src/packs.json: 1 thẻ ICON TM bất kỳ, cấp +7 hoặc +8).
--   · Ô khác giữ như 202612090008_fco_goat_pack_prizes.sql; giá lượt quay giữ nguyên (10 lượt = 10.000 FC).
--   · Sau khi chạy: admin Đồng bộ dữ liệu để máy chủ có gói mới (mở được).
-- Chạy sau 202612090008_fco_goat_pack_prizes.sql. Chạy lại được.

create or replace function public.fco_goat_rules() returns jsonb language sql immutable set search_path = '' as $$
  select jsonb_build_object('cells', 10, 'prices', '[100,200,400,600,800,1000,1200,1500,2000,2200]'::jsonb,
    'prizes', '[{"pack":"goat-itm-ronaldo","count":1}, {"bp":50000000000}, {"bp":150000000000}, {"bp":200000000000}, {"bp":150000000000},
                {"pack":"goat-itm-messi","count":1}, {"bp":50000000000}, {"pack":"goat-itm-all-7-8","count":1}, {"bp":250000000000}, {"bp":1000000000000}]'::jsonb)
$$;

revoke all on function public.fco_goat_rules() from public, anon, authenticated;

notify pgrst, 'reload schema';

commit;
