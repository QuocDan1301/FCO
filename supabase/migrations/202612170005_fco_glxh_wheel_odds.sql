begin;

-- VÒNG QUAY QUÀ GLXH: ĐỔI TỈ LỆ (người dùng 2026-12-17: "100B (tỉ lệ 50%), 150B BP (tỉ lệ 15%), 1000B BP (tỉ lệ 2%), Gói EL 132+ (tỉ lệ 5%),
-- Gói MY 132+ (5%), Gói PRX All (1%), 250B BP (10%), Gói IP All +8 (3%). Điều chỉnh tỉ lệ và các phần quà").
--   · Quà và thứ tự ô giữ như 202612170003_fco_glxh_wheel_prizes.sql (BP xen kẽ gói thẻ): 100B · EL 132+ · 150B · MY 132+ · 250B · PXR All · 1000B · IP All +8.
--   · Trọng số mới 50 · 5 · 15 · 5 · 10 · 1 · 2 · 3 (trước 40 · 10 · 19 · 10 · 10 · 1 · 3 · 5). Các con số người dùng đưa cộng lại 91
--     (không phải 100) nên dùng làm TRỌNG SỐ: tỉ lệ thật = trọng số / 91 (100B ≈ 54,9%, 150B ≈ 16,5%, 250B ≈ 11,0%, EL / MY ≈ 5,5%,
--     IP ≈ 3,3%, 1000B ≈ 2,2%, PXR ≈ 1,1%).
--   · Chỉ thay fco_glxh_wheel_rules(); luật nhận lượt (thắng +1, tối đa 50 / ngày, cộng dồn) và lịch sử (202612170004) giữ nguyên.
-- Khớp src/glxh-wheel.ts — tests/glxh-wheel.test.ts, supabase/tests/fco-glxh-wheel.pglite.mjs.
-- Chạy SAU 202612170004_fco_glxh_wheel_history.sql. Chạy lại được.

create or replace function public.fco_glxh_wheel_rules() returns jsonb language sql immutable set search_path = '' as $$
  select '{"dailyCap": 50, "maxSpin": 50,
    "prizes": [{"bp": 100000000000}, {"pack": "vqgl-el132", "count": 1}, {"bp": 150000000000}, {"pack": "vqgl-my132", "count": 1},
               {"bp": 250000000000}, {"pack": "vqgl-pxr-all", "count": 1}, {"bp": 1000000000000}, {"pack": "vqgl-ip-all-8", "count": 1}],
    "weights": [50, 5, 15, 5, 10, 1, 2, 3]}'::jsonb
$$;
revoke all on function public.fco_glxh_wheel_rules() from public, anon, authenticated;

commit;

-- Kiểm tra sau khi chạy: ra 91 (tổng trọng số).
select (select sum(value::numeric) from jsonb_array_elements_text(public.fco_glxh_wheel_rules()->'weights')) as tong_trong_so;
