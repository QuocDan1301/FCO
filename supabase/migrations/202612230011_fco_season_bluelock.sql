begin;

-- Mùa BLUE LOCK (mùa độc quyền TFC VIP, người dùng 2026-12-23: ảnh gói + danh sách 102 cầu thủ, "chỉ tối đa mức +1 là 139"):
-- 102 thẻ id 5553–5654 (scripts/data/bluelock.csv, scripts/import-bluelock-cards.py; thẻ dựng từ khung thẻ 3D Break Limit + chân dung cầu thủ).
-- 1) BXH Đập thẻ cần mùa của từng thẻ trên máy chủ (fco_player_tiers).
-- 2) Hệ thống KHÔNG BÁN thẻ BLUE LOCK ở bất kỳ cấp nào, như MY / DB / PXR (fco_mkt_no_system); người chơi vẫn treo bán / đặt mua với nhau
--    và bán cho hệ thống như mọi thẻ. Thêm cầu thủ BLUE LOCK mới thì nâng last_id bằng migration MỚI.
-- 3) SỐ THỨ TỰ SỞ HỮU #n như EL / MY / PXR (fco_serial_players): fco_inv_new_card cấp số cho thẻ mới mở; mùa mới nên không có thẻ cũ cần đánh số bù.
-- 4) Ô CSA vàng tự chọn +5 / +7 như MY / DB (cùng ô +11, +14 chung mọi thẻ): vá fco_gold_card (bản 202612220008_fco_gold_14.sql) thêm mùa 'BL'
--    vào danh sách mùa của ô "7" và ô "5". Ô +10 vẫn chỉ PXR. Mùa thẻ lấy từ fco_cat_players.season ('BL', có sau khi Đồng bộ dữ liệu).
-- Sau khi chạy: Quản trị FC → Đồng bộ dữ liệu (cầu thủ, giá, nhóm giá, gói BL (ALL)).
-- Chạy sau 202612220008_fco_gold_14.sql. Chạy lại được.

insert into public.fco_player_tiers (player_id, tier) values
  (5553,'bluelock'), (5554,'bluelock'), (5555,'bluelock'), (5556,'bluelock'), (5557,'bluelock'), (5558,'bluelock'), (5559,'bluelock'), (5560,'bluelock'), (5561,'bluelock'), (5562,'bluelock'),
  (5563,'bluelock'), (5564,'bluelock'), (5565,'bluelock'), (5566,'bluelock'), (5567,'bluelock'), (5568,'bluelock'), (5569,'bluelock'), (5570,'bluelock'), (5571,'bluelock'), (5572,'bluelock'),
  (5573,'bluelock'), (5574,'bluelock'), (5575,'bluelock'), (5576,'bluelock'), (5577,'bluelock'), (5578,'bluelock'), (5579,'bluelock'), (5580,'bluelock'), (5581,'bluelock'), (5582,'bluelock'),
  (5583,'bluelock'), (5584,'bluelock'), (5585,'bluelock'), (5586,'bluelock'), (5587,'bluelock'), (5588,'bluelock'), (5589,'bluelock'), (5590,'bluelock'), (5591,'bluelock'), (5592,'bluelock'),
  (5593,'bluelock'), (5594,'bluelock'), (5595,'bluelock'), (5596,'bluelock'), (5597,'bluelock'), (5598,'bluelock'), (5599,'bluelock'), (5600,'bluelock'), (5601,'bluelock'), (5602,'bluelock'),
  (5603,'bluelock'), (5604,'bluelock'), (5605,'bluelock'), (5606,'bluelock'), (5607,'bluelock'), (5608,'bluelock'), (5609,'bluelock'), (5610,'bluelock'), (5611,'bluelock'), (5612,'bluelock'),
  (5613,'bluelock'), (5614,'bluelock'), (5615,'bluelock'), (5616,'bluelock'), (5617,'bluelock'), (5618,'bluelock'), (5619,'bluelock'), (5620,'bluelock'), (5621,'bluelock'), (5622,'bluelock'),
  (5623,'bluelock'), (5624,'bluelock'), (5625,'bluelock'), (5626,'bluelock'), (5627,'bluelock'), (5628,'bluelock'), (5629,'bluelock'), (5630,'bluelock'), (5631,'bluelock'), (5632,'bluelock'),
  (5633,'bluelock'), (5634,'bluelock'), (5635,'bluelock'), (5636,'bluelock'), (5637,'bluelock'), (5638,'bluelock'), (5639,'bluelock'), (5640,'bluelock'), (5641,'bluelock'), (5642,'bluelock'),
  (5643,'bluelock'), (5644,'bluelock'), (5645,'bluelock'), (5646,'bluelock'), (5647,'bluelock'), (5648,'bluelock'), (5649,'bluelock'), (5650,'bluelock'), (5651,'bluelock'), (5652,'bluelock'),
  (5653,'bluelock'), (5654,'bluelock')
on conflict (player_id) do update set tier = excluded.tier;

insert into public.fco_mkt_no_system (label, first_id, last_id) values ('BL', 5553, 5654)
  on conflict (label) do update set first_id = excluded.first_id, last_id = excluded.last_id;

insert into public.fco_serial_players (player_id) select g from generate_series(5553, 5654) g on conflict do nothing;

do $$
declare def text; s7 constant text := '''MY'', ''DB'', ''26TY'', ''PXR'')'; s5 constant text := '(''EL'', ''MY'', ''DB'', ''PXR'')';
begin
  def := pg_get_functiondef('public.fco_gold_card(jsonb)'::regprocedure);
  if position('''BL''' in def) = 0 then
    if position(s7 in def) = 0 or position(s5 in def) = 0 then raise exception 'fco_gold_card: không tìm thấy danh sách mùa của ô +7 / +5 để vá'; end if;
    def := replace(def, s7, '''MY'', ''DB'', ''26TY'', ''PXR'', ''BL'')');
    def := replace(def, s5, '(''EL'', ''MY'', ''DB'', ''PXR'', ''BL'')');
    execute def;
  end if;
end;
$$;

commit;
