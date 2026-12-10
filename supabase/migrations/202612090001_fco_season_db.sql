begin;

-- Mùa DB (DRAGON BALL, độc quyền TFC VIP, người dùng gửi ảnh 2026-12-09): 49 thẻ id 4785–4833 (scripts/data/db.csv, scripts/import-db.py;
-- thẻ dựng từ khung rồng thần + ảnh nhân vật / cầu thủ người dùng gửi).
-- 1) BXH Đập +8 cần mùa của từng thẻ trên máy chủ (fco_player_tiers).
-- 2) Hệ thống KHÔNG BÁN thẻ DB ở bất kỳ cấp nào, như MY / NARUTO (fco_mkt_no_system); người chơi vẫn treo bán / đặt mua với nhau
--    và bán cho hệ thống như mọi thẻ. Thêm cầu thủ DB mới thì nâng last_id bằng migration MỚI.
-- Sau khi chạy: Quản trị FC → Đồng bộ dữ liệu (cầu thủ, giá, gói DB (ALL)).
-- Chạy sau 202612080001_fco_pk_cup_8.sql. Chạy lại được.

insert into public.fco_player_tiers (player_id, tier) values
  (4785,'db'), (4786,'db'), (4787,'db'), (4788,'db'), (4789,'db'), (4790,'db'), (4791,'db'), (4792,'db'), (4793,'db'), (4794,'db'),
  (4795,'db'), (4796,'db'), (4797,'db'), (4798,'db'), (4799,'db'), (4800,'db'), (4801,'db'), (4802,'db'), (4803,'db'), (4804,'db'),
  (4805,'db'), (4806,'db'), (4807,'db'), (4808,'db'), (4809,'db'), (4810,'db'), (4811,'db'), (4812,'db'), (4813,'db'), (4814,'db'),
  (4815,'db'), (4816,'db'), (4817,'db'), (4818,'db'), (4819,'db'), (4820,'db'), (4821,'db'), (4822,'db'), (4823,'db'), (4824,'db'),
  (4825,'db'), (4826,'db'), (4827,'db'), (4828,'db'), (4829,'db'), (4830,'db'), (4831,'db'), (4832,'db'), (4833,'db')
on conflict (player_id) do update set tier = excluded.tier;

insert into public.fco_mkt_no_system (label, first_id, last_id) values ('DB', 4785, 4833)
  on conflict (label) do update set first_id = excluded.first_id, last_id = excluded.last_id;

commit;
