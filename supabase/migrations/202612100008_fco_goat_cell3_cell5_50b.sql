begin;

-- Sự kiện G.O.A.T (2026-12-10) — giảm quà ô 3 và ô 5 (người dùng: "các ô 3, 5 giảm xuống 50B").
--   · Ô 3 (chỉ số 2): 150B → 50B BP; ô 5 (chỉ số 4): 150B → 50B BP.
--   · Giá 200 FC / lượt, tỉ lệ ô, ô chỉ trúng 1 lần giữ như 202612100006_fco_goat_once_cells.sql; hàm quay (1 lượt / 10 lượt) không đổi.
-- Chạy sau 202612100007_fco_goat_spin_many.sql. Chạy lại được.

create or replace function public.fco_goat_rules() returns jsonb language sql immutable set search_path = '' as $$
  select jsonb_build_object('cells', 10, 'prices', '[200,200,200,200,200,200,200,200,200,200]'::jsonb,
    'prizes', '[{"pack":"goat-itm-ronaldo","count":1}, {"bp":50000000000}, {"bp":50000000000}, {"pack":"goat-prm-all-8","count":1}, {"bp":50000000000},
                {"pack":"goat-itm-messi","count":1}, {"bp":50000000000}, {"pack":"goat-itm-all-7-8","count":1}, {"pack":"goat-db-all","count":1}, {"bp":1000000000000}]'::jsonb,
    'weights', '[10, 50, 15, 15, 20, 15, 50, 15, 5, 0.1]'::jsonb,
    'once', '[0, 5]'::jsonb)
$$;

revoke all on function public.fco_goat_rules() from public, anon, authenticated;

notify pgrst, 'reload schema';

commit;
