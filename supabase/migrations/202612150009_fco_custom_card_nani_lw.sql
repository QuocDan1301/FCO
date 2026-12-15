-- Thẻ riêng sự kiện "Tạo thẻ cầu thủ của bạn": 4889 Nani LW (mùa EL, LW, OVR 132, Bồ Đào Nha, CSA vàng Siêu Bứt Tốc; thẻ thứ hai cùng tên 4836) — 2026-12-15.
-- Ảnh ghép bằng scripts/add-custom-cards.py; danh sách bên game: src/custom-cards.ts.
-- Chạy sau 202612100023_fco_custom_card_nani.sql (bảng fco_custom_cards). Thẻ riêng, khoá giao dịch, tier el. Chạy lại được.
-- Sau khi chạy: Quản trị FC → Đồng bộ dữ liệu (cầu thủ, giá).
begin;
insert into public.fco_custom_cards (player_id, label) values (4889, 'Nani · EL LW')
  on conflict (player_id) do update set label = excluded.label;
insert into public.fco_player_tiers (player_id, tier) values (4889,'el')
  on conflict (player_id) do update set tier = excluded.tier;
insert into public.fco_trade_locks (label, first_id, last_id) values ('MYCARD-4889', 4889, 4889)
  on conflict (label) do update set first_id = excluded.first_id, last_id = excluded.last_id;
commit;
