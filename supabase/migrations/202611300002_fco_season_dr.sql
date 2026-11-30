begin;

-- Mùa DR (DERBY RIVALS, mã FC Online 881, người dùng 2026-11-30): 35 thẻ id 4465–4499 (scripts/data/dr.csv, scripts/import-dr.py; dữ liệu fifaaddict.com).
-- BXH Đập +8 cần mùa của từng thẻ trên máy chủ (fco_player_tiers). Sau khi chạy: Quản trị FC → Đồng bộ dữ liệu (cầu thủ, giá, gói DR (ALL)).
-- Chạy sau 202611300001_fco_add_missing_cards.sql. Chạy lại được.

insert into public.fco_player_tiers (player_id, tier) values
  (4465,'dr'),(4466,'dr'),(4467,'dr'),(4468,'dr'),(4469,'dr'),(4470,'dr'),(4471,'dr'),(4472,'dr'),(4473,'dr'),(4474,'dr'),(4475,'dr'),(4476,'dr'),(4477,'dr'),(4478,'dr'),(4479,'dr'),(4480,'dr'),(4481,'dr'),(4482,'dr'),(4483,'dr'),(4484,'dr'),(4485,'dr'),(4486,'dr'),(4487,'dr'),(4488,'dr'),(4489,'dr'),(4490,'dr'),(4491,'dr'),(4492,'dr'),(4493,'dr'),(4494,'dr'),(4495,'dr'),(4496,'dr'),(4497,'dr'),(4498,'dr'),(4499,'dr')
on conflict (player_id) do update set tier = excluded.tier;

commit;