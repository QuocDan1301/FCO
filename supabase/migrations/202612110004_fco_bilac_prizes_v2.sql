begin;

-- Bộ quà Bi Lắc mới (người dùng 2026-12-11: "Thay đổi quà bằng danh sách quà trong này" — file danh-sach-qua.md):
-- · 11 hàng bóng: thay quà, GIỮ NGUYÊN tỉ lệ (weights) từng hàng — số quà mỗi hàng không đổi, quà trái → phải vẫn từ ngon → thường.
-- · 23 mốc điểm (1 … 1.250): thay lựa chọn quà, giữ số điểm / nhận 1 lần / vòng 1.250.
-- · Shop quà tích lũy đặc biệt (202612110003_fco_bilac_shop.sql): 11 ô, mở khoá = số vòng × 1.250 điểm (vòng 5 → 6.250 … vòng 35 → 43.750).
-- · Gói mới bl-n-* (hàng), blm-n-* (mốc), blm-s-* (shop), phieu-thue-35 (src/packs.json, scripts/bilac-v2-packs.mts); "Gói ICON The Moment" = eternal.
-- · BỎ (game chưa có vật phẩm này): "TC ×10.000" ở mốc 1.250 và "Gói HLV khéo léo (+5~+10)" ở mốc 70.
-- · Điểm, số lần đã nhận mốc của người chơi giữ nguyên. Chạy lại được.
-- CẦN: đưa bản game có gói mới lên → Quản trị FC → Đồng bộ dữ liệu, rồi mới chạy file này.

do $$
declare missing text;
begin
  select string_agg(p, ', ') into missing from unnest(array['bl-n-card2-1', 'bl-n-card2-2', 'bl-n-card2-3', 'bl-n-card2-4', 'bl-n-card3-1', 'bl-n-card3-2', 'bl-n-card3-3', 'bl-n-card3-4', 'bl-n-club2-1', 'bl-n-club2-2', 'bl-n-club2-3', 'bl-n-club2-4', 'bl-n-club2-5', 'bl-n-club2-6', 'bl-n-club3-1', 'bl-n-club3-2', 'bl-n-club3-3', 'bl-n-club3-4', 'bl-n-fc2-1', 'bl-n-mixed-1', 'bl-n-mixed-2', 'bl-n-mixed-3', 'blm-n-1-1', 'blm-n-10-1', 'blm-n-100-1', 'blm-n-100-2', 'blm-n-100-3', 'blm-n-1050-1', 'blm-n-1050-2', 'blm-n-1050-3', 'blm-n-1150-1', 'blm-n-1150-2', 'blm-n-1150-3', 'blm-n-125-1', 'blm-n-125-2', 'blm-n-125-3', 'blm-n-1250-1', 'blm-n-1250-2', 'blm-n-1250-3', 'blm-n-1250-4', 'blm-n-150-1', 'blm-n-150-2', 'blm-n-150-3', 'blm-n-200-1', 'blm-n-200-2', 'blm-n-200-3', 'blm-n-25-1', 'blm-n-250-1', 'blm-n-250-2', 'blm-n-250-3', 'blm-n-300-1', 'blm-n-300-2', 'blm-n-300-3', 'blm-n-35-1', 'blm-n-350-1', 'blm-n-350-2', 'blm-n-350-3', 'blm-n-400-1', 'blm-n-400-2', 'blm-n-400-3', 'blm-n-50-1', 'blm-n-500-1', 'blm-n-500-2', 'blm-n-500-3', 'blm-n-600-1', 'blm-n-600-2', 'blm-n-600-3', 'blm-n-70-1', 'blm-n-70-2', 'blm-n-70-3', 'blm-n-700-1', 'blm-n-700-2', 'blm-n-700-3', 'blm-n-800-1', 'blm-n-800-2', 'blm-n-800-3', 'blm-n-900-1', 'blm-n-900-2', 'blm-n-900-3', 'blm-n-950-1', 'blm-n-950-2', 'blm-n-950-3', 'blm-s-1', 'blm-s-10', 'blm-s-11', 'blm-s-2', 'blm-s-3', 'blm-s-4', 'blm-s-5', 'blm-s-6', 'blm-s-7', 'blm-s-8', 'blm-s-9', 'eternal', 'phieu-thue-30', 'phieu-thue-35', 'phieu-thue-40']::text[]) p
    where not exists (select 1 from public.fco_cat_packs c where c.id = p);
  if missing is not null then raise exception 'Chưa có gói % trên máy chủ: đưa bản game mới lên → Quản trị FC → Đồng bộ dữ liệu, rồi chạy lại migration này.', missing; end if;
end $$;

