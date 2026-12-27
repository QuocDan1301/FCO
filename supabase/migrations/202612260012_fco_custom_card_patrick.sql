-- Thẻ riêng sự kiện "Tạo thẻ cầu thủ của bạn": 5659 Patrick (mùa PXR, GK, OVR 136, Tây Ban Nha, CSA vàng GK Bắt bài Sút xa) — 2026-12-26.
-- Ảnh ghép bằng scripts/add-custom-cards.py; danh sách bên game: src/custom-cards.ts.
-- Chạy sau 202612100023_fco_custom_card_nani.sql (bảng fco_custom_cards) và 202612150004_fco_season_pxr.sql (mùa pxr). Thẻ riêng, khoá giao dịch. Chạy lại được.
-- Sau khi chạy: Quản trị → Đồng bộ dữ liệu (cầu thủ, vị trí, giá).
begin;
insert into public.fco_custom_cards (player_id, label) values (5659, 'Patrick · PXR')
  on conflict (player_id) do update set label = excluded.label;
insert into public.fco_player_tiers (player_id, tier) values (5659,'pxr')
  on conflict (player_id) do update set tier = excluded.tier;
insert into public.fco_trade_locks (label, first_id, last_id) values ('MYCARD-5659', 5659, 5659)
  on conflict (label) do update set first_id = excluded.first_id, last_id = excluded.last_id;
commit;
