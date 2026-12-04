begin;

-- Mùa ML (MYTHICAL LEGEND, G. Bale id 4684): hệ thống KHÔNG BÁN ở bất kỳ cấp nào (người dùng 2026-12-04: "Tăng giá thẻ G.Bale này lên gấp 10 lần và hệ thống không bán"),
-- như EL / TSUBASA / NARUTO / TKL (fco_mkt_no_system): không có dòng hệ thống ở TTCN, mua từ hệ thống báo FCO_NO_SYSTEM_SALE.
-- Người chơi vẫn treo bán / đặt mua với nhau và bán cho hệ thống như mọi thẻ. Thêm cầu thủ ML mới thì nâng last_id.
-- Giá ×10 (src/group-price.ts SEASON_PRICE_FACTOR.ml) và gói ML (ALL) 8.880.000 BP lên máy chủ qua Quản trị FC → Đồng bộ dữ liệu, không nằm trong file này.
-- Chạy sau 202612040001_fco_season_ml.sql. Chạy lại được.

insert into public.fco_mkt_no_system (label, first_id, last_id) values ('ML', 4684, 4684)
  on conflict (label) do update set first_id = excluded.first_id, last_id = excluded.last_id;

commit;