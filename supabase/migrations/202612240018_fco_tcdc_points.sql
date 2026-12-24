-- Thăng cấp đỉnh cao: hạ xác suất các ô nhiều điểm để 1 vòng 1.300 điểm tốn khoảng 14.000 – 15.000 FC (người dùng 2026-12-24). Giá lượt quay giữ nguyên.
--   Ô (điểm):   20      10      5       3       2        1 (mỗi ô, có 2 ô)
--   Trước:      1 %     2 %     4 %     10 %    23 %     30 %      → ≈ 1,97 điểm / lượt, ≈ 11.900 FC / vòng
--   Sau:        0,6 %   1,1 %   2,4 %   7 %     16,5 %   36,2 %    → ≈ 1,62 điểm / lượt, ≈ 14.400 FC / vòng (mua gói 50 / 100 lượt)
-- Ô FC (15 điểm), Jackpot, quà, mốc, Shop giữ nguyên. Điểm người chơi đang có không đổi.
-- Chỉ thay dãy "slotWeights" trong fco_tcdc_rules đang chạy (giữ trần Tuyển chọn đã sửa ở 202612240015). Chạy SAU 202612240012_fco_tcdc.sql. Chạy lại được.
do $$
declare def text;
begin
  if to_regprocedure('public.fco_tcdc_rules()') is null then raise exception 'Chưa có sự kiện: chạy 202612240012_fco_tcdc.sql trước'; end if;
  def := pg_get_functiondef('public.fco_tcdc_rules()'::regprocedure);
  if def !~ '"slotWeights"\s*:\s*\[[^\]]*\]' then raise exception 'Không thấy slotWeights trong fco_tcdc_rules()'; end if;
  execute regexp_replace(def, '"slotWeights"\s*:\s*\[[^\]]*\]', '"slotWeights": [60, 0, 110, 240, 700, 1650, 3620, 3620]');
end $$;

-- Kiểm tra: điểm trung bình mỗi lượt ≈ 1,62 – 1,69 và FC một vòng (giá gói 100 lượt) ≈ 13.800 – 14.500 theo từng cấp (cấp 1 chỉ dài 20 điểm).
select lv as cap, round(diem, 3) as diem_moi_luot, round(1300 / diem * 18) as fc_mot_vong
from (
  select lv, sum((s->>'points')::numeric * w) / sum(w) as diem
  from generate_series(1, 8) lv
  cross join lateral (select public.fco_tcdc_rules() r, public.fco_tcdc_data()->'ring'->(lv - 1) ring) d
  cross join lateral (select x.s, case when x.n = 2 then (d.r->'fcWeights'->>(lv - 1))::numeric else (d.r->'slotWeights'->>(x.n::integer - 1))::numeric end as w
    from jsonb_array_elements(d.ring) with ordinality x(s, n)) y
  group by lv
) t order by lv;
