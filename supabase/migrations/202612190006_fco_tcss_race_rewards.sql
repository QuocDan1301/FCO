begin;

-- Quà Đua top Tuyển chọn siêu sao (người dùng 2026-12-19: "bxhtcss.xlsx. Thêm bxh đua top giống sự kiện bi lắc cho sự kiện tcss").
-- Chạy SAU 202612190005_fco_tcss_race.sql, TRƯỚC giờ chốt Đợt 1 (23h 20/12/2026 giờ VN). Chạy lại được. Quà dùng chung cho cả 2 đợt.
-- · Mỗi hạng: Gói PXR / MY (+8) / DB (+8) Chỉ định N + BP, đúng bảng Excel. "<N>B" = N tỷ BP.
-- · Gói mới tct-* (src/packs.json, scripts/tcss-race-packs.mts). Quà gửi vào "Quà từ Admin" lúc chốt (fco_tcss_race_tick).
-- CẦN: đưa bản game có gói mới lên → Quản trị FC → Đồng bộ dữ liệu, rồi mới chạy file này.

do $$
declare missing text;
begin
  select string_agg(p, ', ') into missing from unnest(array['tct-pxr-c1', 'tct-my-c1-8', 'tct-db-c1-8', 'tct-pxr-c2', 'tct-my-c2-8', 'tct-db-c2-8', 'tct-pxr-c3', 'tct-my-c3-8', 'tct-db-c3-8', 'tct-pxr-c4', 'tct-my-c4-8', 'tct-db-c4-8', 'tct-pxr-c5', 'tct-my-c5-8', 'tct-db-c5-8', 'tct-pxr-c6', 'tct-my-c6-8', 'tct-db-c6-8', 'tct-pxr-c7', 'tct-my-c7-8', 'tct-db-c7-8', 'tct-pxr-c8', 'tct-my-c8-8', 'tct-db-c8-8', 'tct-pxr-c9', 'tct-my-c9-8', 'tct-db-c9-8', 'tct-pxr-c10', 'tct-my-c10-8', 'tct-db-c10-8']::text[]) p
    where not exists (select 1 from public.fco_cat_packs c where c.id = p);
  if missing is not null then raise exception 'Chưa có gói % trên máy chủ: đưa bản game mới lên → Quản trị FC → Đồng bộ dữ liệu, rồi chạy lại migration này.', missing; end if;
end $$;

insert into public.fco_tcss_race_rewards (rank, rewards, note) values
  (1, '[{"pack":"tct-pxr-c1","count":1},{"pack":"tct-my-c1-8","count":1},{"pack":"tct-db-c1-8","count":1},{"bp":50000000000000}]', ''),   -- Gói PXR Chỉ định 1 + Gói MY Chỉ định 1 (+8) + Gói DB Chỉ định 1 (+8) + 50.000 tỷ BP
  (2, '[{"pack":"tct-pxr-c2","count":1},{"pack":"tct-my-c2-8","count":1},{"pack":"tct-db-c2-8","count":1},{"bp":45000000000000}]', ''),   -- Gói PXR Chỉ định 2 + Gói MY Chỉ định 2 (+8) + Gói DB Chỉ định 2 (+8) + 45.000 tỷ BP
  (3, '[{"pack":"tct-pxr-c3","count":1},{"pack":"tct-my-c3-8","count":1},{"pack":"tct-db-c3-8","count":1},{"bp":40000000000000}]', ''),   -- Gói PXR Chỉ định 3 + Gói MY Chỉ định 3 (+8) + Gói DB Chỉ định 3 (+8) + 40.000 tỷ BP
  (4, '[{"pack":"tct-pxr-c4","count":1},{"pack":"tct-my-c4-8","count":1},{"pack":"tct-db-c4-8","count":1},{"bp":35000000000000}]', ''),   -- Gói PXR Chỉ định 4 + Gói MY Chỉ định 4 (+8) + Gói DB Chỉ định 4 (+8) + 35.000 tỷ BP
  (5, '[{"pack":"tct-pxr-c5","count":1},{"pack":"tct-my-c5-8","count":1},{"pack":"tct-db-c5-8","count":1},{"bp":30000000000000}]', ''),   -- Gói PXR Chỉ định 5 + Gói MY Chỉ định 5 (+8) + Gói DB Chỉ định 5 (+8) + 30.000 tỷ BP
  (6, '[{"pack":"tct-pxr-c6","count":1},{"pack":"tct-my-c6-8","count":1},{"pack":"tct-db-c6-8","count":1},{"bp":25000000000000}]', ''),   -- Gói PXR Chỉ định 6 + Gói MY Chỉ định 6 (+8) + Gói DB Chỉ định 6 (+8) + 25.000 tỷ BP
  (7, '[{"pack":"tct-pxr-c7","count":1},{"pack":"tct-my-c7-8","count":1},{"pack":"tct-db-c7-8","count":1},{"bp":20000000000000}]', ''),   -- Gói PXR Chỉ định 7 + Gói MY Chỉ định 7 (+8) + Gói DB Chỉ định 7 (+8) + 20.000 tỷ BP
  (8, '[{"pack":"tct-pxr-c8","count":1},{"pack":"tct-my-c8-8","count":1},{"pack":"tct-db-c8-8","count":1},{"bp":15000000000000}]', ''),   -- Gói PXR Chỉ định 8 + Gói MY Chỉ định 8 (+8) + Gói DB Chỉ định 8 (+8) + 15.000 tỷ BP
  (9, '[{"pack":"tct-pxr-c9","count":1},{"pack":"tct-my-c9-8","count":1},{"pack":"tct-db-c9-8","count":1},{"bp":10000000000000}]', ''),   -- Gói PXR Chỉ định 9 + Gói MY Chỉ định 9 (+8) + Gói DB Chỉ định 9 (+8) + 10.000 tỷ BP
  (10, '[{"pack":"tct-pxr-c10","count":1},{"pack":"tct-my-c10-8","count":1},{"pack":"tct-db-c10-8","count":1},{"bp":5000000000000}]', '')   -- Gói PXR Chỉ định 10 + Gói MY Chỉ định 10 (+8) + Gói DB Chỉ định 10 (+8) + 5.000 tỷ BP
on conflict (rank) do update set rewards = excluded.rewards, note = excluded.note;

commit;
