-- Admin đổi mật khẩu cấp 2 cho một tài khoản (người dùng 2026-12-09: "thêm vào trang admin đổi mk cấp 2 cho tài khoản"), cạnh nút xoá ở 202612050005.
--   fco_admin_pin_set(uid, pin) → đặt (hoặc tạo nếu chưa có) 4 số mới, lưu mã băm bcrypt như fco_pin_set; xoá đếm sai + mở khoá 15 phút.
--   Trả {changed: true} nếu tài khoản đã có mật khẩu cấp 2 trước đó, {changed: false} nếu vừa tạo mới.
-- fco_require_admin bắt mã 2 lớp (aal2) và tự ghi nhật ký fco_admin_audit (202612020003). Chạy lại được.
begin;

create or replace function public.fco_admin_pin_set(p_user uuid, p_pin text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare existed boolean;
begin
  perform public.fco_require_admin();
  if coalesce(p_pin, '') !~ '^[0-9]{4}$' then raise exception 'FCO_PIN_FORMAT' using errcode = '22023'; end if;
  if not exists (select 1 from auth.users where id = p_user) then raise exception 'FCO_USER_NOT_FOUND' using errcode = 'P0002'; end if;
  existed := exists (select 1 from public.fco_second_pins where user_id = p_user);
  insert into public.fco_second_pins(user_id, pin_hash) values (p_user, extensions.crypt(p_pin, extensions.gen_salt('bf', 8)))
  on conflict (user_id) do update set pin_hash = excluded.pin_hash, fails = 0, locked_until = null, updated_at = now();
  return jsonb_build_object('changed', existed);
end;
$$;

revoke all on function public.fco_admin_pin_set(uuid, text) from public, anon;
grant execute on function public.fco_admin_pin_set(uuid, text) to authenticated;

commit;
