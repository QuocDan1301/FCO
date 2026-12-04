begin;

-- Mùa ML (MYTHICAL LEGEND, người dùng 2026-12-04): 1 thẻ G. Bale id 4684 (scripts/data/ml.csv, scripts/import-ml.py; ảnh thẻ người dùng gửi).
-- BXH Đập +8 cần mùa của từng thẻ trên máy chủ (fco_player_tiers). Sau khi chạy: Quản trị FC → Đồng bộ dữ liệu (cầu thủ, giá, gói ML (ALL)).
-- Chạy sau 202612030002_fco_single_device.sql. Chạy lại được.

insert into public.fco_player_tiers (player_id, tier) values
  (4684,'ml')
on conflict (player_id) do update set tier = excluded.tier;

commit;
