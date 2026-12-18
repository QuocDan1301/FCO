begin;

-- VÒNG QUAY QUÀ GLXH: GÓI IP ALL +8 CÒN 1% (người dùng 2026-12-18: "điều chỉnh tỉ lệ ra gói IP +8 trong vòng quay GLXH xuống 1%").
--   · Trước (202612170005_fco_glxh_wheel_odds.sql): trọng số 50 · 5 · 15 · 5 · 10 · 1 · 2 · 3 (tổng 91) → IP +8 = 3/91 ≈ 3,3%.
--   · Nay: các ô khác giữ nguyên tỉ lệ với nhau (nhân 9), riêng ô IP +8 = 8 → trọng số 450 · 45 · 135 · 45 · 90 · 9 · 18 · 8, tổng 800
--     → IP +8 đúng 8/800 = 1%. Phần 2,3% bớt ra chia đều theo tỉ lệ cho các ô còn lại:
--     100B 56,25% · EL 132+ 5,625% · 150B 16,875% · MY 132+ 5,625% · 250B 11,25% · PXR All 1,125% · 1000B 2,25% · IP All +8 1%.
--   · Quà, thứ tự ô, 30 lượt / ngày (202612170006), quay tối đa 50 lượt / lần, giấu tỉ lệ khỏi game (202612170007) giữ nguyên.
--     fco_glxh_wheel_spin chọn ô theo trọng số (không cần tổng = 100) nên chỉ thay fco_glxh_wheel_rules().
-- Khớp src/glxh-wheel.ts — tests/glxh-wheel.test.ts, supabase/tests/fco-glxh-wheel.pglite.mjs.
-- Chạy SAU 202612170007_fco_glxh_wheel_hide_odds.sql. Chạy lại được.

create or replace function public.fco_glxh_wheel_rules() returns jsonb language sql immutable set search_path = '' as $$
  select '{"dailyCap": 30, "maxSpin": 50,
    "prizes": [{"bp": 100000000000}, {"pack": "vqgl-el132", "count": 1}, {"bp": 150000000000}, {"pack": "vqgl-my132", "count": 1},
               {"bp": 250000000000}, {"pack": "vqgl-pxr-all", "count": 1}, {"bp": 1000000000000}, {"pack": "vqgl-ip-all-8", "count": 1}],
    "weights": [450, 45, 135, 45, 90, 9, 18, 8]}'::jsonb
$$;
revoke all on function public.fco_glxh_wheel_rules() from public, anon, authenticated;

commit;

-- Kiểm tra sau khi chạy: ra 1.00 (% ra gói IP All +8 mỗi lượt).
select round(100.0 * (r->'weights'->>7)::numeric / (select sum(value::numeric) from jsonb_array_elements_text(r->'weights')), 2) as ti_le_ip8_phan_tram
from (select public.fco_glxh_wheel_rules() as r) x;