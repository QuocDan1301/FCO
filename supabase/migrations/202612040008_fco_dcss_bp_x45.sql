begin;

-- Đường chuyền siêu sao · BP quà ô × 4,5 (người dùng 2026-12-04: "tăng lên khoảng 300 tỷ BP 1 vòng"). Chạy SAU 202612040002_fco_dcss.sql. Chạy lại được.
--   · Chỉ đổi số BP trong quà 8 xu (fco_dcss_discs.rewards); gói, FC, trọng số trúng xu / mức điểm, giá lượt GIỮ NGUYÊN → 1 vòng (1.500 điểm ≈ 1.000 lượt)
--     vẫn tốn ~16.000–20.000 FC, BP quà ô trung bình ~65 tỷ → ~293 tỷ (+ ~2 tỷ quà mốc ≈ 295 tỷ BP / vòng).
--   · Thẻ chiến thuật "quà tặng" và thẻ nhân đôi đọc cùng bảng này nên tự theo số mới.
--   · Khớp src/dcss-prizes.ts (scripts/build-dcss-prizes.py BP_MULT = 9) — tests/dcss.test.ts so khớp.

update public.fco_dcss_discs d set rewards = v.rewards
from (values
  (1, 'cyan', '[{"bp":1800000000},{"pack":"dcss-top80-lwb-8","count":1},{"bp":2700000000},{"pack":"dcss-114-n7le-8","count":1},{"fc":1500},{"pack":"dcss-n7-all-8","count":1}]'::jsonb),
  (2, 'red', '[{"bp":810000000},{"pack":"dcss-top200-chr-11","count":1},{"bp":1350000000},{"pack":"dcss-top100-lwbbgc-8","count":1},{"fc":1300},{"pack":"dcss-le50-8","count":1}]'::jsonb),
  (3, 'yellow', '[{"bp":630000000},{"pack":"dcss-122-usp-56","count":1},{"bp":1080000000},{"pack":"dcss-109-n7lw-8","count":1},{"fc":1100},{"pack":"dcss-wb30-8","count":1}]'::jsonb),
  (4, 'violet', '[{"bp":585000000},{"pack":"dcss-top200-lwbbgc-8","count":1},{"bp":900000000},{"pack":"dcss-top125-lwb-8","count":1},{"fc":900},{"pack":"dcss-112-bgc-9","count":1}]'::jsonb),
  (5, 'orange', '[{"bp":405000000},{"pack":"dcss-top325-lwbb-8","count":1},{"bp":540000000},{"pack":"dcss-107-n7lw-8","count":1},{"fc":700},{"pack":"dcss-bdo20-8","count":1}]'::jsonb),
  (6, 'pink', '[{"bp":288000000},{"pack":"dcss-105-mix-78","count":1},{"bp":360000000},{"pack":"dcss-107-mix-78","count":1},{"fc":500},{"pack":"dcss-bld20-9","count":1}]'::jsonb),
  (7, 'green', '[{"bp":252000000},{"pack":"dcss-118-dus-5","count":1},{"bp":315000000},{"pack":"dcss-108-lwb-8","count":1},{"fc":300},{"pack":"dcss-gru30-9","count":1}]'::jsonb),
  (8, 'blue', '[{"bp":225000000},{"pack":"dcss-117-dus-5","count":1},{"bp":270000000},{"pack":"dcss-108-lwbbgc-8","count":1},{"fc":100},{"pack":"dcss-icontm-all","count":1}]'::jsonb)
) v(idx, id, rewards)
where d.idx = v.idx and d.id = v.id;

do $$
begin
  if (select count(*) from public.fco_dcss_discs where (rewards->0->>'bp')::bigint >= 225000000) <> 8 then
    raise exception 'Bảng quà fco_dcss_discs chưa đủ 8 xu (chạy 202612040002_fco_dcss.sql trước).';
  end if;
end $$;

commit;
