begin;

-- Sự kiện G.O.A.T (2026-12-10) — giảm quà BP (người dùng: "giảm các ô bp xuống 30 BP"; chốt: ô 2, 3, 5, 7 → 30B, ô 10 giữ 1000B).
--   · Ô 2 / 3 / 5 / 7 (chỉ số 1 / 2 / 4 / 6): 50B → 30B BP. Ô 10 vẫn 1000B.
--   · Giá 200 FC / lượt, tỉ lệ ô, ô chỉ trúng 1 lần giữ như 202612100008_fco_goat_cell3_cell5_50b.sql; hàm quay (1 lượt / 10 lượt) không đổi.
-- Chạy sau 202612100008_fco_goat_cell3_cell5_50b.sql. Chạy lại được.

create or replace function public.fco_goat_rules() returns jsonb language sql immutable set search_path = '' as $$
  select jsonb_build_object('cells', 10, 'prices', '[200,200,200,200,200,200,200,200,200,200]'::jsonb,
    'prizes', '[{"pack":"goat-itm-ronaldo","count":1}, {"bp":30000000000}, {"bp":30000000000}, {"pack":"goat-prm-all-8","count":1}, {"bp":30000000000},
                {"pack":"goat-itm-messi","count":1}, {"bp":30000000000}, {"pack":"goat-itm-all-7-8","count":1}, {"pack":"goat-db-all","count":1}, {"bp":1000000000000}]'::jsonb,
    'weights', '[10, 50, 15, 15, 20, 15, 50, 15, 5, 0.1]'::jsonb,
    'once', '[0, 5]'::jsonb)
$$;

revoke all on function public.fco_goat_rules() from public, anon, authenticated;

notify pgrst, 'reload schema';

commit;
