-- Mail mã xác nhận / đặt lại mật khẩu "không về" (người dùng 2026-12-05: "giải quyết dứt điểm").
-- Đã tra nhật ký 28/11–05/12: Supabase gửi 128 mail, Brevo nhận 138 và đưa tới hộp thư 93,5%; 9 mail lỗi đều là Gmail KHÔNG TỒN TẠI
-- (gõ nhầm / gõ bừa: hard bounce rồi Brevo chặn luôn địa chỉ đó). Phần còn lại là game báo sai: Supabase trả 200 mà KHÔNG gửi gì khi
-- "Gửi lại mã" cho Gmail đã xác nhận (28 lần) hoặc "Quên mật khẩu" cho Gmail chưa có tài khoản (13 lần), game vẫn báo "Đã gửi mã".
-- Ai gõ nhầm Gmail thì tài khoản chờ xác nhận giữ luôn tên HLV, đăng ký lại bằng Gmail đúng bị báo "tên đã có người dùng".
--   fco_gmail_status(email): 'invalid' | 'none' | 'unconfirmed' | 'confirmed' — game hỏi trước khi gửi / gửi lại mã để báo đúng.
--     (Không lộ thêm gì: đăng ký bằng Gmail đã có tài khoản vốn đã báo "Gmail này đã có tài khoản".)
--   fco_signup_prepare(tên, email, mật khẩu): như fco_name_available, thêm: tên đang bị một tài khoản CHƯA XÁC NHẬN (Gmail khác, chưa từng
--     đăng nhập, chưa có bản lưu) giữ thì xoá tài khoản chờ đó và trả 'ok' nếu mật khẩu trùng mật khẩu đã đặt (chính người gõ nhầm Gmail
--     đăng ký lại) hoặc tài khoản chờ đã quá 24 giờ; còn lại trả 'FCO_NAME_PENDING'.
begin;

create or replace function public.fco_gmail_status(p_email text) returns text
language plpgsql stable security definer set search_path = '' as $$
declare e text := public.fco_gmail_normalize(p_email); confirmed timestamptz;
begin
  if e !~ '^[a-z0-9]{6,30}@gmail\.com$' then return 'invalid'; end if;
  select u.email_confirmed_at into confirmed from auth.users u where lower(u.email) = e limit 1;
  if not found then return 'none'; end if;
  return case when confirmed is null then 'unconfirmed' else 'confirmed' end;
end;
$$;
revoke all on function public.fco_gmail_status(text) from public;
grant execute on function public.fco_gmail_status(text) to anon, authenticated;

create or replace function public.fco_signup_prepare(p_name text, p_email text, p_password text default null) returns text
language plpgsql volatile security definer set search_path = '' as $$
declare
  problem text := public.fco_name_problem(p_name);
  mail text := public.fco_gmail_normalize(p_email);
  holder record;
begin
  if problem is not null then return problem; end if;
  -- Cùng khoá với fco_rename / fco_signup_name_guard.
  perform pg_advisory_xact_lock(hashtext('fco_rename'));
  for holder in
    select u.id, u.email, u.email_confirmed_at, u.last_sign_in_at, u.created_at, u.encrypted_password
    from public.fco_display_names d join auth.users u on u.id = d.user_id
    where d.name_key = public.fco_name_key(p_name) and lower(coalesce(u.email, '')) <> mail
  loop
    if holder.email_confirmed_at is not null or holder.last_sign_in_at is not null
       or lower(split_part(coalesce(holder.email, ''), '@', 2)) <> 'gmail.com'
       or exists (select 1 from public.fco_game_saves s where s.user_id = holder.id) then
      return 'FCO_NAME_TAKEN';
    end if;
    if holder.created_at < now() - interval '24 hours'
       or (coalesce(p_password, '') <> '' and holder.encrypted_password is not null
           and holder.encrypted_password = extensions.crypt(p_password, holder.encrypted_password)) then
      delete from auth.users where id = holder.id;  -- tên HLV (fco_display_names) xoá theo
    else
      return 'FCO_NAME_PENDING';
    end if;
  end loop;
  return 'ok';
end;
$$;
revoke all on function public.fco_signup_prepare(text, text, text) from public;
grant execute on function public.fco_signup_prepare(text, text, text) to anon, authenticated;

commit;
