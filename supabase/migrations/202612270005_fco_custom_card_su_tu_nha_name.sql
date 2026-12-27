-- Đổi tên thẻ riêng 5672 thành "sư tử nhà" (phiếu ghi nhầm "sử tử nhà") — 2026-12-27.
-- Thay cho 202612270004_fco_custom_card_su_tu_nha.sql: đã chạy 0004 hay chưa đều chỉ cần chạy file này. Chạy lại được.
-- Sau khi chạy: Quản trị → Đồng bộ dữ liệu (cầu thủ, vị trí, giá).
begin;
insert into public.fco_custom_cards (player_id, label) values (5672, 'sư tử nhà · PXR')
  on conflict (player_id) do update set label = excluded.label;
insert into public.fco_player_tiers (player_id, tier) values (5672,'pxr')
  on conflict (player_id) do update set tier = excluded.tier;
insert into public.fco_trade_locks (label, first_id, last_id) values ('MYCARD-5672', 5672, 5672)
  on conflict (label) do update set first_id = excluded.first_id, last_id = excluded.last_id;
commit;
