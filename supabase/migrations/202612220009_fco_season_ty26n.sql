begin;

-- Mùa 26TY-N (26 TOTY NOMINEE, mã FC Online 855, người dùng 2026-12-22): 77 thẻ id 5476–5552 (scripts/data/ty26n.csv, scripts/import-ty26n.py;
-- dữ liệu fifaaddict.com). BXH Đập thẻ cần mùa của từng thẻ trên máy chủ (fco_player_tiers). Hệ thống bán như mùa thường (không thêm fco_mkt_no_system).
-- Sau khi chạy: Quản trị FC → Đồng bộ dữ liệu (cầu thủ, giá, nhóm giá, gói 26TY-N (ALL)). Chạy lại được.

insert into public.fco_player_tiers (player_id, tier) values
  (5476,'ty26n'),(5477,'ty26n'),(5478,'ty26n'),(5479,'ty26n'),(5480,'ty26n'),(5481,'ty26n'),(5482,'ty26n'),(5483,'ty26n'),(5484,'ty26n'),(5485,'ty26n'),(5486,'ty26n'),(5487,'ty26n'),(5488,'ty26n'),(5489,'ty26n'),(5490,'ty26n'),(5491,'ty26n'),(5492,'ty26n'),(5493,'ty26n'),(5494,'ty26n'),(5495,'ty26n'),(5496,'ty26n'),(5497,'ty26n'),(5498,'ty26n'),(5499,'ty26n'),(5500,'ty26n'),(5501,'ty26n'),(5502,'ty26n'),(5503,'ty26n'),(5504,'ty26n'),(5505,'ty26n'),(5506,'ty26n'),(5507,'ty26n'),(5508,'ty26n'),(5509,'ty26n'),(5510,'ty26n'),(5511,'ty26n'),(5512,'ty26n'),(5513,'ty26n'),(5514,'ty26n'),(5515,'ty26n'),(5516,'ty26n'),(5517,'ty26n'),(5518,'ty26n'),(5519,'ty26n'),(5520,'ty26n'),(5521,'ty26n'),(5522,'ty26n'),(5523,'ty26n'),(5524,'ty26n'),(5525,'ty26n'),(5526,'ty26n'),(5527,'ty26n'),(5528,'ty26n'),(5529,'ty26n'),(5530,'ty26n'),(5531,'ty26n'),(5532,'ty26n'),(5533,'ty26n'),(5534,'ty26n'),(5535,'ty26n'),(5536,'ty26n'),(5537,'ty26n'),(5538,'ty26n'),(5539,'ty26n'),(5540,'ty26n'),(5541,'ty26n'),(5542,'ty26n'),(5543,'ty26n'),(5544,'ty26n'),(5545,'ty26n'),(5546,'ty26n'),(5547,'ty26n'),(5548,'ty26n'),(5549,'ty26n'),(5550,'ty26n'),(5551,'ty26n'),(5552,'ty26n')
on conflict (player_id) do update set tier = excluded.tier;

commit;
