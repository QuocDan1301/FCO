-- Thẻ riêng sự kiện "Tạo thẻ cầu thủ của bạn": 4843 Cristiano Ronaldo (mùa IP = tier prime, LB, OVR 136, CSA vàng Bậc thầy chạy chỗ) — 2026-12-13.
-- Ảnh ghép bằng scripts/add-custom-cards.py; danh sách bên game: src/custom-cards.ts.
-- Chạy sau 202612100023_fco_custom_card_nani.sql (bảng fco_custom_cards). Thẻ riêng, khoá giao dịch, tier prime. Chạy lại được.
-- Sau khi chạy: Quản trị FC → Đồng bộ dữ liệu (cầu thủ, giá).
begin;
insert into public.fco_custom_cards (player_id, label) values (4843, 'Cristiano Ronaldo · IP LB')
  on conflict (player_id) do update set label = excluded.label;
insert into public.fco_player_tiers (player_id, tier) values (4843,'prime')
  on conflict (player_id) do update set tier = excluded.tier;
insert into public.fco_trade_locks (label, first_id, last_id) values ('MYCARD-4843', 4843, 4843)
  on conflict (label) do update set first_id = excluded.first_id, last_id = excluded.last_id;
commit;