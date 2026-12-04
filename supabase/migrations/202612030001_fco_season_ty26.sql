begin;

-- Mùa 26TY (26 TEAM OF THE YEAR, mã FC Online 854, người dùng 2026-12-03): 23 thẻ id 4661–4683 (scripts/data/ty26.csv, scripts/import-ty26.py; dữ liệu fifaaddict.com).
-- BXH Đập +8 cần mùa của từng thẻ trên máy chủ (fco_player_tiers). Sau khi chạy: Quản trị FC → Đồng bộ dữ liệu (cầu thủ, giá, gói 26TOTY (ALL)).
-- Chạy sau 202612020004_fco_ctp_jackpot_full.sql. Chạy lại được.

insert into public.fco_player_tiers (player_id, tier) values
  (4661,'ty26'),(4662,'ty26'),(4663,'ty26'),(4664,'ty26'),(4665,'ty26'),(4666,'ty26'),(4667,'ty26'),(4668,'ty26'),(4669,'ty26'),(4670,'ty26'),(4671,'ty26'),(4672,'ty26'),(4673,'ty26'),(4674,'ty26'),(4675,'ty26'),(4676,'ty26'),(4677,'ty26'),(4678,'ty26'),(4679,'ty26'),(4680,'ty26'),(4681,'ty26'),(4682,'ty26'),(4683,'ty26')
on conflict (player_id) do update set tier = excluded.tier;

commit;
