begin;

-- Mùa TKL (THREE KINGDOMS LEGEND, người dùng 2026-11-25): 5 thẻ id 4454–4458 (scripts/data/tkl.csv, scripts/import-tkl.py).
-- BXH Đập +8 cần mùa của từng thẻ trên máy chủ (fco_player_tiers). Sau khi chạy: Quản trị FC → Đồng bộ dữ liệu (cầu thủ, giá, gói TKL (ALL)).
-- Chạy sau 202611250013_fco_catalog_sync_upsert.sql. Chạy lại được.

insert into public.fco_player_tiers (player_id, tier) values
  (4454,'tkl'),(4455,'tkl'),(4456,'tkl'),(4457,'tkl'),(4458,'tkl')
on conflict (player_id) do update set tier = excluded.tier;

commit;
