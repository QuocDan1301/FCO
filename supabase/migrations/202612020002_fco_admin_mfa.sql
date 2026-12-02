begin;

-- Bắt mã xác thực 2 lớp cho MỌI lệnh admin (người dùng 2026-12-02, sau vụ acc Admin bị đăng nhập trên máy lạ).
-- Lệnh admin chỉ chạy khi phiên đăng nhập đã nhập mã Google Authenticator (TOTP của Supabase Auth): JWT có "aal" = "aal2".
-- Lộ mật khẩu hay phiên đăng nhập (aal1) thì vẫn vào game được nhưng mọi hàm gọi fco_require_admin() báo FCO_ADMIN_MFA.
--   • Mọi hàm admin đều qua fco_require_admin() (đồng bộ dữ liệu kho thẻ qua fco_require_catalog_writer → service_role vẫn chạy, admin cần aal2).
--   • Game: Quản trị mở màn nhập mã / cài mã bằng QR (src/AdminMfaGate.tsx). Supabase → Authentication → Multi-Factor: TOTP phải bật (mặc định bật).
--   • Mất điện thoại / kẻ lạ cài mã trước: xoá mã của acc admin rồi cài lại
--       delete from auth.mfa_factors where user_id = (select id from auth.users where lower(email) = '<email admin>');
--   • Khẩn cấp cần tắt bắt mã: chạy lại định nghĩa fco_require_admin trong 202611070001_fco_wallet.sql.
-- Chạy lại được.

create or replace function public.fco_require_admin() returns uuid language plpgsql stable security definer set search_path = '' as $$
declare uid uuid := public.fco_require_user();
begin
  if not exists (select 1 from public.fco_admins where user_id = uid) then raise exception 'FCO_ADMIN_ONLY' using errcode = '42501'; end if;
  if coalesce(auth.jwt()->>'aal', 'aal1') <> 'aal2' then raise exception 'FCO_ADMIN_MFA' using errcode = '42501'; end if;
  return uid;
end;
$$;

commit;