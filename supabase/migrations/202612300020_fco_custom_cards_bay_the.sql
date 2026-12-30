-- Thẻ riêng sự kiện "Tạo thẻ cầu thủ của bạn": 7 thẻ mới — 2026-12-30.
--   5694 Chipp Yeuu (mùa MY, LW, OVR 136, Việt Nam, CSA vàng Bậc thầy chạy chỗ)
--   5695 Lê Minh Quang (mùa MY, ST, OVR 132, Việt Nam, CSA vàng Sát thủ băng cắt)
--   5696 Cristiano Đức (mùa PXR, ST, OVR 136, Việt Nam, CSA vàng Bậc thầy chạy chỗ)
--   5697 P. Evra (mùa PXR, LB, OVR 130, Senegal, CSA vàng Chuyên gia đeo bám)
--   5698 Phan Nam (mùa PXR, CDM, OVR 125, Việt Nam, CSA vàng Nhạc trưởng)
--   5699 A kiên (mùa PXR, ST, OVR 136, Việt Nam, CSA vàng Bậc thầy chạy chỗ)
--   5700 Saitakien (mùa PXR, LW, OVR 136, Việt Nam, CSA vàng Bậc thầy chạy chỗ)
-- Ảnh ghép bằng scripts/add-custom-cards.py; danh sách bên game: src/custom-cards.ts.
-- Chạy sau 202612100023_fco_custom_card_nani.sql (bảng fco_custom_cards). Thẻ riêng, khoá giao dịch. Chạy lại được.
-- Sau khi chạy: Quản trị → Đồng bộ dữ liệu (cầu thủ, vị trí, giá).
begin;
insert into public.fco_custom_cards (player_id, label) values (5694, 'Chipp Yeuu · MY'),
  (5695, 'Lê Minh Quang · MY'),
  (5696, 'Cristiano Đức · PXR'),
  (5697, 'P. Evra · PXR'),
  (5698, 'Phan Nam · PXR'),
  (5699, 'A kiên · PXR'),
  (5700, 'Saitakien · PXR')
  on conflict (player_id) do update set label = excluded.label;
insert into public.fco_player_tiers (player_id, tier) values (5694,'my'),
  (5695,'my'),
  (5696,'pxr'),
  (5697,'pxr'),
  (5698,'pxr'),
  (5699,'pxr'),
  (5700,'pxr')
  on conflict (player_id) do update set tier = excluded.tier;
insert into public.fco_trade_locks (label, first_id, last_id) values ('MYCARD-5694', 5694, 5694),
  ('MYCARD-5695', 5695, 5695),
  ('MYCARD-5696', 5696, 5696),
  ('MYCARD-5697', 5697, 5697),
  ('MYCARD-5698', 5698, 5698),
  ('MYCARD-5699', 5699, 5699),
  ('MYCARD-5700', 5700, 5700)
  on conflict (label) do update set first_id = excluded.first_id, last_id = excluded.last_id;
commit;
