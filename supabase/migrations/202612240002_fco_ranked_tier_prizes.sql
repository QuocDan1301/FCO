begin;

-- MỨC QUÀ LÊN BẬC GLXH MỚI (người dùng 2026-12-24: "Vàng: 500FC, Bạch kim: 1000FC, Kim cương: 1500FC, Tinh anh: 2000FC, Huyền thoại: 3000FC").
--   · Trước: 30 / 60 / 120 / 250 / 500 FC (202612200003_fco_glxh_balance.sql). Tối đa một vòng: 960 → 8.000 FC / người.
--   · Chỉ đổi số FC. Luật giữ nguyên: mỗi bậc nhận 1 lần / vòng, đạt điểm là tự cộng, acc phụ không nhận.
--   · Ai đã nhận mức cũ trong vòng đang chạy thì KHÔNG được bù; bậc chưa nhận và mọi vòng sau tính theo mức mới.
-- Chạy SAU 202612200003_fco_glxh_balance.sql. Chạy lại được. Không cần Đồng bộ dữ liệu.

do $$
begin
  if to_regclass('public.fco_ranked_tier_prizes') is null then
    raise exception 'Máy chủ chưa có quà lên bậc GLXH: chạy 202612200003_fco_glxh_balance.sql trước rồi chạy lại file này.';
  end if;
end $$;

insert into public.fco_ranked_tier_prizes as z (tier, min_points, fc) values
  ('gold', 1100, 500), ('platinum', 1300, 1000), ('diamond', 1500, 1500), ('elite', 1700, 2000), ('legend', 1900, 3000)
on conflict (tier) do update set fc = excluded.fc where z.fc is distinct from excluded.fc;

commit;

-- Kết quả (chỉ đọc): 5 dòng 500 / 1000 / 1500 / 2000 / 3000.
select tier, min_points, fc from public.fco_ranked_tier_prizes order by min_points;
