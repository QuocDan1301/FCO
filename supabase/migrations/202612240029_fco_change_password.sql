begin;

-- ĐỔI MẬT KHẨU TRONG CÀI ĐẶT (người dùng 2026-12-24: "Có, thêm nút Đổi mật khẩu vào Cài đặt"). Chạy lại được.
--   · fco_change_password(mật khẩu hiện tại, mật khẩu mới): chỉ đổi mật khẩu của CHÍNH tài khoản đang đăng nhập, phải nhập đúng mật khẩu hiện tại.
--   · Tài khoản admin: phiên phải qua mã Google Authenticator (aal2, như 202612020002) và mật khẩu mới từ 12 ký tự; người chơi từ 8 ký tự; tối đa 72 byte (giới hạn bcrypt).
--   · Nhập sai mật khẩu hiện tại 5 lần thì khoá việc đổi 15 phút (fco_password_tries), chống dò mật khẩu trên máy đang mở sẵn.
--   · Đổi xong: phiên đang dùng ở lại, mọi phiên khác bị đăng xuất. Mã Google Authenticator và mật khẩu cấp 2 giữ nguyên.
--   · Trả về {ok, reason, left, wait} thay vì raise: raise sẽ hoàn tác cả bộ đếm lần sai. Mật khẩu không được ghi ở đâu, chỉ lưu mã băm bcrypt.

create table if not exists public.fco_password_tries (
  user_id uuid primary key references auth.users(id) on delete cascade,
  fails integer not null default 0,
  since timestamptz not null default now()
);
alter table public.fco_password_tries enable row level security;
revoke all on public.fco_password_tries from public, anon, authenticated;

create or replace function public.fco_change_password(p_old text, p_new text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  uid uuid := public.fco_require_account();
  sid uuid := nullif(auth.jwt() ->> 'session_id', '')::uuid;
  is_admin boolean := exists (select 1 from public.fco_admins where user_id = uid);
  t public.fco_password_tries; hash text; closed integer := 0;
begin
  if is_admin and coalesce(auth.jwt() ->> 'aal', 'aal1') <> 'aal2' then return jsonb_build_object('ok', false, 'reason', 'mfa'); end if;
  if p_new is null or char_length(p_new) < (case when is_admin then 12 else 8 end) then return jsonb_build_object('ok', false, 'reason', 'short'); end if;
  if octet_length(p_new) > 72 then return jsonb_build_object('ok', false, 'reason', 'long'); end if;
  -- Khoá dòng đếm trước khi so mật khẩu: gửi nhiều lệnh cùng lúc vẫn xếp hàng qua bộ đếm.
  insert into public.fco_password_tries (user_id) values (uid) on conflict (user_id) do nothing;
  select * into t from public.fco_password_tries where user_id = uid for update;
  if t.since < now() - interval '15 minutes' then
    update public.fco_password_tries set fails = 0, since = now() where user_id = uid returning * into t;
  end if;
  if t.fails >= 5 then
    return jsonb_build_object('ok', false, 'reason', 'wait', 'wait', greatest(1, ceil(extract(epoch from t.since + interval '15 minutes' - now()) / 60))::integer);
  end if;
  select encrypted_password into hash from auth.users where id = uid;
  if coalesce(hash, '') = '' or p_old is null or extensions.crypt(p_old, hash) is distinct from hash then
    update public.fco_password_tries set fails = fails + 1, since = case when fails = 0 then now() else since end where user_id = uid returning * into t;
    return jsonb_build_object('ok', false, 'reason', 'wrong', 'left', 5 - t.fails);
  end if;
  if p_new = p_old then return jsonb_build_object('ok', false, 'reason', 'same'); end if;
  update auth.users set encrypted_password = extensions.crypt(p_new, extensions.gen_salt('bf', 10)), updated_at = now() where id = uid;
  delete from public.fco_password_tries where user_id = uid;
  -- Xoá phiên kéo theo refresh token của phiên đó (như fco_session_claim). JWT không có session_id thì không biết phiên nào đang dùng → giữ nguyên.
  if sid is not null then
    delete from auth.sessions where user_id = uid and id <> sid;
    get diagnostics closed = row_count;
  end if;
  return jsonb_build_object('ok', true, 'closed', closed);
end;
$$;
revoke all on function public.fco_change_password(text, text) from public, anon;
grant execute on function public.fco_change_password(text, text) to authenticated;

notify pgrst, 'reload schema';

commit;
