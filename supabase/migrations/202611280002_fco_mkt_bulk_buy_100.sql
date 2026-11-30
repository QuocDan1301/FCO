-- Mua hàng loạt tối đa 100 thẻ mỗi lượt (người dùng 2026-11-28: "tăng số lượng cầu thủ có thể mua lên 100"; trước 10).
--   Sửa thẳng bản đang chạy của fco_mkt_bulk_buy (giữ mọi thay đổi trước: mua thẳng vào kho, kẹp giá, chặn acc phụ…). Chạy lại được.
begin;

do $$
declare def text;
begin
  def := pg_get_functiondef('public.fco_mkt_bulk_buy(text, integer, integer, integer, bigint, boolean)'::regprocedure);
  if position('p_count > 100' in def) > 0 then raise notice 'Đã sửa từ trước'; return; end if;
  if position('p_count > 10 ' in def) = 0 then
    raise exception 'fco_mkt_bulk_buy đang chạy khác bản mong đợi (không thấy giới hạn p_count > 10), không sửa được';
  end if;
  execute replace(def, 'p_count > 10 ', 'p_count > 100 ');
end $$;

commit;