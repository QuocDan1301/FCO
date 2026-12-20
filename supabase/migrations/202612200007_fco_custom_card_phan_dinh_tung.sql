-- Thẻ riêng sự kiện "Tạo thẻ cầu thủ của bạn": 4917 Phan Đình Tùng (mùa MY, LW, OVR 136, Việt Nam, CSA vàng Bậc thầy chạy chỗ) — 2026-12-20.
-- Ảnh ghép bằng scripts/add-custom-cards.py; danh sách bên game: src/custom-cards.ts.
-- Chạy sau 202612100023_fco_custom_card_nani.sql (bảng fco_custom_cards). Thẻ riêng, khoá giao dịch, tier my. Chạy lại được.
-- Sau khi chạy: Quản trị FC → Đồng bộ dữ liệu (cầu thủ, giá).
begin;
insert into public.fco_custom_cards (player_id, label) values (4917, 'Phan Đình Tùng · MY')
  on conflict (player_id) do update set label = excluded.label;
insert into public.fco_player_tiers (player_id, tier) values (4917,'my')
  on conflict (player_id) do update set tier = excluded.tier;
insert into public.fco_trade_locks (label, first_id, last_id) values ('MYCARD-4917', 4917, 4917)
  on conflict (label) do update set first_id = excluded.first_id, last_id = excluded.last_id;
commit;
