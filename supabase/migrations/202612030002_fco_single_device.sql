begin;

-- 1 tài khoản chỉ chơi trên 1 thiết bị cùng lúc (người dùng 2026-12-03).
-- Luật: phiên đăng nhập MỚI NHẤT của tài khoản là phiên được chơi. Đăng nhập trên máy khác → máy cũ bị out
--   (máy cũ muốn chơi lại thì đăng nhập lại, khi đó tới lượt máy kia bị out). Áp dụng cho mọi tài khoản, kể cả admin và acc phụ.
--   • Máy chủ tự chặn, không tin game: fco_require_account() (mọi hàm chơi đều đi qua, trực tiếp hoặc qua fco_require_user / fco_require_admin)
--     so phiên trong JWT (session_id) với auth.sessions — phiên đã bị xoá hoặc có phiên khác tạo sau thì báo FCO_OTHER_DEVICE.
--     Chỉ đọc theo chỉ mục user_id, không ghi, không khoá (bài học Disk IO 2026-11-14).
--   • fco_session_claim(): game gọi 1 lần sau khi đăng nhập / mở game — xoá các phiên cũ hơn để máy cũ không làm mới được token.
--   • fco_session_superseded(): game hỏi định kỳ (chỉ đọc) để máy cũ tự đăng xuất và hiện thông báo (src/session-guard.ts).
--   • Phiên đã bị xoá (admin khoá / đặt lại mật khẩu, xem 202611080008 và 202611110015) nay cũng bị chặn ngay, không phải chờ JWT hết hạn.
--   • Hai trình duyệt trên cùng một máy là hai phiên khác nhau → cũng tính là hai thiết bị. Nhiều tab cùng trình duyệt dùng chung một phiên.
--   • JWT không có session_id (service_role của GitHub Actions) thì bỏ qua.
--   • Khẩn cấp cần tắt: chạy
--       create or replace function public.fco_session_superseded() returns boolean language sql stable set search_path = '' as $f$ select false $f$;
--       create or replace function public.fco_session_claim() returns jsonb language sql set search_path = '' as $f$ select jsonb_build_object('ok', true, 'closed', 0) $f$;
-- Chạy lại được.

-- Phiên đang gọi có còn là phiên được chơi không. true = đã bị thay (phiên bị xoá, hoặc tài khoản có phiên tạo sau).
create or replace function public.fco_session_superseded() returns boolean
language plpgsql stable security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  sid uuid := nullif(auth.jwt() ->> 'session_id', '')::uuid;
  born timestamptz;
begin
  if uid is null or sid is null then return false; end if;
  select s.created_at into born from auth.sessions s where s.id = sid and s.user_id = uid;
  if not found then return true; end if;
  -- Trùng thời điểm tạo (gần như không xảy ra) thì phiên có id lớn hơn thắng để luôn có đúng một phiên được chơi.
  return exists (select 1 from auth.sessions s where s.user_id = uid and s.id <> sid
    and (s.created_at > born or (s.created_at = born and s.id > sid)));
end;
$$;

-- Như 202611080011, thêm chặn phiên đã bị thay bởi lần đăng nhập trên thiết bị khác.
create or replace function public.fco_require_account() returns uuid language plpgsql stable set search_path = '' as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'Authentication required' using errcode = '42501'; end if;
  if exists (select 1 from auth.users where id = uid and banned_until > now()) then raise exception 'FCO_ACCOUNT_LOCKED' using errcode = '42501'; end if;
  if public.fco_session_superseded() then raise exception 'FCO_OTHER_DEVICE' using errcode = '42501'; end if;
  return uid;
end;
$$;

-- Game gọi sau khi đăng nhập / mở game: phiên này là mới nhất thì xoá các phiên cũ của tài khoản (kéo theo refresh token của chúng).
create or replace function public.fco_session_claim() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  sid uuid := nullif(auth.jwt() ->> 'session_id', '')::uuid;
  closed integer := 0;
begin
  if uid is null then raise exception 'Authentication required' using errcode = '42501'; end if;
  if sid is null then return jsonb_build_object('ok', true, 'closed', 0); end if;
  if public.fco_session_superseded() then raise exception 'FCO_OTHER_DEVICE' using errcode = '42501'; end if;
  delete from auth.sessions where user_id = uid and id <> sid;
  get diagnostics closed = row_count;
  return jsonb_build_object('ok', true, 'closed', closed);
end;
$$;

revoke all on function public.fco_session_superseded(), public.fco_session_claim() from public, anon;
grant execute on function public.fco_session_superseded(), public.fco_session_claim() to authenticated;

commit;
