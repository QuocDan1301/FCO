-- Thẻ riêng sự kiện "Tạo thẻ cầu thủ của bạn": 4895 Vũ Mạnh Cường (mùa MY, ST, OVR 130, Việt Nam, CSA vàng Sát thủ băng cắt) — 2026-12-16.
-- Ảnh ghép bằng scripts/add-custom-cards.py; danh sách bên game: src/custom-cards.ts.
-- Chạy sau 202612100023_fco_custom_card_nani.sql (bảng fco_custom_cards). Thẻ riêng, khoá giao dịch, tier my. Chạy lại được.
-- Sau khi chạy: Quản trị FC → Đồng bộ dữ liệu (cầu thủ, giá).
begin;
insert into public.fco_custom_cards (player_id, label) values (4895, 'Vũ Mạnh Cường · MY')
  on conflict (player_id) do update set label = excluded.label;
insert into public.fco_player_tiers (player_id, tier) values (4895,'my')
  on conflict (player_id) do update set tier = excluded.tier;
insert into public.fco_trade_locks (label, first_id, last_id) values ('MYCARD-4895', 4895, 4895)
  on conflict (label) do update set first_id = excluded.first_id, last_id = excluded.last_id;
commit;