-- Hàng bóng: số quà phải bằng số phần tử weights cũ.
update public.fco_bilac_rows set rewards = '[{"jackpot":"special"}]' where id = 'special3';
update public.fco_bilac_rows set rewards = '[{"fc":3000},{"fc":2000},{"fc":1500},{"fc":1000}]' where id = 'fc3';
update public.fco_bilac_rows set rewards = '[{"pack":"bl-n-club3-1","count":1},{"pack":"bl-n-club3-2","count":1},{"pack":"bl-n-club3-3","count":1},{"pack":"bl-n-club3-4","count":1}]' where id = 'club3';
update public.fco_bilac_rows set rewards = '[{"bp":450000000},{"bp":400000000},{"bp":350000000},{"bp":300000000}]' where id = 'bp3';
update public.fco_bilac_rows set rewards = '[{"pack":"bl-n-card3-1","count":1},{"pack":"bl-n-card3-2","count":1},{"pack":"bl-n-card3-3","count":1},{"pack":"bl-n-card3-4","count":1}]' where id = 'card3';
update public.fco_bilac_rows set rewards = '[{"jackpot":"mini"}]' where id = 'special2';
update public.fco_bilac_rows set rewards = '[{"fc":1800},{"fc":400},{"bp":250000000},{"fc":200},{"bp":180000000},{"pack":"bl-n-fc2-1","count":1}]' where id = 'fc2';
update public.fco_bilac_rows set rewards = '[{"pack":"bl-n-club2-1","count":1},{"pack":"bl-n-club2-2","count":1},{"pack":"bl-n-club2-3","count":1},{"pack":"bl-n-club2-4","count":1},{"pack":"bl-n-club2-5","count":1},{"pack":"bl-n-club2-6","count":1}]' where id = 'club2';
update public.fco_bilac_rows set rewards = '[{"bp":380000000},{"bp":150000000},{"bp":90000000},{"bp":70000000},{"bp":60000000},{"bp":50000000}]' where id = 'bp2';
update public.fco_bilac_rows set rewards = '[{"pack":"bl-n-card2-1","count":1},{"pack":"bl-n-card2-2","count":1},{"bp":45000000},{"pack":"bl-n-card2-3","count":1},{"bp":40000000},{"pack":"bl-n-card2-4","count":1}]' where id = 'card2';
update public.fco_bilac_rows set rewards = '[{"pack":"eternal","count":1},{"bp":55000000},{"pack":"bl-n-mixed-1","count":1},{"bp":35000000},{"pack":"bl-n-mixed-2","count":1},{"bp":30000000},{"pack":"bl-n-mixed-3","count":1},{"bp":25000000}]' where id = 'mixed';
do $$
begin
  if exists (select 1 from public.fco_bilac_rows where jsonb_array_length(rewards) <> coalesce(array_length(weights, 1), 0)) then
    raise exception 'Số quà một hàng Bi Lắc khác số tỉ lệ (weights)'; end if;
end $$;

