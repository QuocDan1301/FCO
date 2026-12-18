-- Tuyển chọn siêu sao: bấm hộp mốc để nhận lượt Vòng quay đặc biệt (người dùng 2026-12-18 "làm bấm để nhận lượt quay ở hộp mốc", theo ảnh mẫu "CLICK ĐỂ NHẬN").
-- Trước đây (202612180005_fco_tcss.sql) lượt quay tự cộng theo số lượt trả phí (fco_tcss_wheel_earned). Nay:
--   · Mốc g (1..10) mở khi đủ g × 5 lượt trả phí; người chơi bấm hộp để nhận 1 lượt quay (mốc 10 = 50 lượt nhận thêm 1 → 2 lượt).
--   · Lượt quay có = lượt từ các mốc đã nhận − đã quay. Mốc đã nhận lưu ở fco_tcss_players.wheel_claimed.
--   · fco_tcss_view trả wheel = {earned (lượt từ mốc đã nhận), used, reached (số mốc đã mở), claimed (mốc đã nhận)}.
--   · Người đã quay trước bản này: coi như đã nhận đủ số mốc tương ứng lượt đã quay (không mất lượt).
begin;

alter table public.fco_tcss_players add column if not exists wheel_claimed integer[] not null default '{}';
update public.fco_tcss_players set wheel_claimed = array(select generate_series(1, least(wheel_used, 10)))
  where wheel_used > 0 and wheel_claimed = '{}';

-- Số lượt quay từ các mốc đã nhận.
create or replace function public.fco_tcss_wheel_spins(p_claimed integer[]) returns integer language sql immutable set search_path = '' as $$
  select coalesce(cardinality(p_claimed), 0)
       + case when (w->>'goals')::integer = any(coalesce(p_claimed, '{}')) then (w->>'bonus')::integer else 0 end
  from (select public.fco_tcss_rules()->'wheel' w) x
$$;
-- Số mốc đã mở theo lượt trả phí.
create or replace function public.fco_tcss_wheel_reached(p_paid integer) returns integer language sql immutable set search_path = '' as $$
  select least(p_paid / (w->>'every')::integer, (w->>'goals')::integer) from (select public.fco_tcss_rules()->'wheel' w) x
$$;

create or replace function public.fco_tcss_view(p_uid uuid) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'points', coalesce(s.points, 0), 'plays', coalesce(s.plays, 0), 'paidPlays', coalesce(s.paid_plays, 0), 'free', coalesce(s.free, 0),
    'cards', jsonb_build_object('chance', coalesce(s.card_chance, 0), 'luck', coalesce(s.card_luck, 0)),
    'badges', coalesce(s.badges, 0), 'draftOpened', coalesce(s.draft_count, 0),
    'ms', coalesce(s.ms, '{}'::jsonb), 'shop', to_jsonb(coalesce(s.shop, '{}'::integer[])),
    'roundAvail', greatest(0, (coalesce(s.points, 0) / (public.fco_tcss_data()->>'round')::integer)::integer - coalesce(s.round_used, 0)),
    'wheel', jsonb_build_object('earned', public.fco_tcss_wheel_spins(s.wheel_claimed), 'used', coalesce(s.wheel_used, 0),
      'reached', public.fco_tcss_wheel_reached(coalesce(s.paid_plays, 0)), 'claimed', to_jsonb(coalesce(s.wheel_claimed, '{}'::integer[]))),
    'mission', jsonb_build_object('accepted', s.mission_day is not distinct from public.fco_today(), 'done', s.free_day is not distinct from public.fco_today()),
    'pending', s.pending,
    'open', public.fco_tcss_open())
  from (select 1) one left join public.fco_tcss_players s on s.user_id = p_uid
$$;

-- Nhận lượt quay ở mốc p_goal (1..10); null = nhận mọi mốc đã mở mà chưa nhận.
create or replace function public.fco_tcss_wheel_claim(p_goal integer default null) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare uid uuid := public.fco_require_user(); st public.fco_tcss_players; reached integer; goals integer[];
begin
  if not public.fco_tcss_open() then raise exception 'FCO_EVENT_CLOSED' using errcode = 'P0001'; end if;
  perform public.fco_wallet_lock(uid);
  perform public.fco_tcss_sync(uid);
  select * into st from public.fco_tcss_players where user_id = uid for update;
  reached := public.fco_tcss_wheel_reached(st.paid_plays);
  if p_goal is null then
    goals := array(select g from generate_series(1, reached) g where not g = any(st.wheel_claimed));
    if cardinality(goals) = 0 then raise exception 'FCO_TCSS_WHEEL_NONE' using errcode = 'P0001'; end if;
  else
    if p_goal < 1 or p_goal > (public.fco_tcss_rules()->'wheel'->>'goals')::integer then raise exception 'FCO_BAD_COUNT' using errcode = '22023'; end if;
    if p_goal > reached then raise exception 'FCO_TCSS_WHEEL_LOCKED' using errcode = 'P0001'; end if;
    if p_goal = any(st.wheel_claimed) then raise exception 'FCO_TCSS_WHEEL_CLAIMED' using errcode = 'P0001'; end if;
    goals := array[p_goal];
  end if;
  update public.fco_tcss_players set wheel_claimed = array(select distinct unnest(wheel_claimed || goals) order by 1), updated_at = now() where user_id = uid;
  return jsonb_build_object('goals', to_jsonb(goals), 'state', public.fco_tcss_view(uid));
end;
$$;

-- Quay: chỉ dùng lượt từ mốc đã nhận.
create or replace function public.fco_tcss_wheel(p_count integer) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  uid uuid := public.fco_require_user(); st public.fco_tcss_players; data jsonb := public.fco_tcss_data(); w integer[]; k integer; i integer;
  slots jsonb := '[]'; rewards jsonb := '[]'; save jsonb;
begin
  if p_count is null or p_count < 1 or p_count > 20 then raise exception 'FCO_BAD_COUNT' using errcode = '22023'; end if;
  perform public.fco_wallet_lock(uid);
  perform public.fco_tcss_sync(uid);
  select * into st from public.fco_tcss_players where user_id = uid for update;
  if public.fco_tcss_wheel_spins(st.wheel_claimed) - st.wheel_used < p_count then raise exception 'FCO_TCSS_NO_SPIN' using errcode = 'P0001'; end if;
  w := array(select value::integer from jsonb_array_elements_text(data->'giftWeights') with ordinality x(value, n) order by n);
  for i in 1 .. p_count loop
    k := public.fco_tcss_pick(w);
    slots := slots || to_jsonb(k);
    rewards := rewards || jsonb_build_array(data->'gifts'->k);
  end loop;
  update public.fco_tcss_players set wheel_used = wheel_used + p_count, updated_at = now() where user_id = uid;
  save := public.fco_tcss_give(uid, rewards, 'Tuyển chọn siêu sao · Vòng quay đặc biệt x ' || p_count, 'wheel', jsonb_build_object('slots', slots, 'rewards', rewards));
  return jsonb_build_object('slots', slots, 'rewards', rewards, 'save', save, 'state', public.fco_tcss_view(uid), 'wallet', public.fco_wallet_json(uid));
end;
$$;

revoke all on function public.fco_tcss_wheel_spins(integer[]), public.fco_tcss_wheel_reached(integer) from public, anon, authenticated;
revoke all on function public.fco_tcss_wheel_claim(integer) from public, anon;
grant execute on function public.fco_tcss_wheel_claim(integer) to authenticated;

commit;
