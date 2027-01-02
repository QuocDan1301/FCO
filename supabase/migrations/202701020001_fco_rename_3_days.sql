-- Đổi tên HLV: mỗi 3 ngày được đổi 1 lần, trước là 7 ngày (người dùng 2027-01-02 "giảm thời gian đặt tên 1 lần xuống 3 ngày").
--   · Áp dụng ngay cho cả người đang chờ: ai đổi tên đã quá 3 ngày thì đổi lại được luôn.
--   · Giữ nguyên: lần đầu miễn phí, các lần sau 100 FC, không trùng tên, 3–24 ký tự, tên bị cấm.
--   · Chỉ thay số ngày trong hai hàm đang chạy trên máy chủ, không dựng lại hàm.
-- Chạy sau 202611160004_fco_rename.sql (chạy lại file đó thì chạy lại file này). Chạy lại được. Không cần Đồng bộ dữ liệu.
begin;

do $$
declare f text; def text;
begin
  foreach f in array array['public.fco_rename_info()', 'public.fco_rename(text)'] loop
    if to_regprocedure(f) is null then raise exception 'Chạy 202611160004_fco_rename.sql trước.'; end if;
    def := pg_get_functiondef(to_regprocedure(f));
    if position('interval ''7 days''' in def) > 0 then execute replace(def, 'interval ''7 days''', 'interval ''3 days''');
    elsif position('interval ''3 days''' in def) = 0 then raise exception '% khác bản mong đợi — chưa đổi gì.', f; end if;
  end loop;
end $$;

commit;

-- Kết quả (chỉ đọc): cả hai phải là true.
select position('interval ''3 days''' in pg_get_functiondef('public.fco_rename_info()'::regprocedure)) > 0 as "hiện 3 ngày",
  position('interval ''3 days''' in pg_get_functiondef('public.fco_rename(text)'::regprocedure)) > 0 as "chặn 3 ngày";
