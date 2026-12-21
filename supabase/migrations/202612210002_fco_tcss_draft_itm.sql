begin;

-- TUYỂN CHỌN SIÊU SAO: lỗi "không tuyển chọn được" (người dùng 2026-12-21, ảnh: "Máy chủ FC đang lỗi (DELETE requires a WHERE clause)").
-- 1) Supabase nạp pg_safeupdate cho phiên gọi qua API: DELETE / UPDATE không có WHERE bị chặn, kể cả trong hàm security definer
--    (cùng lỗi Cờ tỷ phú 202611300005_fco_safe_delete_fix.sql và Đường chuyền siêu sao 202612040018_fco_dcss_draft_safe_delete.sql).
--    fco_tcss_draft (202612180005_fco_tcss.sql, bản mới nhất 202612200002_fco_tcss_draft_uncapped.sql) chép lại nguyên dòng
--    "delete from _tcss_draft;" → không ai tuyển chọn được. Chạy tay trong SQL Editor / PGlite thì không bị nên test không bắt được.
--    Sửa thẳng bản hàm đang chạy (thêm "where true"), giữ nguyên mọi thứ khác và quyền gọi.
-- 2) Game cho chọn mọi thẻ ICON TM ở +1, gồm cả 4834 L. Messi / 4835 Cristiano Ronaldo (202612090003_fco_itm_messi_ronaldo.sql),
--    nhưng fco_tcss_draft_pool chép từ fco_dcss_draft_pool — bảng này chép từ Cờ tỷ phú NGÀY 04/12, trước khi 2 thẻ trên vào
--    fco_ctp_draft_pool (09/12) → nhóm có 2 thẻ này bị từ chối FCO_DCSS_DRAFT_PLAYER. Thêm 2 thẻ ở +1. Kiểm khớp: tests/tcss-draft-pool.test.ts.
-- Chạy SAU 202612180005_fco_tcss.sql (và 202612200002_fco_tcss_draft_uncapped.sql nếu đã có). Chạy lại được.

do $$
declare
  proc regprocedure := to_regprocedure('public.fco_tcss_draft(integer[])'); def text;
begin
  if proc is null then raise exception 'Máy chủ chưa có fco_tcss_draft: chạy 202612180005_fco_tcss.sql trước.'; end if;
  def := pg_get_functiondef(proc);
  if position('delete from _tcss_draft where true;' in def) > 0 then raise notice 'fco_tcss_draft đã sửa từ trước'; return; end if;
  if position('delete from _tcss_draft;' in def) = 0 then raise exception 'fco_tcss_draft đang chạy khác bản mong đợi (không thấy "delete from _tcss_draft;"), không sửa được'; end if;
  execute replace(def, 'delete from _tcss_draft;', 'delete from _tcss_draft where true;');
  raise notice 'Đã sửa fco_tcss_draft';
end $$;

insert into public.fco_tcss_draft_pool (player_id, level) values (4834, 1), (4835, 1)
on conflict (player_id) do update set level = excluded.level;

notify pgrst, 'reload schema';

commit;