-- Mốc điểm (idx theo thứ tự điểm).
update public.fco_bilac_milestones set options = '[[{"pack":"blm-n-1-1","count":1},{"pack":"phieu-thue-30","count":1}]]', rewards = '[{"pack":"blm-n-1-1","count":1},{"pack":"phieu-thue-30","count":1}]' where idx = 0 and points = 1;
update public.fco_bilac_milestones set options = '[[{"pack":"blm-n-10-1","count":1},{"bp":800000}]]', rewards = '[{"pack":"blm-n-10-1","count":1},{"bp":800000}]' where idx = 1 and points = 10;
update public.fco_bilac_milestones set options = '[[{"pack":"blm-n-25-1","count":1},{"bp":10000000}]]', rewards = '[{"pack":"blm-n-25-1","count":1},{"bp":10000000}]' where idx = 2 and points = 25;
update public.fco_bilac_milestones set options = '[[{"pack":"blm-n-35-1","count":1},{"bp":15000000}]]', rewards = '[{"pack":"blm-n-35-1","count":1},{"bp":15000000}]' where idx = 3 and points = 35;
update public.fco_bilac_milestones set options = '[[{"pack":"blm-n-50-1","count":1},{"bp":20000000}]]', rewards = '[{"pack":"blm-n-50-1","count":1},{"bp":20000000}]' where idx = 4 and points = 50;
update public.fco_bilac_milestones set options = '[[{"pack":"blm-n-70-1","count":1},{"bp":30000000}],[{"pack":"blm-n-70-2","count":1},{"bp":30000000}],[{"pack":"blm-n-70-3","count":1},{"bp":30000000}]]', rewards = '[{"pack":"blm-n-70-1","count":1},{"bp":30000000}]' where idx = 5 and points = 70;
update public.fco_bilac_milestones set options = '[[{"pack":"blm-n-100-1","count":1},{"bp":40000000}],[{"pack":"blm-n-100-2","count":1},{"bp":40000000}],[{"pack":"blm-n-100-3","count":1},{"bp":40000000}]]', rewards = '[{"pack":"blm-n-100-1","count":1},{"bp":40000000}]' where idx = 6 and points = 100;
update public.fco_bilac_milestones set options = '[[{"pack":"blm-n-125-1","count":1},{"bp":50000000}],[{"pack":"blm-n-125-2","count":1},{"bp":50000000}],[{"pack":"blm-n-125-3","count":1},{"bp":50000000}]]', rewards = '[{"pack":"blm-n-125-1","count":1},{"bp":50000000}]' where idx = 7 and points = 125;
update public.fco_bilac_milestones set options = '[[{"pack":"blm-n-150-1","count":1},{"bp":60000000}],[{"pack":"blm-n-150-2","count":1},{"bp":60000000}],[{"pack":"blm-n-150-3","count":1},{"bp":60000000}]]', rewards = '[{"pack":"blm-n-150-1","count":1},{"bp":60000000}]' where idx = 8 and points = 150;
update public.fco_bilac_milestones set options = '[[{"pack":"blm-n-200-1","count":1},{"bp":70000000}],[{"pack":"blm-n-200-2","count":1},{"bp":70000000}],[{"pack":"blm-n-200-3","count":1},{"bp":70000000}]]', rewards = '[{"pack":"blm-n-200-1","count":1},{"bp":70000000}]' where idx = 9 and points = 200;
update public.fco_bilac_milestones set options = '[[{"pack":"blm-n-250-1","count":1},{"bp":80000000}],[{"pack":"blm-n-250-2","count":1},{"bp":80000000}],[{"pack":"blm-n-250-3","count":1},{"bp":80000000}]]', rewards = '[{"pack":"blm-n-250-1","count":1},{"bp":80000000}]' where idx = 10 and points = 250;
update public.fco_bilac_milestones set options = '[[{"pack":"blm-n-300-1","count":1},{"bp":90000000}],[{"pack":"blm-n-300-2","count":1},{"bp":90000000}],[{"pack":"blm-n-300-3","count":1},{"bp":90000000}]]', rewards = '[{"pack":"blm-n-300-1","count":1},{"bp":90000000}]' where idx = 11 and points = 300;
update public.fco_bilac_milestones set options = '[[{"pack":"blm-n-350-1","count":1},{"bp":100000000}],[{"pack":"blm-n-350-2","count":1},{"bp":100000000}],[{"pack":"blm-n-350-3","count":1},{"bp":100000000}]]', rewards = '[{"pack":"blm-n-350-1","count":1},{"bp":100000000}]' where idx = 12 and points = 350;
update public.fco_bilac_milestones set options = '[[{"pack":"blm-n-400-1","count":1},{"bp":110000000}],[{"pack":"blm-n-400-2","count":1},{"bp":110000000}],[{"pack":"blm-n-400-3","count":1},{"bp":110000000}]]', rewards = '[{"pack":"blm-n-400-1","count":1},{"bp":110000000}]' where idx = 13 and points = 400;
update public.fco_bilac_milestones set options = '[[{"pack":"blm-n-500-1","count":1},{"bp":120000000}],[{"pack":"blm-n-500-2","count":1},{"bp":120000000}],[{"pack":"blm-n-500-3","count":1},{"bp":120000000}]]', rewards = '[{"pack":"blm-n-500-1","count":1},{"bp":120000000}]' where idx = 14 and points = 500;
update public.fco_bilac_milestones set options = '[[{"pack":"blm-n-600-1","count":1},{"bp":130000000}],[{"pack":"blm-n-600-2","count":1},{"bp":130000000}],[{"pack":"blm-n-600-3","count":1},{"bp":130000000}]]', rewards = '[{"pack":"blm-n-600-1","count":1},{"bp":130000000}]' where idx = 15 and points = 600;
update public.fco_bilac_milestones set options = '[[{"pack":"blm-n-700-1","count":1},{"bp":140000000}],[{"pack":"blm-n-700-2","count":1},{"bp":140000000}],[{"pack":"blm-n-700-3","count":1},{"bp":140000000}]]', rewards = '[{"pack":"blm-n-700-1","count":1},{"bp":140000000}]' where idx = 16 and points = 700;
update public.fco_bilac_milestones set options = '[[{"pack":"blm-n-800-1","count":1},{"bp":150000000}],[{"pack":"blm-n-800-2","count":1},{"bp":150000000}],[{"pack":"blm-n-800-3","count":1},{"bp":150000000}]]', rewards = '[{"pack":"blm-n-800-1","count":1},{"bp":150000000}]' where idx = 17 and points = 800;
update public.fco_bilac_milestones set options = '[[{"pack":"blm-n-900-1","count":1},{"bp":160000000}],[{"pack":"blm-n-900-2","count":1},{"bp":160000000}],[{"pack":"blm-n-900-3","count":1},{"bp":160000000}]]', rewards = '[{"pack":"blm-n-900-1","count":1},{"bp":160000000}]' where idx = 18 and points = 900;
update public.fco_bilac_milestones set options = '[[{"pack":"blm-n-950-1","count":1},{"bp":170000000}],[{"pack":"blm-n-950-2","count":1},{"bp":170000000}],[{"pack":"blm-n-950-3","count":1},{"bp":170000000}]]', rewards = '[{"pack":"blm-n-950-1","count":1},{"bp":170000000}]' where idx = 19 and points = 950;
update public.fco_bilac_milestones set options = '[[{"pack":"blm-n-1050-1","count":1},{"bp":180000000}],[{"pack":"blm-n-1050-2","count":1},{"bp":180000000}],[{"pack":"blm-n-1050-3","count":1},{"bp":180000000}]]', rewards = '[{"pack":"blm-n-1050-1","count":1},{"bp":180000000}]' where idx = 20 and points = 1050;
update public.fco_bilac_milestones set options = '[[{"pack":"blm-n-1150-1","count":1},{"bp":190000000}],[{"pack":"blm-n-1150-2","count":1},{"bp":190000000}],[{"pack":"blm-n-1150-3","count":1},{"bp":190000000}]]', rewards = '[{"pack":"blm-n-1150-1","count":1},{"bp":190000000}]' where idx = 21 and points = 1150;
update public.fco_bilac_milestones set options = '[[{"pack":"blm-n-1250-1","count":1},{"pack":"phieu-thue-30","count":1},{"bp":200000000}],[{"pack":"blm-n-1250-2","count":1},{"pack":"phieu-thue-30","count":1},{"bp":200000000}],[{"pack":"blm-n-1250-3","count":1},{"pack":"phieu-thue-30","count":1},{"bp":200000000}],[{"pack":"blm-n-1250-4","count":1},{"pack":"phieu-thue-30","count":1},{"bp":200000000}]]', rewards = '[{"pack":"blm-n-1250-1","count":1},{"pack":"phieu-thue-30","count":1},{"bp":200000000}]' where idx = 22 and points = 1250;
do $$
begin
  if (select count(*) from public.fco_bilac_milestones where options->0->0->>'pack' like 'blm-n-%') <> 23 then
    raise exception 'Mốc điểm Bi Lắc không khớp (idx / điểm khác bộ cũ)'; end if;
