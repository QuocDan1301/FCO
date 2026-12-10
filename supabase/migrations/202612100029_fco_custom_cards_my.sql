-- Thẻ riêng sự kiện "Tạo thẻ cầu thủ của bạn" thứ hai (người dùng 2026-12-10: "Tạo 1 thẻ đặc biệt mùa MY với miniface này, quốc gia việt nam,
-- ovr 136, vị trí cf, csa vàng sút 1 chạm", tên "Bao Bao"): 4837 Bao Bao — mùa MY, CF, OVR 136 ở +1, Việt Nam, CSA vàng Dứt điểm 1 chạm (mã 66).
-- Thẻ thứ ba cùng ngày ("… vị trí st …", ảnh 2 người — người dùng chọn giữ cả hai, tên "Dieu Duong"): 4838 Dieu Duong — MY, ST, OVR 136, Việt Nam, CSA vàng mã 66.
-- Luật như thẻ Nani (202612100023_fco_custom_card_nani.sql): không giao dịch, không ra gói, không lên BXH / LIVE, BP = 0, vẫn đá GLXH.
-- Không đánh số thứ tự sở hữu (#n) như thẻ MY thường: không thêm vào fco_serial_players.
-- Chạy SAU 202612100023_fco_custom_card_nani.sql (cần bảng fco_custom_cards). Sau khi chạy + đưa bản game mới lên: Quản trị FC → Đồng bộ dữ liệu,
-- rồi mới Tặng thẻ (Quản trị → Tạo thẻ riêng). Chạy lại được.
begin;

insert into public.fco_custom_cards (player_id, label) values (4837, 'Bao Bao · MY'), (4838, 'Dieu Duong · MY')
  on conflict (player_id) do update set label = excluded.label;

insert into public.fco_player_tiers (player_id, tier) values (4837,'my'), (4838,'my')
  on conflict (player_id) do update set tier = excluded.tier;

insert into public.fco_trade_locks (label, first_id, last_id) values ('MYCARD-4837', 4837, 4837), ('MYCARD-4838', 4838, 4838)
  on conflict (label) do update set first_id = excluded.first_id, last_id = excluded.last_id;

commit;