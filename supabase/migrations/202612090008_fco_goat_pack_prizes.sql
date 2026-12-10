begin;

-- Sự kiện G.O.A.T (2026-12-09) — quà ô 1 và ô 6 (người dùng: "Gói cầu thủ C.Ronaldo ITM ở ô số 1 và Gói cầu thủ L.Messi ở ô số 6").
--   · Ô 1 (chỉ số 0) = gói goat-itm-ronaldo, ô 6 (chỉ số 5) = gói goat-itm-messi: mỗi gói ra đúng 1 thẻ ICON TM (4835 Cristiano Ronaldo / 4834 L. Messi),
--     cấp +1 (người dùng chưa nói cấp — tạm đặt, đổi ở src/packs.json rồi admin Đồng bộ dữ liệu).
--   · Các ô BP giữ nguyên như 202612090007_fco_goat_prizes.sql; giá lượt quay giữ nguyên (10 lượt = 10.000 FC).
--   · Gói vào kho qua fco_inv_grant (fco_goat_spin không đổi). Sau khi chạy: admin Đồng bộ dữ liệu để máy chủ có 2 gói mới (mở được).
-- Chạy sau 202612090007_fco_goat_prizes.sql. Chạy lại được.

create or replace function public.fco_goat_rules() returns jsonb language sql immutable set search_path = '' as $$
  select jsonb_build_object('cells', 10, 'prices', '[100,200,400,600,800,1000,1200,1500,2000,2200]'::jsonb,
    'prizes', '[{"pack":"goat-itm-ronaldo","count":1}, {"bp":50000000000}, {"bp":150000000000}, {"bp":200000000000}, {"bp":150000000000},
                {"pack":"goat-itm-messi","count":1}, {"bp":50000000000}, {"bp":150000000000}, {"bp":250000000000}, {"bp":1000000000000}]'::jsonb)
$$;

revoke all on function public.fco_goat_rules() from public, anon, authenticated;

notify pgrst, 'reload schema';

commit;