end $$;

-- Shop quà tích lũy đặc biệt.
insert into public.fco_bilac_shop(id, unlock_points, rewards) values
  (1, 6250, '[{"pack":"blm-s-1","count":1},{"pack":"phieu-thue-35","count":1},{"bp":230000000}]'),
  (2, 8750, '[{"pack":"blm-s-2","count":1},{"pack":"phieu-thue-35","count":1},{"bp":250000000}]'),
  (3, 12500, '[{"pack":"blm-s-3","count":1},{"pack":"phieu-thue-40","count":1},{"bp":280000000}]'),
  (4, 12500, '[{"pack":"blm-s-4","count":1},{"pack":"phieu-thue-40","count":1},{"bp":280000000}]'),
  (5, 18750, '[{"pack":"blm-s-5","count":1},{"pack":"phieu-thue-40","count":1},{"bp":300000000}]'),
  (6, 25000, '[{"pack":"blm-s-6","count":1},{"pack":"phieu-thue-40","count":1},{"bp":330000000}]'),
  (7, 31250, '[{"pack":"blm-s-7","count":1},{"pack":"phieu-thue-40","count":1},{"bp":350000000}]'),
  (8, 37500, '[{"pack":"blm-s-8","count":1},{"pack":"phieu-thue-40","count":1},{"bp":380000000}]'),
  (9, 37500, '[{"pack":"blm-s-9","count":1},{"pack":"phieu-thue-40","count":1},{"bp":380000000}]'),
  (10, 43750, '[{"pack":"blm-s-10","count":1},{"pack":"phieu-thue-40","count":1},{"bp":400000000}]'),
  (11, 43750, '[{"pack":"blm-s-11","count":1},{"pack":"phieu-thue-40","count":1},{"bp":400000000}]')
on conflict (id) do update set unlock_points = excluded.unlock_points, rewards = excluded.rewards;
delete from public.fco_bilac_shop where id > 11;

commit;
