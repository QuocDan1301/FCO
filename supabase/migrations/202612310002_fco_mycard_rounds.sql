begin;

-- Sự kiện "Tạo thẻ cầu thủ của bạn" (người dùng 2026-12-31 "những người đã nạp vượt mốc tạo thẻ đặc biệt thì sẽ sang 1 vòng khác"):
--   · Mỗi 40.000 FC nạp là xong một vòng và giữ 1 vé OVR tối đa 136; phần nạp vượt tính tiếp vào vòng sau (10.000 → 130 … 40.000 → 136).
--     Vd. nạp 55.000 FC = 1 vé 136 + vòng 2 đang có 15.000 FC (vé 130).
--   · Admin bấm "Đã tạo thẻ": đang có từ 40.000 FC trở lên thì chỉ trừ 40.000 FC, phần dư giữ nguyên (trước đây về 0, mất phần dư).
--     Chưa đủ 40.000 FC thì như cũ: thanh về 0, nạp tiếp tính vòng mới.
--   · "Trả lại vé" khôi phục đúng số FC trước lần bấm gần nhất. Bấm hai lần liền trong 10 giây thì lần sau bị chặn (tránh trừ nhầm hai vé).
--   · FC dư đã mất ở những lần bấm TRƯỚC file này không tự cộng lại.
-- Vé vạn năng không đổi. Chạy sau 202612260017_fco_mycard_universal_136.sql (chạy lại 202612160014 / 202612250003 / 202612250004 thì chạy lại file này).
-- Chạy lại được. Không cần Đồng bộ dữ liệu.

do $$ begin
  if not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'fco_mycard_requests' and column_name = 'club') then raise exception 'Chạy 202612250004_fco_mycard_team_color.sql trước.'; end if;
end $$;

-- reset_at: thanh tính nạp từ lúc này (null = từ đầu đợt). used_fc: FC đã trừ cho các vòng đủ 40.000 kể từ reset_at. cards: số thẻ đã tạo bằng vé thường.
-- card_at: lần bấm "Đã tạo thẻ" gần nhất; trước giờ bắt đầu đợt thì used_fc và cards không còn tính (đợt mới bắt đầu lại từ vòng 1).
alter table public.fco_mycard_resets alter column reset_at drop not null;
alter table public.fco_mycard_resets add column if not exists used_fc bigint not null default 0 check (used_fc >= 0);
alter table public.fco_mycard_resets add column if not exists cards integer not null default 0 check (cards >= 0);
alter table public.fco_mycard_resets add column if not exists card_at timestamptz;
alter table public.fco_mycard_resets add column if not exists prev_used_fc bigint not null default 0;
alter table public.fco_mycard_resets add column if not exists prev_cards integer not null default 0;
alter table public.fco_mycard_resets add column if not exists prev_card_at timestamptz;

-- Người đã tạo thẻ trước file này: đếm số thẻ để ghi đúng vòng đang nạp.
with c as (
  select r.user_id, greatest(1 + (r.prev_reset_at is not null)::integer, (select count(*) from public.fco_mycard_requests q where q.user_id = r.user_id and q.kind = 'normal' and q.status = 'done'))::integer as n
  from public.fco_mycard_resets r where r.card_at is null and r.reset_at is not null)
update public.fco_mycard_resets r set cards = c.n, card_at = r.reset_at, prev_cards = c.n - 1, prev_card_at = r.prev_reset_at from c where r.user_id = c.user_id;

create or replace function public.fco_mycard_round_fc() returns bigint language sql immutable set search_path = '' as $$ select 40000::bigint $$;
revoke all on function public.fco_mycard_round_fc() from public, anon, authenticated;

-- FC còn dùng được = nạp trong đợt (từ lần về 0 gần nhất) − FC đã trừ cho các vòng đã tạo thẻ.
create or replace function public.fco_mycard_fc(p_uid uuid) returns bigint language sql stable security definer set search_path = '' as $$
  select greatest(0, coalesce(sum(l.delta), 0) - coalesce((select r.used_fc from public.fco_mycard_resets r join public.fco_mycard_event e on e.id = 1 where r.user_id = p_uid and r.card_at >= e.starts_at), 0))::bigint
  from public.fco_fc_ledger l
  join public.fco_mycard_event e on e.id = 1
  left join public.fco_mycard_resets r on r.user_id = p_uid
  where l.user_id = p_uid and l.reason = 'admin'
    and l.created_at >= greatest(e.starts_at, coalesce(r.reset_at, e.starts_at))
    and (e.ends_at is null or l.created_at < e.ends_at)
$$;
revoke all on function public.fco_mycard_fc(uuid) from public, anon, authenticated;

-- Như 202612250004, thêm usedFc, cards và round (vòng đang nạp = số thẻ đã tạo + số vòng đã đủ chưa tạo thẻ + 1).
create or replace function public.fco_mycard_row(p_uid uuid) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'fc', f.fc, 'maxOvr', public.fco_mycard_max_ovr(f.fc), 'tier', public.fco_account_tier(p_uid), 'universal', public.fco_mycard_universal(p_uid),
    'requests', public.fco_mycard_requests_of(p_uid), 'teamColor', true,
    'round', coalesce(d.cards, 0) + f.fc / public.fco_mycard_round_fc() + 1, 'cards', coalesce(d.cards, 0), 'usedFc', coalesce(d.used_fc, 0),
    'resetAt', (select floor(extract(epoch from r.reset_at) * 1000)::bigint from public.fco_mycard_resets r where r.user_id = p_uid),
    'normalUsed', (select jsonb_build_object('ovr', u.ovr, 'at', floor(extract(epoch from u.used_at) * 1000)::bigint) from public.fco_mycard_uses u where u.user_id = p_uid and u.kind = 'normal'),
    'universalUsed', (select jsonb_build_object('ovr', u.ovr, 'at', floor(extract(epoch from u.used_at) * 1000)::bigint) from public.fco_mycard_uses u where u.user_id = p_uid and u.kind = 'universal'))
  from (select public.fco_mycard_fc(p_uid) as fc) f
  left join (select r.cards, r.used_fc from public.fco_mycard_resets r join public.fco_mycard_event e on e.id = 1 where r.user_id = p_uid and r.card_at >= e.starts_at) d on true
