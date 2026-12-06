begin;

-- Mùa MY (MYTHIC) đợt 2 (người dùng 2026-12-06 gửi thêm cầu thủ số 51–100): 50 thẻ id 4735–4784 (scripts/data/my.csv, scripts/import-my.py).
-- 1) BXH Đập +8 cần mùa của từng thẻ trên máy chủ (fco_player_tiers).
-- 2) Hệ thống không bán thẻ MY: nới khoảng id 'MY' thành 4685–4784 (fco_mkt_no_system).
-- Sau khi chạy: Quản trị FC → Đồng bộ dữ liệu (cầu thủ, giá, gói MY (ALL)).
-- Chạy sau 202612060001_fco_season_my.sql (đừng chạy lại 0001 sau file này — nó đặt lại last_id = 4734). Chạy lại được.

insert into public.fco_player_tiers (player_id, tier) values
  (4735,'my'), (4736,'my'), (4737,'my'), (4738,'my'), (4739,'my'), (4740,'my'), (4741,'my'), (4742,'my'), (4743,'my'), (4744,'my'),
  (4745,'my'), (4746,'my'), (4747,'my'), (4748,'my'), (4749,'my'), (4750,'my'), (4751,'my'), (4752,'my'), (4753,'my'), (4754,'my'),
  (4755,'my'), (4756,'my'), (4757,'my'), (4758,'my'), (4759,'my'), (4760,'my'), (4761,'my'), (4762,'my'), (4763,'my'), (4764,'my'),
  (4765,'my'), (4766,'my'), (4767,'my'), (4768,'my'), (4769,'my'), (4770,'my'), (4771,'my'), (4772,'my'), (4773,'my'), (4774,'my'),
  (4775,'my'), (4776,'my'), (4777,'my'), (4778,'my'), (4779,'my'), (4780,'my'), (4781,'my'), (4782,'my'), (4783,'my'), (4784,'my')
on conflict (player_id) do update set tier = excluded.tier;

insert into public.fco_mkt_no_system (label, first_id, last_id) values ('MY', 4685, 4784)
  on conflict (label) do update set first_id = excluded.first_id, last_id = excluded.last_id;

commit;
