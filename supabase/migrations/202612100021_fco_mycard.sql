begin;

-- Sự kiện "Tạo thẻ cầu thủ của bạn" (người dùng 2026-12-10). Thẻ do admin dựng tay; máy chủ chỉ giữ tiến độ nạp và sổ vé đã dùng.
--   · Vé thường: nạp tích luỹ (sổ cái fco_fc_ledger lý do 'admin', như ô "Đã nạp" / Royal) TRONG ĐỢT [starts_at, ends_at) đạt 10.000 FC
--     → tạo thẻ OVR (+1) tối đa 130; mỗi 10.000 FC thêm +2 OVR, tối đa 136 (40.000 FC). Một vé / người, OVR theo mức đã đạt.
--   · Vé vạn năng: hạng Luxury trở lên (Luxury / Royal / Supreme, fco_account_tier) — không giới hạn OVR. Một vé / người, độc lập với vé thường.
--   · Khung thời gian (bài học 2026-11-20: quà theo tổng tích luỹ phải có khung giờ): mặc định từ 00:00 10/12/2026 giờ VN, chưa có giờ kết thúc.
--   · Admin xác nhận đã tạo thẻ → đánh dấu vé đã dùng (fco_mycard_uses), người chơi thấy trạng thái trên trang sự kiện.

create table if not exists public.fco_mycard_event (
  id smallint primary key default 1 check (id = 1),
  starts_at timestamptz not null,
  ends_at timestamptz
);
insert into public.fco_mycard_event (id, starts_at) values (1, '2026-12-10 00:00:00+07') on conflict (id) do nothing;

create table if not exists public.fco_mycard_uses (
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('normal', 'universal')),
  ovr integer check (ovr between 1 and 200),
  note text not null default '' check (char_length(note) <= 200),
  used_at timestamptz not null default now(),
  used_by uuid,
  primary key (user_id, kind)
);

alter table public.fco_mycard_event enable row level security;
alter table public.fco_mycard_uses enable row level security;
revoke all on public.fco_mycard_event, public.fco_mycard_uses from anon, authenticated;

-- FC nạp thật trong đợt (cộng trừ cả thu hồi nạp, như Royal).
create or replace function public.fco_mycard_fc(p_uid uuid) returns bigint language sql stable security definer set search_path = '' as $$
  select greatest(0, coalesce(sum(l.delta), 0))::bigint
  from public.fco_fc_ledger l, public.fco_mycard_event e
  where e.id = 1 and l.user_id = p_uid and l.reason = 'admin' and l.created_at >= e.starts_at and (e.ends_at is null or l.created_at < e.ends_at)
$$;
-- OVR tối đa của vé thường: < 10.000 FC → null (chưa có vé); 10k → 130, 20k → 132, 30k → 134, ≥ 40k → 136.
create or replace function public.fco_mycard_max_ovr(p_fc bigint) returns integer language sql immutable set search_path = '' as $$
  select case when coalesce(p_fc, 0) < 10000 then null else least(136, 130 + 2 * (p_fc / 10000 - 1))::integer end
$$;
create or replace function public.fco_mycard_universal(p_uid uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select public.fco_account_tier(p_uid) in ('luxury', 'royal', 'supreme')
$$;
revoke all on function public.fco_mycard_fc(uuid), public.fco_mycard_max_ovr(bigint), public.fco_mycard_universal(uuid) from public, anon, authenticated;

create or replace function public.fco_mycard_row(p_uid uuid) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'fc', f.fc, 'maxOvr', public.fco_mycard_max_ovr(f.fc), 'tier', public.fco_account_tier(p_uid), 'universal', public.fco_mycard_universal(p_uid),
    'normalUsed', (select jsonb_build_object('ovr', u.ovr, 'at', floor(extract(epoch from u.used_at) * 1000)::bigint) from public.fco_mycard_uses u where u.user_id = p_uid and u.kind = 'normal'),
    'universalUsed', (select jsonb_build_object('ovr', u.ovr, 'at', floor(extract(epoch from u.used_at) * 1000)::bigint) from public.fco_mycard_uses u where u.user_id = p_uid and u.kind = 'universal'))
  from (select public.fco_mycard_fc(p_uid) as fc) f
$$;
revoke all on function public.fco_mycard_row(uuid) from public, anon, authenticated;

-- Trang sự kiện của người chơi.
create or replace function public.fco_mycard_me() returns jsonb language plpgsql security definer set search_path = '' as $$
declare uid uuid := public.fco_require_user(); e public.fco_mycard_event;
begin
  select * into e from public.fco_mycard_event where id = 1;
  return public.fco_mycard_row(uid) || jsonb_build_object(
    'startsAt', floor(extract(epoch from e.starts_at) * 1000)::bigint,
    'endsAt', case when e.ends_at is null then null else floor(extract(epoch from e.ends_at) * 1000)::bigint end);
