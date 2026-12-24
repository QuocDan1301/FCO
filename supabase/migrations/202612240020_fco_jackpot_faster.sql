-- Quỹ Jackpot FC chung tự tăng nhanh gần gấp đôi (người dùng 2026-12-24: "jp hiện tại tự tăng khá chậm").
--   Mỗi nhịp 2 giây: lúc thường +8…24 → +60…120 FC; đợt tăng nhanh +80…200 → +120…280 FC. Trung bình ~39 → ~72 FC / giây; từ 2.000 lên 10.000 FC ~3,5 → ~1,9 phút.
--   Mức quỹ được nổ, tỷ lệ trúng, số bot giữ nguyên. Bot nổ giải thường hơn (Giải Đặc Biệt ~11 → ~21 lần / giờ); thời gian quỹ ≥ 10.000 FC vẫn ~35 % nên cơ hội
--   của người chơi gần như không đổi. Áp dụng cho mọi sự kiện dùng chung quỹ. Khớp src/jackpot.ts (JACKPOT_GAIN).
-- Chỉ thay dòng "gain" trong fco_jackpot_tick đang chạy (202611240014_fco_jackpot_more_bots.sql). Chạy lại được.
do $$
declare def text; line constant text := 'gain := case when j.speed > 0 then 120 + floor(random() * 161)::int else 60 + floor(random() * 61)::int end;';
begin
  if to_regprocedure('public.fco_jackpot_tick()') is null then raise exception 'Chưa có quỹ Jackpot: chạy 202611240014_fco_jackpot_more_bots.sql trước'; end if;
  def := pg_get_functiondef('public.fco_jackpot_tick()'::regprocedure);
  if def !~ 'gain := case when j\.speed > 0 then [^;]*;' then raise exception 'Không thấy dòng gain trong fco_jackpot_tick()'; end if;
  execute regexp_replace(def, 'gain := case when j\.speed > 0 then [^;]*;', line);
end $$;

-- Kiểm tra: phải ra true, kèm số quỹ hiện tại.
select pg_get_functiondef('public.fco_jackpot_tick()'::regprocedure) like '%else 60 + floor(random() * 61)::int end;%' as da_tang_nhanh, (select pot from public.fco_jackpot where id = 1) as quy_hien_tai;
