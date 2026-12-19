-- Thẻ riêng sự kiện "Tạo thẻ cầu thủ của bạn": 4902 Triệu Vân (mùa EL, ST, OVR 132, Trung Quốc, CSA vàng Bậc thầy chạy chỗ, team color Juventus) — 2026-12-19.
-- Ảnh ghép bằng scripts/add-custom-cards.py (nền + chữ ST + lương 33 của Iván Zamorano EL 4163, cờ Trung Quốc dán đè); danh sách bên game: src/custom-cards.ts.
-- Chạy sau 202612100023_fco_custom_card_nani.sql (bảng fco_custom_cards). Thẻ riêng, khoá giao dịch, tier el. Chạy lại được.
-- Sau khi chạy: Quản trị FC → Đồng bộ dữ liệu (cầu thủ, giá).
begin;
insert into public.fco_custom_cards (player_id, label) values (4902, 'Triệu Vân · EL')
  on conflict (player_id) do update set label = excluded.label;
insert into public.fco_player_tiers (player_id, tier) values (4902,'el')
  on conflict (player_id) do update set tier = excluded.tier;
insert into public.fco_trade_locks (label, first_id, last_id) values ('MYCARD-4902', 4902, 4902)
  on conflict (label) do update set first_id = excluded.first_id, last_id = excluded.last_id;
commit;
