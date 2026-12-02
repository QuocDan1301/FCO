begin;

-- Thêm lớp bảo mật (người dùng 2026-12-02 "kiểm tra cho thật kĩ, tăng thêm các lớp bảo mật", sau vụ acc Admin bị đăng nhập trên máy lạ
-- và acc bán 5 thẻ EL cho Tokyo bị xoá sạch dấu vết). Chạy SAU 202612020002_fco_admin_mfa.sql. Chạy lại được.
--   1. Nhật ký thao tác admin (fco_admin_audit): mỗi lệnh admin ghi tên hàm, acc admin, IP, mức xác thực. Không khoá ngoại tới auth.users
--      để còn dấu vết cả khi acc bị xoá. Lệnh chỉ đọc chạy trong giao dịch chỉ đọc thì bỏ qua (không ghi được, không lỗi).
--   2. Nhật ký xoá tài khoản (fco_deleted_accounts): trigger TRƯỚC khi xoá auth.users chụp lại email, tên HLV, ai xoá (tự xoá / admin /
--      Dashboard), IP, FC, BP và toàn bộ thẻ — trước đây xoá acc là mất hết dấu vết.
--   3. Chuyển thẻ giữa acc chung thiết bị / IP (sổ nghi vấn, loại linked_trade): mỗi lần khớp lệnh chợ giữa hai acc từng dùng chung
--      thiết bị, hoặc chung IP (bỏ dải IP dùng chung của Cloudflare WARP / iCloud Private Relay), ghi cho cả người bán lẫn người mua.
--   4. Đặc quyền admin xem trước Cờ tỷ phú / Penalty đấu người (nhận quà thật) cũng cần mã 2 lớp (aal2).
--   5. fco_admin_security_log: game đọc 2 nhật ký trên ở Quản trị → Chống gian lận.

-- ===== 1. Nhật ký thao tác admin =====
create table if not exists public.fco_admin_audit (
  id bigserial primary key,
  admin_id uuid,
  admin_email text,
  fn text not null,
  aal text,
  ip text,
  at timestamptz not null default now()
);
create index if not exists fco_admin_audit_at on public.fco_admin_audit(at desc);
alter table public.fco_admin_audit enable row level security;
revoke all on public.fco_admin_audit from public, anon, authenticated;
revoke all on sequence public.fco_admin_audit_id_seq from public, anon, authenticated;

create or replace function public.fco_admin_audit_note(p_uid uuid) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare v_fn text := coalesce(substring(coalesce(current_query(), '') from 'fco_[a-z0-9_]+'), '?');
begin
  begin
    -- Cùng admin gọi cùng lệnh trong 1 phút (đồng bộ dữ liệu chia nhiều đợt, bảng tự làm mới) chỉ ghi một dòng.
    if exists (select 1 from public.fco_admin_audit where admin_id = p_uid and fn = v_fn and at > now() - interval '1 minute') then return; end if;
    insert into public.fco_admin_audit (admin_id, admin_email, fn, aal, ip)
      values (p_uid, (select email from auth.users where id = p_uid), v_fn, auth.jwt()->>'aal', public.fco_request_ip());
    delete from public.fco_admin_audit where at < now() - interval '180 days' and id % 50 = 0;
  exception when others then null; -- giao dịch chỉ đọc / lỗi ghi: không chặn lệnh admin
  end;
end;
$$;
revoke all on function public.fco_admin_audit_note(uuid) from public, anon, authenticated;

-- Như 202612020002 (bắt mã 2 lớp), thêm ghi nhật ký; đổi sang volatile để được ghi.
create or replace function public.fco_require_admin() returns uuid language plpgsql volatile security definer set search_path = '' as $$
declare uid uuid := public.fco_require_user();
begin
  if not exists (select 1 from public.fco_admins where user_id = uid) then raise exception 'FCO_ADMIN_ONLY' using errcode = '42501'; end if;
  if coalesce(auth.jwt()->>'aal', 'aal1') <> 'aal2' then raise exception 'FCO_ADMIN_MFA' using errcode = '42501'; end if;
  perform public.fco_admin_audit_note(uid);
  return uid;
end;
$$;

-- ===== 2. Nhật ký xoá tài khoản =====
create table if not exists public.fco_deleted_accounts (
  id bigserial primary key,
  user_id uuid not null,
  email text,
  name text,
  deleted_by uuid,
  by_email text,
  how text not null,
  ip text,
  aal text,
  fc bigint,
  bp bigint,
  cards integer,
  cards_data jsonb,
  created_at timestamptz,
  deleted_at timestamptz not null default now()
);
create index if not exists fco_deleted_accounts_at on public.fco_deleted_accounts(deleted_at desc);
create index if not exists fco_deleted_accounts_user on public.fco_deleted_accounts(user_id);
alter table public.fco_deleted_accounts enable row level security;
revoke all on public.fco_deleted_accounts from public, anon, authenticated;
revoke all on sequence public.fco_deleted_accounts_id_seq from public, anon, authenticated;

