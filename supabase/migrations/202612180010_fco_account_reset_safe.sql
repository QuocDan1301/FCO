begin;

-- RESET TÀI KHOẢN KHÔNG CÒN LỖI KHI THIẾU BẢNG SỰ KIỆN + XOÁ LUÔN TIẾN TRÌNH TUYỂN CHỌN SIÊU SAO (người dùng 2026-12-18).
--   · Lỗi: "Máy chủ FC đang lỗi (relation "public.fco_dcss_day_points" does not exist)" khi Quản trị → Tài khoản → reset. Hàm fco_admin_account_reset
--     (bản 202612100019_fco_goat_all.sql, đã vá thêm ở 202612180003) xoá thẳng các bảng sự kiện; máy chủ nào chưa chạy migration tạo bảng
--     (vd. 202612040019_fco_dcss_rank.sql) thì cả lệnh reset hỏng.
--   · Vá thân hàm ĐANG CHẠY (pg_get_functiondef, như 202612180003): mỗi dòng xoá bảng sự kiện bọc trong `if to_regclass(...) is not null then … end if;`
--     — PL/pgSQL chỉ dịch câu lệnh khi chạy tới, nhánh bỏ qua không đụng bảng thiếu. Bảng có rồi thì vẫn xoá như cũ.
--   · Thêm: xoá dòng fco_tcss_players + lịch sử fco_tcss_log (Tuyển chọn siêu sao, 202612180005) — "reset tài khoản thì reset cả sự kiện" (2026-12-10).
-- Chạy sau 202612180003_fco_account_reset_boards.sql (và 202612180005 nếu có). Chạy lại được (đã vá thì bỏ qua).

do $$
declare def text; fixed text;
begin
  def := pg_get_functiondef('public.fco_admin_account_reset(uuid, boolean)'::regprocedure);
  if position('202612180010' in def) > 0 then return; end if;
  fixed := regexp_replace(def,
    '(delete\s+from\s+public\.(fco_ctp_pending|fco_ctp_race_points|fco_dcss_players|fco_dcss_day_points|fco_dcss_all_points|fco_dcss_log|fco_goat_players|fco_goat_log)\M[^;]*;)',
    'if to_regclass(''public.\2'') is not null then \1 end if;', 'g');
  if fixed = def then raise exception 'fco_admin_account_reset đang chạy khác bản mong đợi (không thấy dòng xoá bảng sự kiện), không vá được'; end if;
  fixed := regexp_replace(fixed, '(insert\s+into\s+public\.fco_fc_ledger\s*\()',
    '/* 202612180010: Tuyển chọn siêu sao */ if to_regclass(''public.fco_tcss_players'') is not null then delete from public.fco_tcss_players where user_id = p_user; end if;'
    || ' if to_regclass(''public.fco_tcss_log'') is not null then delete from public.fco_tcss_log where user_id = p_user; end if;' || E'\n  ' || '\1');
  if position('fco_tcss_players' in fixed) = 0 then raise exception 'không thấy dòng ghi sổ FC trong fco_admin_account_reset, không vá được'; end if;
  execute fixed;
end $$;

notify pgrst, 'reload schema';

commit;

-- Kiểm tra sau khi chạy: true / true (đã bọc kiểm tra bảng + xoá Tuyển chọn siêu sao).
select position('to_regclass(''public.fco_dcss_day_points'')' in d) > 0 as bo_qua_bang_thieu, position('fco_tcss_players' in d) > 0 as xoa_tcss
from (select pg_get_functiondef('public.fco_admin_account_reset(uuid, boolean)'::regprocedure) d) x;
