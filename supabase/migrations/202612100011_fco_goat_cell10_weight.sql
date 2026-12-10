begin;

-- Sự kiện G.O.A.T (2026-12-10) — nâng tỉ lệ ô 10 (người dùng: "nâng tỉ lệ ô số 10 lên 1%").
--   · weights ô 10 (chỉ số 9): 0.1 → 1, cùng thang số người dùng đặt cho 10 ô (10, 50, 15, 15, 20, 15, 50, 15, 5, …).
--     Tổng trọng số 196 → khả năng ra ô 10 mỗi lượt ≈ 0,51% (≈ 0,59% khi đã nhận cả ô C.Ronaldo + L.Messi).
--   · Quà, giá 200 FC / lượt, ô chỉ trúng 1 lần giữ như 202612100010_fco_goat_bp_20b.sql; hàm quay không đổi.
-- Chạy sau 202612100010_fco_goat_bp_20b.sql. Chạy lại được.

create or replace function public.fco_goat_rules() returns jsonb language sql immutable set search_path = '' as $$
  select jsonb_build_object('cells', 10, 'prices', '[200,200,200,200,200,200,200,200,200,200]'::jsonb,
    'prizes', '[{"pack":"goat-itm-ronaldo","count":1}, {"bp":20000000000}, {"bp":20000000000}, {"pack":"goat-prm-all-8","count":1}, {"bp":20000000000},
                {"pack":"goat-itm-messi","count":1}, {"bp":20000000000}, {"pack":"goat-itm-all-7-8","count":1}, {"pack":"goat-db-all","count":1}, {"bp":1000000000000}]'::jsonb,
    'weights', '[10, 50, 15, 15, 20, 15, 50, 15, 5, 1]'::jsonb,
    'once', '[0, 5]'::jsonb)
$$;

revoke all on function public.fco_goat_rules() from public, anon, authenticated;

notify pgrst, 'reload schema';

commit;
