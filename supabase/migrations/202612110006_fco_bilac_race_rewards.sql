begin;

-- Quà Đua top Bi Lắc (người dùng 2026-12-11: "quabxhbilac11.12.xlsx. cập nhật quà đua top"). Chạy SAU 202612110005_fco_bilac_race.sql, TRƯỚC giờ chốt
-- (0h 18/12/2026 giờ VN). Chạy lại được.
-- · Mỗi hạng: 3 gói (ICON TM / DR / UC) + BP, đúng bảng Excel. "<N>B" = N tỷ BP.
-- · Bảng chỉ có Top 1–9: hạng không có trong bảng giữ nguyên (chưa có quà thì lúc chốt không gửi gì).
-- · Gói mới blt-* (src/packs.json, scripts/bilac-race-packs.mts). Quà gửi vào "Quà từ Admin" lúc chốt (fco_bilac_race_tick).
-- CẦN: đưa bản game có gói mới lên → Quản trị FC → Đồng bộ dữ liệu, rồi mới chạy file này.

do $$
declare missing text;
begin
  select string_agg(p, ', ') into missing from unnest(array['blt-itm-123-13', 'blt-dr-125-12-13', 'blt-uc-122-13', 'blt-itm-122-13', 'blt-dr-124-12-13', 'blt-uc-121-13', 'blt-itm-121-13', 'blt-dr-123-12-13', 'blt-uc-120-13', 'blt-itm-120-13', 'blt-dr-122-12-13', 'blt-uc-119-13', 'blt-itm-119-13', 'blt-dr-121-12-13', 'blt-uc-118-13', 'blt-itm-all-13', 'blt-dr-all-12-13', 'blt-uc-all-13', 'blt-itm-123-11', 'blt-dr-125-10-11', 'blt-uc-122-11', 'blt-itm-122-11', 'blt-dr-124-10-11', 'blt-uc-121-11', 'blt-itm-121-11', 'blt-dr-123-10-11', 'blt-uc-120-11']::text[]) p
    where not exists (select 1 from public.fco_cat_packs c where c.id = p);
  if missing is not null then raise exception 'Chưa có gói % trên máy chủ: đưa bản game mới lên → Quản trị FC → Đồng bộ dữ liệu, rồi chạy lại migration này.', missing; end if;
end $$;

insert into public.fco_bilac_race_rewards (rank, rewards, note) values
  (1, '[{"pack":"blt-itm-123-13","count":1},{"pack":"blt-dr-125-12-13","count":1},{"pack":"blt-uc-122-13","count":1},{"bp":10000000000000}]', ''),   -- Gói ITM 123+ ( +13) + Gói DR 125+ (12~13) + Gói UC 122+ (+13) + 10.000 tỷ BP
  (2, '[{"pack":"blt-itm-122-13","count":1},{"pack":"blt-dr-124-12-13","count":1},{"pack":"blt-uc-121-13","count":1},{"bp":9000000000000}]', ''),   -- Gói ITM 122+ ( +13) + Gói DR 124+ (12~13) + Gói UC 121+ (+13) + 9.000 tỷ BP
  (3, '[{"pack":"blt-itm-121-13","count":1},{"pack":"blt-dr-123-12-13","count":1},{"pack":"blt-uc-120-13","count":1},{"bp":8000000000000}]', ''),   -- Gói ITM 121+ ( +13) + Gói DR 123+ (12~13) + Gói UC 120+ (+13) + 8.000 tỷ BP
  (4, '[{"pack":"blt-itm-120-13","count":1},{"pack":"blt-dr-122-12-13","count":1},{"pack":"blt-uc-119-13","count":1},{"bp":7000000000000}]', ''),   -- Gói ITM 120+ ( +13) + Gói DR 122+ (12~13) + Gói UC 119+ (+13) + 7.000 tỷ BP
  (5, '[{"pack":"blt-itm-119-13","count":1},{"pack":"blt-dr-121-12-13","count":1},{"pack":"blt-uc-118-13","count":1},{"bp":6000000000000}]', ''),   -- Gói ITM 119+ ( +13) + Gói DR 121+ (12~13) + Gói UC 118+ (+13) + 6.000 tỷ BP
  (6, '[{"pack":"blt-itm-all-13","count":1},{"pack":"blt-dr-all-12-13","count":1},{"pack":"blt-uc-all-13","count":1},{"bp":5000000000000}]', ''),   -- Gói ITM All ( +13) + Gói DR All (12~13) + Gói UC All (+13) + 5.000 tỷ BP
  (7, '[{"pack":"blt-itm-123-11","count":1},{"pack":"blt-dr-125-10-11","count":1},{"pack":"blt-uc-122-11","count":1},{"bp":4000000000000}]', ''),   -- Gói ITM 123+ ( +11) + Gói DR 125+ (10~11) + Gói UC 122+ (+11) + 4.000 tỷ BP
  (8, '[{"pack":"blt-itm-122-11","count":1},{"pack":"blt-dr-124-10-11","count":1},{"pack":"blt-uc-121-11","count":1},{"bp":3000000000000}]', ''),   -- Gói ITM 122+ ( +11) + Gói DR 124+ (10~11) + Gói UC 121+ (+11) + 3.000 tỷ BP
  (9, '[{"pack":"blt-itm-121-11","count":1},{"pack":"blt-dr-123-10-11","count":1},{"pack":"blt-uc-120-11","count":1},{"bp":2000000000000}]', '')   -- Gói ITM 121+ ( +11) + Gói DR 123+ (10~11) + Gói UC 120+ (+11) + 2.000 tỷ BP
on conflict (rank) do update set rewards = excluded.rewards, note = excluded.note;

commit;
