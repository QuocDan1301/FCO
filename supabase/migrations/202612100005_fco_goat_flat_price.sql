begin;

-- Sự kiện G.O.A.T (2026-12-10) — giá cố định (người dùng: "1 lần quay 200FC").
--   · Mọi lượt quay 200 FC: 'prices' thành 10 phần tử 200 (fco_goat_spin của 202612100004_fco_goat_no_elimination.sql vẫn lấy
--     prices[số lượt trong chu kỳ] nên không cần sửa hàm quay; chu kỳ 10 lượt chỉ còn là bộ đếm, 10 lượt = 2.000 FC).
--   · Quà và tỉ lệ ô giữ như 202612100003_fco_goat_weights.sql.
-- Chạy sau 202612100004_fco_goat_no_elimination.sql. Chạy lại được.

create or replace function public.fco_goat_rules() returns jsonb language sql immutable set search_path = '' as $$
  select jsonb_build_object('cells', 10, 'prices', '[200,200,200,200,200,200,200,200,200,200]'::jsonb,
    'prizes', '[{"pack":"goat-itm-ronaldo","count":1}, {"bp":50000000000}, {"bp":150000000000}, {"pack":"goat-prm-all-8","count":1}, {"bp":150000000000},
                {"pack":"goat-itm-messi","count":1}, {"bp":50000000000}, {"pack":"goat-itm-all-7-8","count":1}, {"pack":"goat-db-all","count":1}, {"bp":1000000000000}]'::jsonb,
    'weights', '[10, 50, 15, 15, 20, 15, 50, 15, 5, 0.1]'::jsonb)
$$;

revoke all on function public.fco_goat_rules() from public, anon, authenticated;

notify pgrst, 'reload schema';

commit;
