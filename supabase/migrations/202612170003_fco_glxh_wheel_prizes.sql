begin;

-- VÒNG QUAY QUÀ GLXH: ĐỔI QUÀ + TỈ LỆ, XẾP Ô BP XEN KẼ GÓI THẺ (người dùng 2026-12-17: "100B (tỉ lệ 40%), 150B BP (tỉ lệ 19%), 1000B BP
-- (tỉ lệ 3%), Gói EL 132+ (tỉ lệ 10%), Gói MY 132+ (10%), Gói PRX All (1%), 250B BP (10%), Gói IP All +8 (5%). Điều chỉnh tỉ lệ và các gói bp
-- xen lẫn các gói thẻ").
--   · 200B → 150B, 500B → 250B, 1000B giữ nhưng 5% → 3%. Các con số người dùng đưa cộng lại 98 (không phải 100) nên dùng làm TRỌNG SỐ:
--     tỉ lệ thật = trọng số / 98 (100B ≈ 40,8%, 150B ≈ 19,4%, 1000B ≈ 3,1%, EL / MY / 250B ≈ 10,2%, PXR ≈ 1,0%, IP ≈ 5,1%).
--   · Thứ tự ô trên vòng (theo chiều kim đồng hồ từ đỉnh), BP xen kẽ gói thẻ: 100B · EL 132+ · 150B · MY 132+ · 250B · PXR All · 1000B · IP All +8.
--   · Chỉ thay fco_glxh_wheel_rules(); luật nhận lượt (thắng +1, tối đa 50 / ngày, cộng dồn) giữ như 202612170002_fco_glxh_wheel.sql.
--     Lượt đã quay trước file này giữ nguyên quà cũ.
-- Khớp src/glxh-wheel.ts — tests/glxh-wheel.test.ts, supabase/tests/fco-glxh-wheel.pglite.mjs. Chạy SAU 202612170002_fco_glxh_wheel.sql.
-- Chạy lại được.

create or replace function public.fco_glxh_wheel_rules() returns jsonb language sql immutable set search_path = '' as $$
  select '{"dailyCap": 50, "maxSpin": 50,
    "prizes": [{"bp": 100000000000}, {"pack": "vqgl-el132", "count": 1}, {"bp": 150000000000}, {"pack": "vqgl-my132", "count": 1},
               {"bp": 250000000000}, {"pack": "vqgl-pxr-all", "count": 1}, {"bp": 1000000000000}, {"pack": "vqgl-ip-all-8", "count": 1}],
    "weights": [40, 10, 19, 10, 10, 1, 3, 5]}'::jsonb
$$;
revoke all on function public.fco_glxh_wheel_rules() from public, anon, authenticated;

commit;

-- Kiểm tra sau khi chạy: ra 98 (tổng trọng số).
select (select sum(value::numeric) from jsonb_array_elements_text(public.fco_glxh_wheel_rules()->'weights')) as tong_trong_so;
