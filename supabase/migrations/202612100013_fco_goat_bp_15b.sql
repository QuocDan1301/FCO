begin;

-- Sự kiện G.O.A.T (2026-12-10) — giảm quà BP (người dùng: "Giải các ô bp xuống 15bp").
--   · Ô 2 / 3 / 5 / 7 (chỉ số 1, 2, 4, 6): 20B → 15B (15.000.000.000 BP). Ô 10 giữ 1000B như các lần giảm trước (người dùng đã chốt giữ ô 10).
--   · Giá 200 FC / lượt, tỉ lệ ô (202612100011_fco_goat_cell10_weight.sql), ô chỉ trúng 1 lần giữ nguyên; hàm quay không đổi.
-- Chạy sau 202612100012_fco_goat_spin_100.sql. Chạy lại được.

create or replace function public.fco_goat_rules() returns jsonb language sql immutable set search_path = '' as $$
  select jsonb_build_object('cells', 10, 'prices', '[200,200,200,200,200,200,200,200,200,200]'::jsonb,
    'prizes', '[{"pack":"goat-itm-ronaldo","count":1}, {"bp":15000000000}, {"bp":15000000000}, {"pack":"goat-prm-all-8","count":1}, {"bp":15000000000},
                {"pack":"goat-itm-messi","count":1}, {"bp":15000000000}, {"pack":"goat-itm-all-7-8","count":1}, {"pack":"goat-db-all","count":1}, {"bp":1000000000000}]'::jsonb,
    'weights', '[10, 50, 15, 15, 20, 15, 50, 15, 5, 1]'::jsonb,
    'once', '[0, 5]'::jsonb)
$$;

revoke all on function public.fco_goat_rules() from public, anon, authenticated;

notify pgrst, 'reload schema';

commit;
