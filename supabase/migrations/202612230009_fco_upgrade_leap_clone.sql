-- Nhảy bậc cần phôi là chính cầu thủ đó (người dùng 2026-12-23: "Nếu muốn nhảy bậc thì trong 5 phôi phải có 1 phôi là chính cầu thủ đó
-- ở bất kì mức thẻ nào là điều kiện cần khi nhảy bậc, còn điều kiện đủ là tỉ lệ").
--   · Điều kiện cần: trong các phôi của lượt đập có ít nhất 1 thẻ cùng mã cầu thủ với thẻ chính (cùng cầu thủ, cùng mùa — "bản sao" như ở
--     khôi phục cấp thẻ), cấp nào cũng được. Không có thì lượt đập không bao giờ nhảy bậc.
--   · Điều kiện đủ: như 202612230008 — lượt đập THÀNH CÔNG của thẻ +1…+5 trúng 5% thì lên 2 cấp (tối đa +5 → +7).
--   · Chạy được dù đã chạy 202612230008 hay chưa: tìm cả dòng gốc "t_level + 1" lẫn dòng 0008 đã vá. Chạy lại được.
--     Thân hàm khác bản mong đợi thì báo lỗi và không đổi gì.
begin;

-- Số cấp cộng cho một lượt đập đã thành công ở cấp p_level; p_clone = trong phôi có thẻ cùng mã cầu thủ với thẻ chính.
create or replace function public.fco_upgrade_leap(p_level integer, p_clone boolean) returns integer
language sql volatile set search_path = '' as $$
  select case when coalesce(p_clone, false) and p_level between 1 and 5 and random() < .05 then 2 else 1 end;
$$;
revoke all on function public.fco_upgrade_leap(integer, boolean) from public, anon, authenticated;

do $$
declare
  fn regprocedure := coalesce(to_regprocedure('public.fco_inv_upgrade_core(text, text, text[], integer)'),
                              to_regprocedure('public.fco_inv_upgrade(text, text, text[], integer)'));
  def text;
  pat text := 'case\s+when\s+success\s+then\s+t_level\s*\+\s*(1|public\.fco_upgrade_leap\(t_level\)(\s*/\*[^/]*\*/)?)\s+when\s+shielded';
begin
  if fn is null then raise exception 'Máy chủ chưa có hàm đập thẻ: chạy 202611100013_fco_inventory_server.sql trước.'; end if;
  def := pg_get_functiondef(fn);
  if position('202612230009' in def) > 0 then raise notice '% đã có điều kiện phôi cùng cầu thủ, bỏ qua', fn; return; end if;
  if def !~ pat then raise exception 'Hàm % khác bản mong đợi (không thấy dòng tính cấp mới khi thành công) — chưa đổi luật nhảy bậc.', fn; end if;
  -- Biểu thức mới dùng các biến sẵn có của hàm: d (kho đã khoá), p_materials, t_player, và public.fco_inv_card.
  if def !~ '\mt_player\M' or def !~ 'public\.fco_inv_card\(d,' then
    raise exception 'Hàm % khác bản mong đợi (thiếu biến t_player / d) — chưa đổi luật nhảy bậc.', fn;
  end if;
  execute regexp_replace(def, pat,
    'case when success then t_level + public.fco_upgrade_leap(t_level, exists (select 1 from unnest(p_materials) leap_m '
    || 'where (public.fco_inv_card(d, leap_m)->>''playerId'')::integer = t_player)) /* 202612230009: nhảy bậc cần phôi cùng cầu thủ */ when shielded');
  raise notice 'Đã đặt luật nhảy bậc (cần phôi cùng cầu thủ) vào %', fn;
end $$;

-- Bản một tham số của 202612230008 không còn ai gọi.
drop function if exists public.fco_upgrade_leap(integer);

notify pgrst, 'reload schema';
commit;

-- Kết quả (chỉ đọc): hàm đập thẻ đã dùng luật mới chưa.
select position('202612230009' in pg_get_functiondef(coalesce(to_regprocedure('public.fco_inv_upgrade_core(text, text, text[], integer)'),
  to_regprocedure('public.fco_inv_upgrade(text, text, text[], integer)')))) > 0 as "nhảy bậc cần phôi cùng cầu thủ";
