begin;

-- Quà Đua top Thăng cấp đỉnh cao (người dùng 2026-12-24: "Thêm bxh đua top sự kiện giống với sự kiện trước, quà top lấy lại Desktop/duatop.xlsx").
-- Chạy SAU 202612240027_fco_tcdc_race.sql, TRƯỚC giờ chốt Đợt 1 (23h 28/12/2026 giờ VN). Chạy lại được. Quà dùng chung cho cả 2 đợt.
-- · Mỗi hạng: Gói BLUE LOCK N+ / All + Gói MY Chỉ định N + Gói PXR Chỉ định N + BP, đúng bảng Excel, thẻ +1. "<N>B" = N tỷ BP.
-- · Gói mới tdt-* (src/packs.json, scripts/tcdc-race-packs.mts). Quà gửi vào "Quà từ Admin" lúc chốt (fco_tcdc_race_tick).
-- CẦN: đưa bản game có gói mới lên → Quản trị FC → Đồng bộ dữ liệu, rồi mới chạy file này.

do $$
declare missing text;
begin
  select string_agg(p, ', ') into missing from unnest(array['tdt-bl-138', 'tdt-my-c3', 'tdt-pxr-c3', 'tdt-bl-137', 'tdt-my-c4', 'tdt-pxr-c4', 'tdt-bl-136', 'tdt-my-c5', 'tdt-pxr-c5', 'tdt-bl-135', 'tdt-my-c6', 'tdt-pxr-c6', 'tdt-bl-134', 'tdt-my-c7', 'tdt-pxr-c7', 'tdt-bl-133', 'tdt-my-c8', 'tdt-pxr-c8', 'tdt-bl-132', 'tdt-my-c9', 'tdt-pxr-c9', 'tdt-bl-all', 'tdt-my-c10', 'tdt-pxr-c10', 'tdt-my-c11', 'tdt-pxr-c11', 'tdt-my-c12', 'tdt-pxr-c12']::text[]) p
    where not exists (select 1 from public.fco_cat_packs c where c.id = p);
  if missing is not null then raise exception 'Chưa có gói % trên máy chủ: đưa bản game mới lên → Quản trị FC → Đồng bộ dữ liệu, rồi chạy lại migration này.', missing; end if;
end $$;

insert into public.fco_tcdc_race_rewards (rank, rewards, note) values
  (1, '[{"pack":"tdt-bl-138","count":1},{"pack":"tdt-my-c3","count":1},{"pack":"tdt-pxr-c3","count":1},{"bp":500000000000}]', ''),   -- Gói BLUE LOCK 138+ + Gói MY Chỉ định 3 + Gói PXR Chỉ định 3 + 500 tỷ BP
  (2, '[{"pack":"tdt-bl-137","count":1},{"pack":"tdt-my-c4","count":1},{"pack":"tdt-pxr-c4","count":1},{"bp":450000000000}]', ''),   -- Gói BLUE LOCK 137+ + Gói MY Chỉ định 4 + Gói PXR Chỉ định 4 + 450 tỷ BP
  (3, '[{"pack":"tdt-bl-136","count":1},{"pack":"tdt-my-c5","count":1},{"pack":"tdt-pxr-c5","count":1},{"bp":400000000000}]', ''),   -- Gói BLUE LOCK 136+ + Gói MY Chỉ định 5 + Gói PXR Chỉ định 5 + 400 tỷ BP
  (4, '[{"pack":"tdt-bl-135","count":1},{"pack":"tdt-my-c6","count":1},{"pack":"tdt-pxr-c6","count":1},{"bp":350000000000}]', ''),   -- Gói BLUE LOCK 135+ + Gói MY Chỉ định 6 + Gói PXR Chỉ định 6 + 350 tỷ BP
  (5, '[{"pack":"tdt-bl-134","count":1},{"pack":"tdt-my-c7","count":1},{"pack":"tdt-pxr-c7","count":1},{"bp":300000000000}]', ''),   -- Gói BLUE LOCK 134+ + Gói MY Chỉ định 7 + Gói PXR Chỉ định 7 + 300 tỷ BP
  (6, '[{"pack":"tdt-bl-133","count":1},{"pack":"tdt-my-c8","count":1},{"pack":"tdt-pxr-c8","count":1},{"bp":250000000000}]', ''),   -- Gói BLUE LOCK 133+ + Gói MY Chỉ định 8 + Gói PXR Chỉ định 8 + 250 tỷ BP
  (7, '[{"pack":"tdt-bl-132","count":1},{"pack":"tdt-my-c9","count":1},{"pack":"tdt-pxr-c9","count":1},{"bp":200000000000}]', ''),   -- Gói BLUE LOCK 132+ + Gói MY Chỉ định 9 + Gói PXR Chỉ định 9 + 200 tỷ BP
  (8, '[{"pack":"tdt-bl-all","count":1},{"pack":"tdt-my-c10","count":1},{"pack":"tdt-pxr-c10","count":1},{"bp":150000000000}]', ''),   -- Gói BLUE LOCK All + Gói MY Chỉ định 10 + Gói PXR Chỉ định 10 + 150 tỷ BP
  (9, '[{"pack":"tdt-bl-all","count":1},{"pack":"tdt-my-c11","count":1},{"pack":"tdt-pxr-c11","count":1},{"bp":100000000000}]', ''),   -- Gói BLUE LOCK All + Gói MY Chỉ định 11 + Gói PXR Chỉ định 11 + 100 tỷ BP
  (10, '[{"pack":"tdt-bl-all","count":1},{"pack":"tdt-my-c12","count":1},{"pack":"tdt-pxr-c12","count":1},{"bp":50000000000}]', '')   -- Gói BLUE LOCK All + Gói MY Chỉ định 12 + Gói PXR Chỉ định 12 + 50 tỷ BP
on conflict (rank) do update set rewards = excluded.rewards, note = excluded.note;

commit;
