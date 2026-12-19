-- Thẻ riêng sự kiện "Tạo thẻ cầu thủ của bạn": 4901 Sully (mùa IP, ST, OVR 136, Việt Nam, CSA vàng Ảo thuật gia; mèo trắng đốm xám) — 2026-12-19.
-- Ảnh ghép bằng scripts/add-custom-cards.py (nền M. van Basten IP 378, cờ VN Đỗ Hùng Dũng IP 323); danh sách bên game: src/custom-cards.ts.
-- Chạy sau 202612100023_fco_custom_card_nani.sql (bảng fco_custom_cards). Thẻ riêng, khoá giao dịch, tier prime. Chạy lại được.
-- Sau khi chạy: Quản trị FC → Đồng bộ dữ liệu (cầu thủ, giá).
begin;
insert into public.fco_custom_cards (player_id, label) values (4901, 'Sully · IP ST')
  on conflict (player_id) do update set label = excluded.label;
insert into public.fco_player_tiers (player_id, tier) values (4901,'prime')
  on conflict (player_id) do update set tier = excluded.tier;
insert into public.fco_trade_locks (label, first_id, last_id) values ('MYCARD-4901', 4901, 4901)
  on conflict (label) do update set first_id = excluded.first_id, last_id = excluded.last_id;
commit;
