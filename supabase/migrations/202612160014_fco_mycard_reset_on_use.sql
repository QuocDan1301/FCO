begin;

-- Sự kiện "Tạo thẻ cầu thủ của bạn" (202612100021): người dùng 2026-12-16 — admin bấm "Đã tạo thẻ" (vé thường) thì thanh tích luỹ của người
-- chơi đó về 0 ngay, FC nạp SAU lúc đó bắt đầu mốc mới (10k → vé OVR 130 … 40k → 136) để tạo thẻ tiếp theo.
--   · fco_mycard_resets: mốc reset riêng từng người (reset_at) + mốc trước đó (prev_reset_at) để "Trả lại vé" khôi phục đúng tiến độ cũ.
--   · fco_mycard_fc tính nạp từ max(đầu đợt, reset_at).
--   · fco_mycard_uses giữ lần dùng gần nhất (như cũ); có vé mới thì trang sự kiện / admin hiện vé mới, lần dùng trước hiện kèm.
--   · Người đã dùng vé thường trước migration này: mốc reset = lúc dùng (FC nạp sau đó đã thành mốc mới).
--   · Vé vạn năng (Luxury trở lên) không theo mốc nạp nên không đổi.

create table if not exists public.fco_mycard_resets (
  user_id uuid primary key references auth.users(id) on delete cascade,
  reset_at timestamptz not null,
  prev_reset_at timestamptz
);
alter table public.fco_mycard_resets enable row level security;
revoke all on public.fco_mycard_resets from anon, authenticated;

insert into public.fco_mycard_resets (user_id, reset_at)
select user_id, used_at from public.fco_mycard_uses where kind = 'normal'
on conflict (user_id) do nothing;

create or replace function public.fco_mycard_fc(p_uid uuid) returns bigint language sql stable security definer set search_path = '' as $$
  select greatest(0, coalesce(sum(l.delta), 0))::bigint
  from public.fco_fc_ledger l
  join public.fco_mycard_event e on e.id = 1
  left join public.fco_mycard_resets r on r.user_id = p_uid
  where l.user_id = p_uid and l.reason = 'admin'
    and l.created_at >= greatest(e.starts_at, coalesce(r.reset_at, e.starts_at))
    and (e.ends_at is null or l.created_at < e.ends_at)
$$;
revoke all on function public.fco_mycard_fc(uuid) from public, anon, authenticated;

-- Thêm resetAt (ms, null = chưa reset) để trang sự kiện ghi "tính nạp từ".
create or replace function public.fco_mycard_row(p_uid uuid) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'fc', f.fc, 'maxOvr', public.fco_mycard_max_ovr(f.fc), 'tier', public.fco_account_tier(p_uid), 'universal', public.fco_mycard_universal(p_uid),
    'resetAt', (select floor(extract(epoch from r.reset_at) * 1000)::bigint from public.fco_mycard_resets r where r.user_id = p_uid),
    'normalUsed', (select jsonb_build_object('ovr', u.ovr, 'at', floor(extract(epoch from u.used_at) * 1000)::bigint) from public.fco_mycard_uses u where u.user_id = p_uid and u.kind = 'normal'),
    'universalUsed', (select jsonb_build_object('ovr', u.ovr, 'at', floor(extract(epoch from u.used_at) * 1000)::bigint) from public.fco_mycard_uses u where u.user_id = p_uid and u.kind = 'universal'))
  from (select public.fco_mycard_fc(p_uid) as fc) f
$$;
revoke all on function public.fco_mycard_row(uuid) from public, anon, authenticated;

create or replace function public.fco_admin_mycard_use(p_user uuid, p_kind text, p_used boolean, p_ovr integer default null, p_note text default '')
returns jsonb language plpgsql security definer set search_path = '' as $$
declare admin_id uuid := public.fco_require_admin(); r jsonb; old public.fco_mycard_resets;
begin
  if p_kind not in ('normal', 'universal') or p_used is null then raise exception 'Invalid option' using errcode = '22023'; end if;
  if not exists (select 1 from auth.users where id = p_user) then raise exception 'FCO_USER_NOT_FOUND' using errcode = 'P0001'; end if;
  if char_length(coalesce(p_note, '')) > 200 then raise exception 'FCO_BAD_NOTE' using errcode = '22023'; end if;
  select * into old from public.fco_mycard_resets where user_id = p_user for update;
  if not p_used then
    delete from public.fco_mycard_uses where user_id = p_user and kind = p_kind;
    -- Trả lại vé thường: thanh tích luỹ về như trước lần bấm "Đã tạo thẻ" gần nhất.
    if p_kind = 'normal' and old.user_id is not null then
      if old.prev_reset_at is null then delete from public.fco_mycard_resets where user_id = p_user;
      else update public.fco_mycard_resets set reset_at = old.prev_reset_at, prev_reset_at = null where user_id = p_user; end if;
    end if;
    return public.fco_admin_mycard_list();
  end if;
  r := public.fco_mycard_row(p_user);
  if p_kind = 'normal' and (r ->> 'maxOvr') is null then raise exception 'FCO_MYCARD_NO_TICKET' using errcode = 'P0001'; end if;
  if p_kind = 'universal' and not (r ->> 'universal')::boolean then raise exception 'FCO_MYCARD_NO_TICKET' using errcode = 'P0001'; end if;
  if p_kind = 'normal' and p_ovr is not null and p_ovr > (r ->> 'maxOvr')::integer then raise exception 'FCO_MYCARD_OVR' using errcode = '22023'; end if;
  insert into public.fco_mycard_uses (user_id, kind, ovr, note, used_by) values (p_user, p_kind, p_ovr, coalesce(trim(p_note), ''), admin_id)
  on conflict (user_id, kind) do update set ovr = excluded.ovr, note = excluded.note, used_at = now(), used_by = excluded.used_by;
  -- Vé thường đã dùng: bắt đầu mốc nạp mới từ bây giờ.
  if p_kind = 'normal' then
    insert into public.fco_mycard_resets (user_id, reset_at, prev_reset_at) values (p_user, now(), null)
    on conflict (user_id) do update set prev_reset_at = public.fco_mycard_resets.reset_at, reset_at = excluded.reset_at;
  end if;
  return public.fco_admin_mycard_list();
end;
$$;

revoke all on function public.fco_admin_mycard_use(uuid, text, boolean, integer, text) from public, anon;
grant execute on function public.fco_admin_mycard_use(uuid, text, boolean, integer, text) to authenticated;

notify pgrst, 'reload schema';

commit;