end;
$$;
revoke all on function public.fco_mycard_me() from public, anon;
grant execute on function public.fco_mycard_me() to authenticated;

-- Admin: người chơi có vé (đã nạp ≥ 10.000 FC trong đợt hoặc Luxury trở lên) + ai đã dùng vé.
create or replace function public.fco_admin_mycard_list() returns jsonb language plpgsql security definer set search_path = '' as $$
declare e public.fco_mycard_event;
begin
  perform public.fco_require_admin();
  select * into e from public.fco_mycard_event where id = 1;
  return jsonb_build_object(
    'startsAt', floor(extract(epoch from e.starts_at) * 1000)::bigint,
    'endsAt', case when e.ends_at is null then null else floor(extract(epoch from e.ends_at) * 1000)::bigint end,
    'players', coalesce((select jsonb_agg(r.row || jsonb_build_object('id', r.id, 'name', r.name) order by (r.row ->> 'fc')::bigint desc, r.name)
      from (select u.id, coalesce(public.fco_login_name(u.email), u.email) as name, public.fco_mycard_row(u.id) as row
            from auth.users u
            where public.fco_mycard_fc(u.id) >= 10000 or public.fco_mycard_universal(u.id)
               or exists (select 1 from public.fco_mycard_uses m where m.user_id = u.id)) r), '[]'::jsonb));
end;
$$;

-- Admin đánh dấu vé đã dùng (p_used = true, kèm OVR thẻ đã tạo + ghi chú) hoặc trả lại vé (p_used = false).
create or replace function public.fco_admin_mycard_use(p_user uuid, p_kind text, p_used boolean, p_ovr integer default null, p_note text default '')
returns jsonb language plpgsql security definer set search_path = '' as $$
declare admin_id uuid := public.fco_require_admin(); r jsonb;
begin
  if p_kind not in ('normal', 'universal') or p_used is null then raise exception 'Invalid option' using errcode = '22023'; end if;
  if not exists (select 1 from auth.users where id = p_user) then raise exception 'FCO_USER_NOT_FOUND' using errcode = 'P0001'; end if;
  if char_length(coalesce(p_note, '')) > 200 then raise exception 'FCO_BAD_NOTE' using errcode = '22023'; end if;
  if not p_used then
    delete from public.fco_mycard_uses where user_id = p_user and kind = p_kind;
    return public.fco_admin_mycard_list();
  end if;
  r := public.fco_mycard_row(p_user);
  if p_kind = 'normal' and (r ->> 'maxOvr') is null then raise exception 'FCO_MYCARD_NO_TICKET' using errcode = 'P0001'; end if;
  if p_kind = 'universal' and not (r ->> 'universal')::boolean then raise exception 'FCO_MYCARD_NO_TICKET' using errcode = 'P0001'; end if;
  if p_kind = 'normal' and p_ovr is not null and p_ovr > (r ->> 'maxOvr')::integer then raise exception 'FCO_MYCARD_OVR' using errcode = '22023'; end if;
  insert into public.fco_mycard_uses (user_id, kind, ovr, note, used_by) values (p_user, p_kind, p_ovr, coalesce(trim(p_note), ''), admin_id)
  on conflict (user_id, kind) do update set ovr = excluded.ovr, note = excluded.note, used_at = now(), used_by = excluded.used_by;
  return public.fco_admin_mycard_list();
end;
$$;

-- Admin đổi khung giờ đợt (ends_at null = chưa kết thúc).
create or replace function public.fco_admin_mycard_event(p_starts timestamptz, p_ends timestamptz default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  perform public.fco_require_admin();
  if p_starts is null or (p_ends is not null and p_ends <= p_starts) then raise exception 'Invalid option' using errcode = '22023'; end if;
  update public.fco_mycard_event set starts_at = p_starts, ends_at = p_ends where id = 1;
  return public.fco_admin_mycard_list();
end;
$$;

revoke all on function public.fco_admin_mycard_list(), public.fco_admin_mycard_use(uuid, text, boolean, integer, text), public.fco_admin_mycard_event(timestamptz, timestamptz) from public, anon;
grant execute on function public.fco_admin_mycard_list(), public.fco_admin_mycard_use(uuid, text, boolean, integer, text), public.fco_admin_mycard_event(timestamptz, timestamptz) to authenticated;

notify pgrst, 'reload schema';

commit;
