-- Thẻ riêng sự kiện "Tạo thẻ cầu thủ của bạn": 5691 A Long (mùa PXR, CM, OVR 136, Việt Nam, CSA vàng Dứt điểm 1 chạm) — 2026-12-29.
-- Ảnh ghép bằng scripts/add-custom-cards.py; danh sách bên game: src/custom-cards.ts.
-- Chạy sau 202612100023_fco_custom_card_nani.sql (bảng fco_custom_cards). Thẻ riêng, khoá giao dịch. Chạy lại được.
-- Sau khi chạy: Quản trị → Đồng bộ dữ liệu (cầu thủ, vị trí, giá).
begin;
insert into public.fco_custom_cards (player_id, label) values (5691, 'A Long · PXR')
  on conflict (player_id) do update set label = excluded.label;
insert into public.fco_player_tiers (player_id, tier) values (5691,'pxr')
  on conflict (player_id) do update set tier = excluded.tier;
insert into public.fco_trade_locks (label, first_id, last_id) values ('MYCARD-5691', 5691, 5691)
  on conflict (label) do update set first_id = excluded.first_id, last_id = excluded.last_id;
commit;
