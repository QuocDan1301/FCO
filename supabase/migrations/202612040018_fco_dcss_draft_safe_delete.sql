-- Sửa lỗi "DELETE requires a WHERE clause" khi bấm TUYỂN CHỌN ở Đường chuyền siêu sao (người dùng 2026-12-04: "lỗi khi tuyển chọn").
--   · Supabase nạp pg_safeupdate cho phiên gọi qua API: DELETE / UPDATE không có WHERE bị chặn, kể cả trong hàm security definer
--     (cùng lỗi Cờ tỷ phú đã sửa ở 202611300005_fco_safe_delete_fix.sql). Chạy tay trong SQL Editor thì không bị nên test không bắt được.
--   · fco_dcss_draft (202612040010_fco_dcss_draft.sql, bản mới nhất 202612040014_fco_dcss_draft_bale_ml.sql): "delete from _dcss_draft;".
--   Sửa thẳng bản hàm đang chạy (thêm "where true"), giữ nguyên mọi thứ khác và quyền gọi. Chạy SAU 202612040014_fco_dcss_draft_bale_ml.sql. Chạy lại được.
begin;

do $$
declare
  proc regprocedure := to_regprocedure('public.fco_dcss_draft(integer[])'); def text;
begin
  if proc is null then raise exception 'Máy chủ chưa có fco_dcss_draft: chạy 202612040010_fco_dcss_draft.sql và 202612040014_fco_dcss_draft_bale_ml.sql trước.'; end if;
  def := pg_get_functiondef(proc);
  if position('delete from _dcss_draft where true;' in def) > 0 then raise notice 'fco_dcss_draft đã sửa từ trước'; return; end if;
  if position('delete from _dcss_draft;' in def) = 0 then raise exception 'fco_dcss_draft đang chạy khác bản mong đợi (không thấy "delete from _dcss_draft;"), không sửa được'; end if;
  execute replace(def, 'delete from _dcss_draft;', 'delete from _dcss_draft where true;');
  raise notice 'Đã sửa fco_dcss_draft';
end $$;

commit;