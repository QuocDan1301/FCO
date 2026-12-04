begin;

-- Đường chuyền siêu sao · TỰ CHỌN SIÊU SAO thêm mùa NARUTO và TSUBASA (người dùng 2026-12-04: "Thêm mùa naruto và tsubasa vào bảng tự chọn").
-- Chạy SAU 202612040010_fco_dcss_draft.sql (chạy lại 0010 thì chạy lại file này — 0010 chép lại danh sách Cờ tỷ phú từ đầu). Chạy lại được.
--   · Cấp thẻ +1 cho cả hai mùa (TÔI CHỌN — người dùng không nói cấp): ở +1 TSUBASA 151M–1.670M, NARUTO 827M–18.300M BP; từ +3 hầu hết vượt trần (10.000M — 202612040012_fco_dcss_draft_cap_10b.sql).
--     Cầu thủ giá > 10.000M (12 / 41 thẻ NARUTO +1) vẫn nằm trong danh sách nhưng game không cho chọn (như Cờ tỷ phú).
--   · Chỉ thêm cho Đường chuyền siêu sao; danh sách Tuyển chọn Cờ tỷ phú (fco_ctp_draft_pool) giữ nguyên.
--   · Khớp src/dcss-play.ts DCSS_DRAFT.levels (naruto: 1, tsubasa: 1) — tests/dcss.test.ts so khớp.

do $$
declare n integer;
begin
  select count(*) into n from public.fco_cat_players
    where id in (select generate_series(4346, 4386) union all select generate_series(4177, 4194));
  if n < 59 then
    raise exception 'Máy chủ mới có % / 59 cầu thủ NARUTO + TSUBASA: đưa bản game mới lên → Quản trị FC → Đồng bộ dữ liệu, rồi chạy lại migration này.', n;
  end if;
end $$;

insert into public.fco_dcss_draft_pool (player_id, level)
  select id, 1 from (select generate_series(4346, 4386) id union all select generate_series(4177, 4194)) x
on conflict (player_id) do update set level = excluded.level;

commit;