$$;
revoke all on function public.fco_mycard_row(uuid) from public, anon, authenticated;

-- Như 202612250003, vé thường trừ theo vòng.
create or replace function public.fco_admin_mycard_use(p_user uuid, p_kind text, p_used boolean, p_ovr integer default null, p_note text default '')
returns jsonb language plpgsql security definer set search_path = '' as $$
declare admin_id uuid := public.fco_require_admin(); r jsonb; old public.fco_mycard_resets; used timestamptz; full_round boolean;
begin
  if p_kind not in ('normal', 'universal') or p_used is null then raise exception 'Invalid option' using errcode = '22023'; end if;
  if not exists (select 1 from auth.users where id = p_user) then raise exception 'FCO_USER_NOT_FOUND' using errcode = 'P0001'; end if;
  if char_length(coalesce(p_note, '')) > 200 then raise exception 'FCO_BAD_NOTE' using errcode = '22023'; end if;
  perform pg_advisory_xact_lock(hashtextextended('fco_mycard:' || p_user::text, 0));
  select * into old from public.fco_mycard_resets where user_id = p_user for update;
  if not p_used then
    delete from public.fco_mycard_uses where user_id = p_user and kind = p_kind returning used_at into used;
    -- Trả lại vé thường: số FC về như trước lần bấm "Đã tạo thẻ" gần nhất.
    if p_kind = 'normal' and used is not null then
      update public.fco_mycard_resets set reset_at = prev_reset_at, used_fc = prev_used_fc, cards = prev_cards, card_at = prev_card_at,
        prev_reset_at = null, prev_used_fc = 0, prev_cards = 0, prev_card_at = null where user_id = p_user;
    end if;
    -- Mở lại thông tin đã đóng cùng lúc với lần tạo thẻ vừa trả (nếu người chơi chưa gửi thông tin mới).
    update public.fco_mycard_requests set status = 'pending', closed_at = null, closed_by = null
      where id = (select max(q.id) from public.fco_mycard_requests q where q.user_id = p_user and q.kind = p_kind)
        and status = 'done' and closed_at = used;
    return public.fco_admin_mycard_list();
  end if;
  r := public.fco_mycard_row(p_user);
  if p_kind = 'normal' and (r ->> 'maxOvr') is null then raise exception 'FCO_MYCARD_NO_TICKET' using errcode = 'P0001'; end if;
  if p_kind = 'universal' and not (r ->> 'universal')::boolean then raise exception 'FCO_MYCARD_NO_TICKET' using errcode = 'P0001'; end if;
  if p_kind = 'normal' and p_ovr is not null and p_ovr > (r ->> 'maxOvr')::integer then raise exception 'FCO_MYCARD_OVR' using errcode = '22023'; end if;
  if p_kind = 'normal' and old.card_at > now() - interval '10 seconds' then raise exception 'FCO_MYCARD_TOO_FAST' using errcode = 'P0001'; end if;
  insert into public.fco_mycard_uses (user_id, kind, ovr, note, used_by) values (p_user, p_kind, p_ovr, coalesce(trim(p_note), ''), admin_id)
  on conflict (user_id, kind) do update set ovr = excluded.ovr, note = excluded.note, used_at = now(), used_by = excluded.used_by;
  if p_kind = 'normal' then
    -- Đủ một vòng: trừ đúng 40.000 FC, giữ phần dư. Chưa đủ: thanh về 0, tính nạp lại từ bây giờ.
    full_round := (r ->> 'fc')::bigint >= public.fco_mycard_round_fc();
    insert into public.fco_mycard_resets as t (user_id, reset_at, used_fc, cards, card_at)
      values (p_user, case when full_round then old.reset_at else now() end, case when full_round then (r ->> 'usedFc')::bigint + public.fco_mycard_round_fc() else 0 end, (r ->> 'cards')::integer + 1, now())
    on conflict (user_id) do update set prev_reset_at = t.reset_at, prev_used_fc = t.used_fc, prev_cards = t.cards, prev_card_at = t.card_at,
      reset_at = excluded.reset_at, used_fc = excluded.used_fc, cards = excluded.cards, card_at = excluded.card_at;
  end if;
  update public.fco_mycard_requests set status = 'done', reason = '', closed_at = now(), closed_by = admin_id where user_id = p_user and kind = p_kind and status <> 'done';
  return public.fco_admin_mycard_list();
end;
$$;
revoke all on function public.fco_admin_mycard_use(uuid, text, boolean, integer, text) from public, anon;
grant execute on function public.fco_admin_mycard_use(uuid, text, boolean, integer, text) to authenticated;

notify pgrst, 'reload schema';

commit;

-- Kết quả (chỉ đọc): phải là true.
select to_regprocedure('public.fco_mycard_round_fc()') is not null and pg_get_functiondef('public.fco_mycard_row(uuid)'::regprocedure) like '%''round''%' as "nạp vượt mốc sang vòng mới";
