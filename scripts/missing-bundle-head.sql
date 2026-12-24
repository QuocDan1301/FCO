-- GỘP CÁC FILE MÁY CHỦ THẬT CÒN THIẾU (kết quả kiem-tra-thieu-migration.sql người dùng gửi 2026-12-24: 25 file) + 2 file không dò được mà chuỗi cần
-- (202612230005_fco_protect_limit_10.sql, 202612230008_fco_upgrade_leap.sql). SINH bởi scripts/build-missing-bundle.py, đừng sửa tay.
-- CHẠY MỘT LẦN DUY NHẤT FILE NÀY thay cho cả danh sách. KHÔNG chạy lẻ từng file trong danh sách: bốn file phải đổi mới an toàn trên máy chủ đã giảm BP 100 lần:
--   · 202612230001: bỏ phần ghi bảng giá (file đó theo thang ÷32, chạy muộn sẽ làm hệ thống mua thẻ cũ đắt gấp ~3 lần). Bảng ÷100 sẵn có được giữ nguyên.
--   · 202612230002: bỏ chỉ mục trên bảng lệnh 2,8 triệu dòng; gắn lại bước soát giá (202612240014) và hoàn lệnh mua mỗi kỳ giá (202612240025).
--   · 202612230003: mốc "thẻ cũ" là lúc chạy file; nếu máy chủ đã đồng bộ OVR mới từ trước thì lấy lần Đồng bộ dữ liệu gần nhất.
-- Thứ tự: bật Bảo trì → chạy file này → chạy lại kiem-tra-thieu-migration.sql (phải hết) → đẩy bản game mới → Đồng bộ dữ liệu → tắt Bảo trì.
-- Một giao dịch: có lỗi thì không đổi gì. Chạy lại được. Test: supabase/tests/fco-missing-bundle.pglite.mjs.
begin;
set local lock_timeout = '20s';
set local statement_timeout = '10min';

do $$
begin
  if to_regclass('public.fco_bp_rescales') is null or to_regclass('public.fco_mkt_sys_buy') is null then
    raise exception 'Máy chủ này chưa giảm BP 100 lần: chưa dùng được file gộp. Chạy kiem-tra-thieu-migration.sql và gửi kết quả.';
  end if;
  if (select count(*) from public.fco_bp_rescales where key in ('div32', 'div100')) < 2 or (select count(*) from public.fco_mkt_sys_buy) < 2985 then
    raise exception 'Máy chủ này chưa giảm BP xong hoặc thiếu bảng giá mua lại: chưa dùng được file gộp. Chạy kiem-tra-thieu-migration.sql và gửi kết quả.';
  end if;
  if position('fco_mkt_price_check' in pg_get_functiondef('public.fco_mkt_settle()'::regprocedure)) = 0 or to_regprocedure('public.fco_mkt_expire_buys()') is null then
    raise exception 'Thiếu 202612240014 hoặc 202612240025: chạy hai file đó trước rồi chạy lại file này.';
  end if;
end $$;
