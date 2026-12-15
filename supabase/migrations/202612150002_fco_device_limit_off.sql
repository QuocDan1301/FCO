-- Bỏ hẳn giới hạn "mỗi thiết bị một tài khoản nhận quà" (người dùng 2026-12-15: "Bỏ giới hạn thiết bị").
-- Trước đây (202611110014_fco_anti_clone.sql, 202611170016_fco_daily_device_current.sql) quà ngày, lượt Bi Lắc miễn phí, gift code và quà vô địch
-- cúp Penalty đều qua fco_device_claim: thiết bị đã nhận cho tài khoản khác → FCO_DEVICE_LIMIT. Mọi chỗ chặn đều đi qua hàm này, nên chỉ cần
-- cho nó không làm gì: không xét, không ghi lượt nhận. Không đụng tới:
--   · fco_heartbeat / fco_devices: vẫn ghi thiết bị + IP để tab "Nghi clone" trong Quản trị FC xem được.
--   · 1 tài khoản – 1 thiết bị cùng lúc (202612030002_fco_single_device.sql, FCO_OTHER_DEVICE) — luật đăng nhập, khác luật nhận quà.
--   · Giới hạn theo TÀI KHOẢN (1 lần/ngày, mỗi gift code 1 lần/tài khoản…) vẫn như cũ.
-- Bật lại: chạy lại phần tạo hàm trong 202611170016_fco_daily_device_current.sql. Chạy lại được.
begin;
create or replace function public.fco_device_claim(p_uid uuid, p_kind text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  return;   -- 202612150002: bỏ giới hạn thiết bị
end;
$$;
revoke all on function public.fco_device_claim(uuid, text) from public, anon, authenticated;
commit;