-- Thẻ riêng sự kiện "Tạo thẻ cầu thủ của bạn": 4839 Sữa (mùa MY, CB, OVR 135, Việt Nam) — 2026-12-10.
-- Chạy sau 202612100023_fco_custom_card_nani.sql (bảng fco_custom_cards). Như 0029: thẻ riêng, khoá giao dịch, tier my, không đánh số #n.
begin;
insert into public.fco_custom_cards (player_id, label) values (4839, 'Sữa · MY')
  on conflict (player_id) do update set label = excluded.label;
insert into public.fco_player_tiers (player_id, tier) values (4839,'my')
  on conflict (player_id) do update set tier = excluded.tier;
insert into public.fco_trade_locks (label, first_id, last_id) values ('MYCARD-4839', 4839, 4839)
  on conflict (label) do update set first_id = excluded.first_id, last_id = excluded.last_id;
commit;