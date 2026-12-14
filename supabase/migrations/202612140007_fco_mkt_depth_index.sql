-- Server lag 2026-12-14 (người dùng báo "Server bị lag"). Dashboard: CPU chờ đĩa (IOwait) liên tục, bộ nhớ báo SEVERE.
-- pg_stat_statements: fco_mkt_depth (bảng giá khi mở Mua / Bán cầu thủ, mỗi bảng đang mở gọi 10 giây/lần) tốn nhiều thời gian nhất:
-- 80 nghìn lần gọi, trung bình 208 ms, đọc đĩa 2,27 triệu khối (gấp ~50 lần mọi lệnh khác).
-- Nguyên nhân: phần 'volume' (số lệnh bán đã khớp trong 2 giờ) lọc status in ('filled','system'). Chỉ mục duy nhất theo cầu thủ
-- là fco_mkt_orders_book, chỉ chứa lệnh status = 'open' → Postgres QUÉT CẢ BẢNG (~962 nghìn lệnh, EXPLAIN ANALYZE: ~1,1 s,
-- 30 nghìn trang ≈ 240 MB mỗi lần) → đẩy dữ liệu khác ra khỏi bộ nhớ, cả game chậm theo.
-- Sửa: chỉ mục riêng cho lệnh bán đã khớp theo (cầu thủ, cấp, lúc khớp). Không đổi hàm nào.
--
-- CHẠY RIÊNG FILE NÀY, đúng một câu lệnh (create index concurrently không chạy được trong begin/commit hay chung với lệnh khác).
-- "concurrently": dựng chỉ mục mà không khoá lệnh mua / bán đang chạy (mất khoảng vài chục giây – vài phút). Chạy lại được.
create index concurrently if not exists fco_mkt_orders_closed_sell
  on public.fco_mkt_orders (player_id, level, closed_at)
  where side = 'sell' and status in ('filled', 'system');