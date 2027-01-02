-- Thẻ riêng sự kiện "Tạo thẻ cầu thủ của bạn": 4 thẻ mới — 2027-01-02.
--   5793 G. Piqué (mùa NARUTO, CB, OVR 130, Tây Ban Nha, CSA vàng Chủ Động Cản Phá)
--   5794 Ronaldo (mùa PXR, ST, OVR 136, Brazil, CSA vàng Bậc thầy chạy chỗ)
--   5795 Santiago Bernabéu (mùa MY, CAM, OVR 136, Tây Ban Nha, CSA vàng Dứt điểm 1 chạm)
--   5796 Thy Bae (mùa PXR, CM, OVR 132, Việt Nam, CSA vàng Dứt điểm 1 chạm)
-- Ảnh ghép bằng scripts/add-custom-cards.py; danh sách bên game: src/custom-cards.ts.
-- Chạy sau 202612100023_fco_custom_card_nani.sql (bảng fco_custom_cards). Thẻ riêng, khoá giao dịch. Chạy lại được.
-- Sau khi chạy: Quản trị → Đồng bộ dữ liệu (cầu thủ, vị trí, giá).
begin;
insert into public.fco_custom_cards (player_id, label) values (5793, 'G. Piqué · NARUTO'),
  (5794, 'Ronaldo · PXR'),
  (5795, 'Santiago Bernabéu · MY'),
  (5796, 'Thy Bae · PXR')
  on conflict (player_id) do update set label = excluded.label;
insert into public.fco_player_tiers (player_id, tier) values (5793,'naruto'),
  (5794,'pxr'),
  (5795,'my'),
  (5796,'pxr')
  on conflict (player_id) do update set tier = excluded.tier;
insert into public.fco_trade_locks (label, first_id, last_id) values ('MYCARD-5793', 5793, 5793),
  ('MYCARD-5794', 5794, 5794),
  ('MYCARD-5795', 5795, 5795),
  ('MYCARD-5796', 5796, 5796)
  on conflict (label) do update set first_id = excluded.first_id, last_id = excluded.last_id;
commit;
