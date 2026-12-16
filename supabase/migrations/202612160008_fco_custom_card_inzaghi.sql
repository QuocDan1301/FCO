-- Thẻ riêng sự kiện "Tạo thẻ cầu thủ của bạn": 4894 Filippo Inzaghi (mùa EL, ST, OVR 130, Ý, CSA vàng Sát thủ băng cắt) — 2026-12-16.
-- Ảnh ghép bằng scripts/add-custom-cards.py; danh sách bên game: src/custom-cards.ts.
-- Chạy sau 202612100023_fco_custom_card_nani.sql (bảng fco_custom_cards). Thẻ riêng, khoá giao dịch, tier el. Chạy lại được.
-- Sau khi chạy: Quản trị FC → Đồng bộ dữ liệu (cầu thủ, giá).
begin;
insert into public.fco_custom_cards (player_id, label) values (4894, 'Filippo Inzaghi · EL')
  on conflict (player_id) do update set label = excluded.label;
insert into public.fco_player_tiers (player_id, tier) values (4894,'el')
  on conflict (player_id) do update set tier = excluded.tier;
insert into public.fco_trade_locks (label, first_id, last_id) values ('MYCARD-4894', 4894, 4894)
  on conflict (label) do update set first_id = excluded.first_id, last_id = excluded.last_id;
commit;
