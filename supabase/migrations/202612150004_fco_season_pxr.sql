begin;

-- Mùa PXR (PHOENIX RISING, độc quyền TFC VIP, người dùng 2026-12-15): 31 thẻ id 4855–4885 (scripts/data/pxr.csv, scripts/import-pxr-cards.py;
-- thẻ dựng từ khung trống phượng hoàng lửa + chân dung cầu thủ).
-- 1) BXH Đập +8 cần mùa của từng thẻ trên máy chủ (fco_player_tiers).
-- 2) Hệ thống KHÔNG BÁN thẻ PXR ở bất kỳ cấp nào, như MY / DB (fco_mkt_no_system); người chơi vẫn treo bán / đặt mua với nhau
--    và bán cho hệ thống như mọi thẻ. Thêm cầu thủ PXR mới thì nâng last_id bằng migration MỚI.
-- Sau khi chạy: Quản trị FC → Đồng bộ dữ liệu (cầu thủ, giá, gói PXR (ALL)).
-- Chạy sau 202612150003_fco_custom_card_camera.sql. Chạy lại được.

insert into public.fco_player_tiers (player_id, tier) values
  (4855,'pxr'), (4856,'pxr'), (4857,'pxr'), (4858,'pxr'), (4859,'pxr'), (4860,'pxr'), (4861,'pxr'), (4862,'pxr'), (4863,'pxr'), (4864,'pxr'),
  (4865,'pxr'), (4866,'pxr'), (4867,'pxr'), (4868,'pxr'), (4869,'pxr'), (4870,'pxr'), (4871,'pxr'), (4872,'pxr'), (4873,'pxr'), (4874,'pxr'),
  (4875,'pxr'), (4876,'pxr'), (4877,'pxr'), (4878,'pxr'), (4879,'pxr'), (4880,'pxr'), (4881,'pxr'), (4882,'pxr'), (4883,'pxr'), (4884,'pxr'),
  (4885,'pxr')
on conflict (player_id) do update set tier = excluded.tier;

insert into public.fco_mkt_no_system (label, first_id, last_id) values ('PXR', 4855, 4885)
  on conflict (label) do update set first_id = excluded.first_id, last_id = excluded.last_id;

commit;