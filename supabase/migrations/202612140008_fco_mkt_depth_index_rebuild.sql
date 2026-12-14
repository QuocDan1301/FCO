-- Sửa tiếp 202612140007_fco_mkt_depth_index.sql (2026-12-14): chạy trong SQL Editor báo "upstream timeout" → lần dựng
-- "concurrently" bị cắt giữa chừng, để lại chỉ mục HỎNG (pg_index.indisvalid = false): không dùng được để tra cứu
-- nhưng vẫn phải cập nhật mỗi lần mua / bán. "if not exists" thấy đã có nên chạy lại 0007 không sửa được.
-- Nay: xoá chỉ mục hỏng rồi dựng lại kiểu thường (một lượt quét bảng, nhanh hơn nhiều so với concurrently phải chờ mọi
-- giao dịch đang mở). Trong lúc dựng (thường vài giây) lệnh mua / bán phải chờ; không lấy được khoá trong 10 s thì báo lỗi,
-- không làm treo chợ — khi đó chạy lại lúc vắng người. Chạy lại được.
begin;
set local lock_timeout = '10s';
set local statement_timeout = '5min';
drop index if exists public.fco_mkt_orders_closed_sell;
create index fco_mkt_orders_closed_sell
  on public.fco_mkt_orders (player_id, level, closed_at)
  where side = 'sell' and status in ('filled', 'system');
commit;