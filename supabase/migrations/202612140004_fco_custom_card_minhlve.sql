-- Thẻ riêng sự kiện "Tạo thẻ cầu thủ của bạn": 4850 MinhLve (mùa DB, GK, OVR 136, Việt Nam, CSA vàng GK Bắt bài Sút xa) — 2026-12-14.
-- Thẻ riêng đầu tiên của mùa DB; ảnh ghép bằng scripts/add-custom-cards.py (khung rồng của scripts/import-db.py); danh sách bên game: src/custom-cards.ts.
-- Chạy sau 202612100023_fco_custom_card_nani.sql (bảng fco_custom_cards). Thẻ riêng, khoá giao dịch, tier db. Chạy lại được.
-- Sau khi chạy: Quản trị FC → Đồng bộ dữ liệu (cầu thủ, giá).
begin;
insert into public.fco_custom_cards (player_id, label) values (4850, 'MinhLve · DB GK')
  on conflict (player_id) do update set label = excluded.label;
insert into public.fco_player_tiers (player_id, tier) values (4850,'db')
  on conflict (player_id) do update set tier = excluded.tier;
insert into public.fco_trade_locks (label, first_id, last_id) values ('MYCARD-4850', 4850, 4850)
  on conflict (label) do update set first_id = excluded.first_id, last_id = excluded.last_id;
commit;
