-- MỞ NHIỀU GÓI: SỐ THẺ TỐI ĐA THEO CHỖ TRỐNG CỦA KHO (người dùng 2026-12-26). Trước đây chọn 500 gói mà kho chỉ còn 200 chỗ thì cả lượt bị FCO_INVENTORY_FULL.
--   Mở theo lựa chọn ở Kho vật phẩm: máy chủ mở tới khi đầy kho (vẫn tối đa rules.maxOpen thẻ một lượt), gói chưa mở còn nguyên. Kho đã đầy thì báo đầy.
--   Phiếu giảm thuế không phải thẻ nên không tính chỗ trống. Tài khoản miễn giới hạn kho (fco_inv_cap_exempt, acc phụ) mở như cũ.
--   Chỗ trống = 500 − (số thẻ − cầu thủ trong bộ đội hình đang dùng), như fco_inv_cap_guard.
-- Cần 202612060007 và 202612240009 trước. Chạy lại được. Không cần Đồng bộ dữ liệu.
begin;

do $$ begin
  if to_regprocedure('public.fco_inv_lineup_count(jsonb)') is null or to_regclass('public.fco_inv_cap_exempt') is null then
    raise exception 'Chưa chạy 202612060007_fco_squad_limit_50.sql. Chạy file đó trước.'; end if;
end $$;

create or replace function public.fco_inv_cap_free(p_uid uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.fco_inv_cap_exempt x where x.user_id = p_uid) or public.fco_is_sub(p_uid)
$$;
revoke all on function public.fco_inv_cap_free(uuid) from public, anon, authenticated;

-- Số thẻ kho còn chứa được; tài khoản miễn giới hạn trả số rất lớn.
create or replace function public.fco_inv_room(p_uid uuid, p_data jsonb) returns integer language sql stable security definer set search_path = '' as $$
  select case when public.fco_inv_cap_free(p_uid) then 1000000
    else greatest(0, 500 - (case when jsonb_typeof(p_data->'cards') = 'array' then jsonb_array_length(p_data->'cards') else 0 end - public.fco_inv_lineup_count(p_data))) end
$$;
revoke all on function public.fco_inv_room(uuid, jsonb) from public, anon, authenticated;

-- Game hỏi: tài khoản của tôi có được miễn giới hạn kho không.
create or replace function public.fco_inv_no_cap() returns boolean language sql stable security definer set search_path = '' as $$
  select public.fco_inv_cap_free(public.fco_require_user())
$$;
revoke all on function public.fco_inv_no_cap() from public, anon;
grant execute on function public.fco_inv_no_cap() to authenticated;

-- Vá fco_inv_open tại chỗ. Mở đúng số đã nhập (p_count) giữ nguyên: thiếu chỗ thì trigger báo đầy, không mở thiếu mà không nói.
do $$
declare def text := pg_get_functiondef('public.fco_inv_open(text, text[], integer)'::regprocedure); before text := def;
begin
  if position('fco_inv_room' in def) > 0 then raise notice 'fco_inv_open đã sửa từ trước, bỏ qua'; return; end if;
  def := replace(def, 'else n := least(stock, max_open - total); end if;',
    'else n := least(stock, max_open - total); if pk.voucher is null then n := least(n, public.fco_inv_room(uid, d)); end if; end if;  /* 202612260005 */');
  if def = before then raise exception 'fco_inv_open đang chạy khác bản mong đợi (không thấy dòng tính số gói), không sửa được'; end if;
  before := def;
  def := replace(def, 'if total = 0 then raise exception ''FCO_NO_PACKS''',
    'if total = 0 and public.fco_inv_room(uid, d) < 1 then raise exception ''FCO_INVENTORY_FULL'' using errcode = ''P0001''; end if;
  if total = 0 then raise exception ''FCO_NO_PACKS''');
  if def = before then raise exception 'fco_inv_open đang chạy khác bản mong đợi (không thấy dòng FCO_NO_PACKS cuối hàm), không sửa được'; end if;
  execute def;
end $$;

notify pgrst, 'reload schema';
commit;

-- Kiểm tra sau khi chạy (theo_kho = true):
-- select position('fco_inv_room' in pg_get_functiondef('public.fco_inv_open(text, text[], integer)'::regprocedure)) > 0 as theo_kho;
