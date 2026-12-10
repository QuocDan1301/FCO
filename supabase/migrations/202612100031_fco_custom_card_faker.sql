-- Thẻ riêng sự kiện "Tạo thẻ cầu thủ của bạn": 4840 Quỷ Vương Faker (mùa NARUTO, ST, OVR 132, Hàn Quốc) — 2026-12-10.
-- Chạy sau 202612100023_fco_custom_card_nani.sql (bảng fco_custom_cards). Thẻ riêng, khoá giao dịch, tier naruto.
begin;
insert into public.fco_custom_cards (player_id, label) values (4840, 'Quỷ Vương Faker · NARUTO')
  on conflict (player_id) do update set label = excluded.label;
insert into public.fco_player_tiers (player_id, tier) values (4840,'naruto')
  on conflict (player_id) do update set tier = excluded.tier;
insert into public.fco_trade_locks (label, first_id, last_id) values ('MYCARD-4840', 4840, 4840)
  on conflict (label) do update set first_id = excluded.first_id, last_id = excluded.last_id;
commit;
