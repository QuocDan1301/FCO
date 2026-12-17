begin;

-- VÒNG QUAY QUÀ GLXH: MỖI NGÀY NHẬN TỐI ĐA 30 LƯỢT (người dùng 2026-12-17: "Giảm số lượt quay 1 ngày nhận tối đa 30 lượt"; trước là 50).
--   · Chỉ đổi dailyCap 50 → 30 trong fco_glxh_wheel_rules(); quà, thứ tự ô, tỉ lệ giữ như 202612170005_fco_glxh_wheel_odds.sql.
--     Quay tối đa mỗi lần bấm (maxSpin) vẫn 50 vì lượt chưa quay được cộng dồn qua các ngày.
--   · Trigger fco_glxh_wheel_on_win (202612170002_fco_glxh_wheel.sql) đọc dailyCap mỗi lần thắng nên áp dụng ngay:
--     ai hôm nay đã nhận ≥ 30 lượt thì thắng thêm không nhận nữa tới ngày mai; lượt đã nhận (kể cả quá 30) giữ nguyên, không bị trừ.
-- Khớp src/glxh-wheel.ts (WHEEL_DAILY_CAP) — tests/glxh-wheel.test.ts, supabase/tests/fco-glxh-wheel.pglite.mjs.
-- Chạy SAU 202612170005_fco_glxh_wheel_odds.sql. Chạy lại được.

create or replace function public.fco_glxh_wheel_rules() returns jsonb language sql immutable set search_path = '' as $$
  select '{"dailyCap": 30, "maxSpin": 50,
    "prizes": [{"bp": 100000000000}, {"pack": "vqgl-el132", "count": 1}, {"bp": 150000000000}, {"pack": "vqgl-my132", "count": 1},
               {"bp": 250000000000}, {"pack": "vqgl-pxr-all", "count": 1}, {"bp": 1000000000000}, {"pack": "vqgl-ip-all-8", "count": 1}],
    "weights": [50, 5, 15, 5, 10, 1, 2, 3]}'::jsonb
$$;
revoke all on function public.fco_glxh_wheel_rules() from public, anon, authenticated;

commit;

-- Kiểm tra sau khi chạy: ra 30.
select (public.fco_glxh_wheel_rules()->>'dailyCap')::integer as luot_toi_da_moi_ngay;