create or replace function public.fco_log_account_delete() returns trigger
language plpgsql security definer set search_path = '' as $$
declare actor uuid; s jsonb;
begin
  begin
    actor := auth.uid();
    select data into s from public.fco_game_saves where user_id = old.id;
    insert into public.fco_deleted_accounts (user_id, email, name, deleted_by, by_email, how, ip, aal, fc, bp, cards, cards_data, created_at)
    values (old.id, old.email, (select n.name from public.fco_display_names n where n.user_id = old.id), actor,
      (select u.email from auth.users u where u.id = actor),
      case when actor is null then 'Dashboard / hệ thống' when actor = old.id then 'Tự xoá' else 'Admin xoá' end,
      public.fco_request_ip(), auth.jwt()->>'aal',
      (select w.fc from public.fco_wallets w where w.user_id = old.id),
      case when jsonb_typeof(s->'balance') = 'number' then floor((s->>'balance')::numeric)::bigint end,
      case when jsonb_typeof(s->'cards') = 'array' then jsonb_array_length(s->'cards') end,
      s->'cards', old.created_at);
  exception when others then null; -- không bao giờ chặn việc xoá
  end;
  return old;
end;
$$;
revoke all on function public.fco_log_account_delete() from public, anon, authenticated;
drop trigger if exists fco_log_account_delete on auth.users;
create trigger fco_log_account_delete before delete on auth.users for each row execute function public.fco_log_account_delete();

-- ===== 3. Khớp lệnh chợ giữa acc chung thiết bị / IP =====
-- IP dùng chung của nhiều người lạ (Cloudflare WARP 104.28.x, iCloud Private Relay 172.224–172.239.x) không tính.
create or replace function public.fco_shared_ip(p_ip text) returns boolean language sql immutable set search_path = '' as $$
  select coalesce(p_ip, '') = '' or p_ip ~ '^104\.28\.' or p_ip ~ '^172\.(22[4-9]|23[0-9])\.'
$$;
revoke all on function public.fco_shared_ip(text) from public, anon, authenticated;

create or replace function public.fco_mkt_linked_check() returns trigger
language plpgsql security definer set search_path = '' as $$
declare how text; seller text; buyer text;
begin
  begin
    select case when d1.device = d2.device then 'device' else 'ip ' || d1.ip end into how
    from public.fco_devices d1 join public.fco_devices d2 on d2.user_id = new.counterparty
      and (d2.device = d1.device or (d1.ip = d2.ip and not public.fco_shared_ip(d1.ip)))
    where d1.user_id = new.user_id
    order by (d1.device = d2.device) desc limit 1;
    if how is not null then
      seller := (select public.fco_login_name(email) from auth.users where id = new.user_id);
      buyer := (select public.fco_login_name(email) from auth.users where id = new.counterparty);
      perform public.fco_flag(new.user_id, 'linked_trade', jsonb_build_object('side', 'sell', 'other', buyer, 'shared', how,
        'player', public.fco_mkt_label(new.player_id, new.level), 'price', new.fill_price));
      perform public.fco_flag(new.counterparty, 'linked_trade', jsonb_build_object('side', 'buy', 'other', seller, 'shared', how,
        'player', public.fco_mkt_label(new.player_id, new.level), 'price', new.fill_price));
    end if;
  exception when others then null; -- không bao giờ chặn khớp lệnh
  end;
  return new;
end;
$$;
revoke all on function public.fco_mkt_linked_check() from public, anon, authenticated;
drop trigger if exists fco_mkt_linked_check on public.fco_mkt_orders;
create trigger fco_mkt_linked_check after update of status on public.fco_mkt_orders for each row
  when (new.side = 'sell' and new.status = 'filled' and old.status is distinct from 'filled' and new.counterparty is not null)
  execute function public.fco_mkt_linked_check();

-- ===== 4. Đặc quyền admin xem trước sự kiện cần mã 2 lớp =====
create or replace function public.fco_ctp_open() returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce((select open from public.fco_ctp_state where id = 1), false)
      or (exists (select 1 from public.fco_admins a where a.user_id = auth.uid()) and coalesce(auth.jwt()->>'aal', '') = 'aal2')
$$;
create or replace function public.fco_pvp_allowed(p_uid uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select case when public.fco_pvp_is_open() then not public.fco_is_sub(p_uid)
    else (exists (select 1 from public.fco_admins a where a.user_id = p_uid) and coalesce(auth.jwt()->>'aal', '') = 'aal2') or public.fco_is_sub(p_uid) end
$$;

-- ===== 5. Game đọc nhật ký =====
create or replace function public.fco_admin_security_log(p_limit integer default 50) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare n integer := least(greatest(coalesce(p_limit, 50), 1), 300);
begin
  perform public.fco_require_admin();
  return jsonb_build_object(
    'deleted', coalesce((select jsonb_agg(jsonb_build_object('user', d.user_id, 'login', public.fco_login_name(d.email), 'name', d.name,
        'how', d.how, 'by', case when d.by_email is null then null else public.fco_login_name(d.by_email) end, 'ip', d.ip,
        'fc', d.fc, 'bp', d.bp, 'cards', d.cards, 'at', (extract(epoch from d.deleted_at) * 1000)::bigint) order by d.deleted_at desc)
      from (select * from public.fco_deleted_accounts order by deleted_at desc limit n) d), '[]'::jsonb),
    'actions', coalesce((select jsonb_agg(jsonb_build_object('admin', case when a.admin_email is null then null else public.fco_login_name(a.admin_email) end,
        'fn', a.fn, 'aal', a.aal, 'ip', a.ip, 'at', (extract(epoch from a.at) * 1000)::bigint) order by a.at desc)
      from (select * from public.fco_admin_audit order by at desc limit n) a), '[]'::jsonb));
end;
$$;
revoke all on function public.fco_admin_security_log(integer) from public, anon;
grant execute on function public.fco_admin_security_log(integer) to authenticated;

commit;