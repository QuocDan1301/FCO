-- Nhảy bậc khi đập thẻ (người dùng 2026-12-23: "tỉ lệ nhảy bậc cố định 5%, cấp +5 là cấp tối đa áp dụng để nhảy lên tối đa +7,
-- không hiện công khai tỉ lệ cho người chơi").
--   · Đập THÀNH CÔNG thẻ đang ở +1…+5 thì có 5% lên 2 cấp thay vì 1 (+1 → +3 … +5 → +7). Thẻ từ +6 trở lên không bao giờ nhảy bậc.
--   · Tỉ lệ thành công, năng lượng, bảo vệ, khôi phục, mức rớt giữ nguyên: nhảy bậc chỉ quyết định SAU khi lượt đập đã thành công.
--   · Kết quả trả về như cũ ('before' = cấp trước, 'card'.level = cấp mới) → game thấy lên ≥ 2 cấp thì chạy cảnh vượt bậc. Không trả tỉ lệ ra ngoài.
--   · Lịch sử, BXH đập thẻ, nhiệm vụ, tin LIVE dùng cấp mới như một lượt đập thành công bình thường.
--   · Vá thân hàm đang chạy bằng pg_get_functiondef (bản trên máy chủ có thể khác repo): fco_inv_upgrade_core nếu có, không thì fco_inv_upgrade.
--     Chạy lại được; không thấy dòng cần vá thì báo lỗi và không đổi gì.
begin;

-- Số cấp được cộng cho một lượt đập đã thành công ở cấp p_level: 2 với xác suất 5% khi p_level ≤ 5, còn lại 1.
create or replace function public.fco_upgrade_leap(p_level integer) returns integer
language sql volatile set search_path = '' as $$
  select case when p_level between 1 and 5 and random() < .05 then 2 else 1 end;
$$;
revoke all on function public.fco_upgrade_leap(integer) from public, anon, authenticated;

do $$
declare
  fn regprocedure := coalesce(to_regprocedure('public.fco_inv_upgrade_core(text, text, text[], integer)'),
                              to_regprocedure('public.fco_inv_upgrade(text, text, text[], integer)'));
  def text; pat text := 'case\s+when\s+success\s+then\s+t_level\s*\+\s*1\s+when\s+shielded';
begin
  if fn is null then raise exception 'Máy chủ chưa có hàm đập thẻ: chạy 202611100013_fco_inventory_server.sql trước.'; end if;
  def := pg_get_functiondef(fn);
  if position('fco_upgrade_leap' in def) > 0 then raise notice '% đã có nhảy bậc, bỏ qua', fn; return; end if;
  if def !~ pat then raise exception 'Hàm % khác bản mong đợi (không thấy "case when success then t_level + 1 when shielded") — chưa thêm nhảy bậc.', fn; end if;
  execute regexp_replace(def, pat, 'case when success then t_level + public.fco_upgrade_leap(t_level) /* 202612230008: nhảy bậc */ when shielded');
  raise notice 'Đã thêm nhảy bậc vào %', fn;
end $$;

notify pgrst, 'reload schema';
commit;

-- Kết quả (chỉ đọc): hàm đập thẻ đã gọi fco_upgrade_leap chưa.
select position('fco_upgrade_leap' in pg_get_functiondef(coalesce(to_regprocedure('public.fco_inv_upgrade_core(text, text, text[], integer)'),
  to_regprocedure('public.fco_inv_upgrade(text, text, text[], integer)')))) > 0 as "đập thẻ có nhảy bậc";
