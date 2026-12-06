begin;

-- Mùa MY (MYTHIC, người dùng 2026-12-06): 50 thẻ id 4685–4734 (scripts/data/my.csv, scripts/import-my.py; thẻ dựng từ khung trống khungtheMY.mp4 + chân dung).
-- 1) BXH Đập +8 cần mùa của từng thẻ trên máy chủ (fco_player_tiers).
-- 2) Hệ thống KHÔNG BÁN thẻ MY ở bất kỳ cấp nào, như EL / ML (fco_mkt_no_system) — mình tự chọn theo EL vì MY = EL +1 OVR; người chơi vẫn treo bán /
--    đặt mua với nhau và bán cho hệ thống như mọi thẻ. Thêm cầu thủ MY mới thì nâng last_id.
-- Sau khi chạy: Quản trị FC → Đồng bộ dữ liệu (cầu thủ, giá, gói MY (ALL)).
-- Chạy sau 202612050006_fco_dcss_ms_quick.sql. Chạy lại được.

insert into public.fco_player_tiers (player_id, tier) values
  (4685,'my'), (4686,'my'), (4687,'my'), (4688,'my'), (4689,'my'), (4690,'my'), (4691,'my'), (4692,'my'), (4693,'my'), (4694,'my'),
  (4695,'my'), (4696,'my'), (4697,'my'), (4698,'my'), (4699,'my'), (4700,'my'), (4701,'my'), (4702,'my'), (4703,'my'), (4704,'my'),
  (4705,'my'), (4706,'my'), (4707,'my'), (4708,'my'), (4709,'my'), (4710,'my'), (4711,'my'), (4712,'my'), (4713,'my'), (4714,'my'),
  (4715,'my'), (4716,'my'), (4717,'my'), (4718,'my'), (4719,'my'), (4720,'my'), (4721,'my'), (4722,'my'), (4723,'my'), (4724,'my'),
  (4725,'my'), (4726,'my'), (4727,'my'), (4728,'my'), (4729,'my'), (4730,'my'), (4731,'my'), (4732,'my'), (4733,'my'), (4734,'my')
on conflict (player_id) do update set tier = excluded.tier;

insert into public.fco_mkt_no_system (label, first_id, last_id) values ('MY', 4685, 4734)
  on conflict (label) do update set first_id = excluded.first_id, last_id = excluded.last_id;

commit;
