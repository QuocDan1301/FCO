begin;

-- Sự kiện G.O.A.T (2026-12-10) — đổi quà ô 4 và ô 9 (người dùng: "Ô số 4 thay thành Gói PRIME All (+8)", "Ô số 9 thay thành Gói DB All").
--   · Ô 4 (chỉ số 3): 200B BP → gói goat-prm-all-8 (src/packs.json: 1 thẻ PRIME bất kỳ, cấp +8).
--   · Ô 9 (chỉ số 8): 250B BP → gói goat-db-all (src/packs.json: 1 thẻ DRAGON BALL bất kỳ, cấp +1).
--   · Ô khác giữ như 202612100001_fco_goat_cell8_itm.sql; giá lượt quay giữ nguyên (10 lượt = 10.000 FC).
--   · Sau khi chạy: admin Đồng bộ dữ liệu để máy chủ có 2 gói mới (mở được).
-- Chạy sau 202612100001_fco_goat_cell8_itm.sql. Chạy lại được.

create or replace function public.fco_goat_rules() returns jsonb language sql immutable set search_path = '' as $$
  select jsonb_build_object('cells', 10, 'prices', '[100,200,400,600,800,1000,1200,1500,2000,2200]'::jsonb,
    'prizes', '[{"pack":"goat-itm-ronaldo","count":1}, {"bp":50000000000}, {"bp":150000000000}, {"pack":"goat-prm-all-8","count":1}, {"bp":150000000000},
                {"pack":"goat-itm-messi","count":1}, {"bp":50000000000}, {"pack":"goat-itm-all-7-8","count":1}, {"pack":"goat-db-all","count":1}, {"bp":1000000000000}]'::jsonb)
$$;

revoke all on function public.fco_goat_rules() from public, anon, authenticated;

notify pgrst, 'reload schema';

commit;
