-- Sửa lỗi "DELETE requires a WHERE clause" (người dùng 2026-11-30: bấm Tuyển chọn ở Cờ tỷ phú báo "Máy chủ FC đang lỗi").
--   · Supabase nạp sẵn pg_safeupdate cho các phiên gọi qua API (PostgREST): mọi câu DELETE / UPDATE không có WHERE đều bị chặn, kể cả câu nằm trong
--     hàm security definer. Chạy tay trong SQL Editor thì không bị nên lỗi chỉ lộ khi người chơi / admin bấm trong game.
--     (Cùng lỗi đã gặp ở Đồng bộ dữ liệu: 202611110001_fco_inventory_sync_fix.sql.)
--   · fco_ctp_draft (202611220004_fco_ctp_draft.sql): "delete from _ctp_draft;" → không ai Tuyển chọn được cầu thủ.
--   · fco_admin_topup_gift_tiers_save (202611250004_fco_topup_gift_tiers.sql): "delete from public.fco_topup_gift_tiers;" → admin lưu mốc quà nạp bị lỗi.
--   Sửa thẳng bản hàm đang chạy (thêm "where true"), giữ nguyên mọi thay đổi khác và quyền gọi. Hàm chưa có trên máy chủ thì bỏ qua. Chạy lại được.
begin;

do $$
declare
  fix record; proc regprocedure; def text;
begin
  for fix in select * from (values
      ('public.fco_ctp_draft(integer[])', 'delete from _ctp_draft;', 'delete from _ctp_draft where true;'),
      ('public.fco_admin_topup_gift_tiers_save(jsonb)', 'delete from public.fco_topup_gift_tiers;', 'delete from public.fco_topup_gift_tiers where true;')
    ) as t(fn, bad, good) loop
    proc := to_regprocedure(fix.fn);
    if proc is null then raise notice 'Bỏ qua % (máy chủ chưa có hàm này)', fix.fn; continue; end if;
    def := pg_get_functiondef(proc);
    if position(fix.good in def) > 0 then raise notice '% đã sửa từ trước', fix.fn; continue; end if;
    if position(fix.bad in def) = 0 then raise exception '% đang chạy khác bản mong đợi (không thấy câu "%"), không sửa được', fix.fn, fix.bad; end if;
    execute replace(def, fix.bad, fix.good);
    raise notice 'Đã sửa %', fix.fn;
  end loop;
end $$;

commit;
