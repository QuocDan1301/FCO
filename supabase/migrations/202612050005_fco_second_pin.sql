-- Mật khẩu cấp 2 (người dùng 2026-12-05: "sau khi nhấn đăng nhập hiện intro rồi bảng nhập mật khẩu cấp 2 gồm 4 số, nhập đúng mới vào game").
-- Máy chủ giữ mã băm bcrypt (không ai đọc được 4 số, kể cả admin), đếm lần sai: sai 5 lần liên tiếp khoá 15 phút.
--   fco_pin_status()         → {set, lockedUntil}: tài khoản đã có mật khẩu cấp 2 chưa (chưa có thì game bắt tạo).
--   fco_pin_set(p_pin)       → tạo lần đầu (4 chữ số); đã có thì FCO_PIN_EXISTS — đổi / quên phải nhờ admin xoá.
--   fco_pin_verify(p_pin)    → {ok} | {ok:false, left} | {ok:false, lockedUntil}.
--   fco_admin_pin_reset(uid) → admin xoá mật khẩu cấp 2 của một tài khoản (người chơi quên); lần đăng nhập sau người chơi tạo lại.
-- Chạy lại được.
begin;

create table if not exists public.fco_second_pins (
  user_id uuid primary key references auth.users(id) on delete cascade,
  pin_hash text not null,
  fails integer not null default 0,
  locked_until timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.fco_second_pins enable row level security;
revoke all on public.fco_second_pins from public, anon, authenticated;

create or replace function public.fco_pin_status() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare uid uuid := public.fco_require_account(); r public.fco_second_pins;
begin
  select * into r from public.fco_second_pins where user_id = uid;
  return jsonb_build_object('set', found,
    'lockedUntil', case when found and r.locked_until > now() then (extract(epoch from r.locked_until) * 1000)::bigint end);
end;
$$;

create or replace function public.fco_pin_set(p_pin text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare uid uuid := public.fco_require_account();
begin
  if coalesce(p_pin, '') !~ '^[0-9]{4}$' then raise exception 'FCO_PIN_FORMAT' using errcode = '22023'; end if;
  insert into public.fco_second_pins(user_id, pin_hash) values (uid, extensions.crypt(p_pin, extensions.gen_salt('bf', 8)))
  on conflict (user_id) do nothing;
  if not found then raise exception 'FCO_PIN_EXISTS' using errcode = 'P0001'; end if;
  return jsonb_build_object('ok', true);
end;
$$;

create or replace function public.fco_pin_verify(p_pin text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare uid uuid := public.fco_require_account(); r public.fco_second_pins;
begin
  select * into r from public.fco_second_pins where user_id = uid for update;
  if not found then raise exception 'FCO_PIN_NOT_SET' using errcode = 'P0001'; end if;
  if r.locked_until > now() then
    return jsonb_build_object('ok', false, 'lockedUntil', (extract(epoch from r.locked_until) * 1000)::bigint);
  end if;
  if coalesce(p_pin, '') ~ '^[0-9]{4}$' and r.pin_hash = extensions.crypt(p_pin, r.pin_hash) then
    update public.fco_second_pins set fails = 0, locked_until = null, updated_at = now() where user_id = uid;
    return jsonb_build_object('ok', true);
  end if;
  if r.fails + 1 >= 5 then
    update public.fco_second_pins set fails = 0, locked_until = now() + interval '15 minutes', updated_at = now() where user_id = uid
      returning * into r;
    return jsonb_build_object('ok', false, 'left', 0, 'lockedUntil', (extract(epoch from r.locked_until) * 1000)::bigint);
  end if;
  update public.fco_second_pins set fails = r.fails + 1, updated_at = now() where user_id = uid;
  return jsonb_build_object('ok', false, 'left', 5 - (r.fails + 1));
end;
$$;

create or replace function public.fco_admin_pin_reset(p_user uuid) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
begin
  perform public.fco_require_admin();
  delete from public.fco_second_pins where user_id = p_user;
  return jsonb_build_object('reset', found);
end;
$$;

revoke all on function public.fco_pin_status() from public, anon;
revoke all on function public.fco_pin_set(text) from public, anon;
revoke all on function public.fco_pin_verify(text) from public, anon;
revoke all on function public.fco_admin_pin_reset(uuid) from public, anon;
grant execute on function public.fco_pin_status() to authenticated;
grant execute on function public.fco_pin_set(text) to authenticated;
grant execute on function public.fco_pin_verify(text) to authenticated;
grant execute on function public.fco_admin_pin_reset(uuid) to authenticated;

commit;
