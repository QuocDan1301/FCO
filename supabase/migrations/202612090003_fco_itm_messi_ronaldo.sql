begin;

-- Thêm 2 thẻ ICON TM (người dùng 2026-12-09: "thêm 2 cầu thủ này vào mùa ITM"): 4834 L. Messi, 4835 Cristiano Ronaldo
-- (thẻ ghép từ thẻ ITM có sẵn + ảnh chân dung người dùng gửi, scripts/add-itm-cards.py).
-- 1) BXH Đập +8 cần mùa của từng thẻ trên máy chủ (fco_player_tiers).
-- 2) Cờ tỷ phú: thẻ ICON TM vào bể quà như mọi thẻ ITM (fco_ctp_draft_pool, cấp 1).
-- Hệ thống vẫn bán thẻ ITM như cũ (không thêm vào fco_mkt_no_system). Ô CSA vàng +7 xét theo tên mùa 'ICON TM' nên tự áp dụng.
-- Sau khi chạy: Quản trị FC → Đồng bộ dữ liệu (cầu thủ, giá). Chạy sau 202612090002_fco_admin_pin_set.sql. Chạy lại được.

insert into public.fco_player_tiers (player_id, tier) values (4834,'eternal'), (4835,'eternal')
on conflict (player_id) do update set tier = excluded.tier;

insert into public.fco_ctp_draft_pool (player_id, level) values (4834,1), (4835,1)
  on conflict (player_id) do update set level = excluded.level;

commit;
