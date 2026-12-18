begin;

-- VÒNG QUAY QUÀ GLXH: GIẤU TỈ LỆ KHỎI GAME (người dùng 2026-12-17: "ẩn tỉ lệ" rồi "gửi tôi migration").
--   · fco_glxh_wheel_state() thôi gửi 'weights' (trọng số từng ô) về trình duyệt — trước đó (202612170002_fco_glxh_wheel.sql) ai xem
--     dữ liệu mạng vẫn tính được tỉ lệ dù game đã gỡ bảng "Tỉ lệ mỗi lượt". Game cũng bỏ hằng số trọng số khỏi mã (src/glxh-wheel.ts).
--   · Tỉ lệ thật vẫn ở fco_glxh_wheel_rules() (bản mới nhất 202612170006_fco_glxh_wheel_cap30.sql, hàm nội bộ, người chơi không gọi được);
--     fco_glxh_wheel_spin vẫn chọn ô theo trọng số như cũ. Quà, số lượt, lịch sử không đổi.
-- Khớp src/glxh-wheel.ts — tests/glxh-wheel.test.ts, supabase/tests/fco-glxh-wheel.pglite.mjs.
-- Chạy SAU 202612170006_fco_glxh_wheel_cap30.sql. Chạy lại được.

-- Trạng thái của tôi + quà từng ô (để game vẽ vòng quay) + số lượt quay tối đa mỗi lần bấm. KHÔNG có trọng số.
create or replace function public.fco_glxh_wheel_state() returns jsonb language plpgsql security definer set search_path = '' as $$
declare uid uuid := public.fco_require_user(); r jsonb := public.fco_glxh_wheel_rules();
begin
  return public.fco_glxh_wheel_view(uid) || jsonb_build_object('prizes', r->'prizes', 'maxSpin', r->'maxSpin');
end;
$$;

revoke all on function public.fco_glxh_wheel_state() from public, anon;
grant execute on function public.fco_glxh_wheel_state() to authenticated;

commit;

-- Kiểm tra sau khi chạy: ra false (hàm trạng thái không còn gửi trọng số).
select position('weights' in pg_get_functiondef('public.fco_glxh_wheel_state()'::regprocedure)) > 0 as con_gui_ti_le;
