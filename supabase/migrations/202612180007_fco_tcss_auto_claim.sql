-- Sự kiện Tuyển chọn siêu sao: quà tích lũy các mốc ≤ 80 điểm (1, 10, 20, 40, 60, 80) TỰ NHẬN (người dùng 2026-12-18).
-- Sau mỗi lần cộng điểm (fco_tcss_settle: chơi thường + chọn bộ Thẻ cơ hội) và khi mở trang (fco_tcss_state, nhận nốt mốc đã đạt từ trước),
-- mọi lượt còn nhận được ở các mốc đó được trao ngay (bộ quà duy nhất, nhận nhiều lần cùng lúc thì nhân số lượng), ghi lịch sử 'accum' (auto: true).
-- Trả về 'auto': [{points, times, rewards}] để trang hiện quà vừa tự nhận. Chạy sau 202612180005_fco_tcss.sql + 202612180006_fco_tcss_wheel_claim.sql.

create or replace function public.fco_tcss_auto_claim(p_uid uuid) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare st public.fco_tcss_players; m jsonb; pts integer; avail integer; rewards jsonb; claims jsonb := '[]'; save jsonb; s jsonb;
begin
  select * into st from public.fco_tcss_players where user_id = p_uid for update;
  if not found then return jsonb_build_object('claims', claims, 'save', null); end if;
  for m in select x from jsonb_array_elements(public.fco_tcss_data()->'milestones') x where (x->>'points')::integer <= 80 order by (x->>'points')::integer loop
    pts := (m->>'points')::integer;
    avail := public.fco_tcss_ms_reach(st.points, pts, coalesce((m->>'once')::boolean, false), st.paid_plays) - coalesce((st.ms->>pts::text)::integer, 0);
    continue when avail < 1;
    rewards := (select jsonb_agg(public.fco_tcss_times(r, avail)) from jsonb_array_elements(m->'options'->0) r);
    st.ms := coalesce(st.ms, '{}'::jsonb) || jsonb_build_object(pts::text, coalesce((st.ms->>pts::text)::integer, 0) + avail);
    update public.fco_tcss_players set ms = st.ms, updated_at = now() where user_id = p_uid;
    s := public.fco_tcss_give(p_uid, rewards, 'Tuyển chọn siêu sao · Quà mốc ' || public.fco_inv_money(pts) || ' điểm (tự nhận)' || case when avail > 1 then ' x ' || avail else '' end,
      'accum', jsonb_build_object('points', pts, 'option', 0, 'times', avail, 'rewards', rewards, 'auto', true));
    if s is not null then save := s; end if;
    claims := claims || jsonb_build_array(jsonb_build_object('points', pts, 'times', avail, 'rewards', rewards));
  end loop;
  return jsonb_build_object('claims', claims, 'save', save);
end;
$$;
revoke all on function public.fco_tcss_auto_claim(uuid) from public, anon, authenticated;

create or replace function public.fco_tcss_settle(p_uid uuid, p_shots jsonb, p_contrib boolean, p_title text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  jr jsonb := public.fco_tcss_rules()->'jackpot'; j public.fco_jackpot; sub boolean := public.fco_is_sub(p_uid); st public.fco_tcss_players;
  s jsonb; out jsonb := '[]'; amount bigint; pts integer := 0; frees integer := 0; rewards jsonb := '[]';
  now_ms bigint := (extract(epoch from now()) * 1000)::bigint; save jsonb; keep bigint; auto jsonb;
begin
  select * into st from public.fco_tcss_players where user_id = p_uid for update;
  select * into j from public.fco_jackpot where id = 1 for update;
  for s in select x from jsonb_array_elements(p_shots) with ordinality e(x, n) order by n loop
    if p_contrib and not sub then j.pot := j.pot + (jr->>'potPerPlay')::bigint; end if;
    if s ? 'jackpot' and not sub then
      if s->>'jackpot' = 'special' then
        amount := j.pot; j.pot := (jr->>'reset')::bigint; st.jp_prev := st.jp_at; st.jp_at := now();
      else
        amount := floor(j.pot / 10); j.pot := greatest((jr->>'reset')::bigint, j.pot - amount); st.mini_prev := st.mini_at; st.mini_at := now();
      end if;
      s := s || jsonb_build_object('reward', jsonb_build_object('fc', amount, 'jackpot', s->>'jackpot'));
      j.feed := public.fco_jackpot_push(j.feed, jsonb_build_object('name', public.fco_public_name(p_uid), 'uid', p_uid, 'amount', amount, 'kind', s->>'jackpot', 'time', now_ms));
    end if;
    pts := pts + (s->>'points')::integer;
    if s->>'ball' = 'free' then frees := frees + 1; end if;
    rewards := rewards || jsonb_build_array(s->'reward');
    out := out || jsonb_build_array(s);
    insert into public.fco_tcss_log (user_id, kind, data) values (p_uid, 'got', s);
  end loop;
  update public.fco_jackpot set pot = j.pot, feed = j.feed where id = 1;
  perform public.fco_jackpot_tick();  -- bot săn quỹ SAU lượt của người chơi (bài học 202612130001)
  update public.fco_tcss_players set points = points + pts, free = free + frees, jp_at = st.jp_at, jp_prev = st.jp_prev,
    mini_at = st.mini_at, mini_prev = st.mini_prev, updated_at = now() where user_id = p_uid;
  -- Giữ 300 dòng lịch sử lượt gần nhất.
  select id into keep from public.fco_tcss_log where user_id = p_uid and kind = 'got' order by id desc offset 300 limit 1;
  if keep is not null then delete from public.fco_tcss_log where user_id = p_uid and kind = 'got' and id <= keep; end if;
  save := public.fco_tcss_give(p_uid, rewards, p_title, null, null);
  -- Mốc quà tích lũy ≤ 80 điểm vừa đạt: tự nhận luôn (202612180007).
  auto := public.fco_tcss_auto_claim(p_uid);
  if jsonb_typeof(auto->'save') = 'object' then save := auto->'save'; end if;
  return jsonb_build_object('shots', out, 'points', pts, 'free', frees, 'save', save, 'auto', auto->'claims');
end;
$$;

create or replace function public.fco_tcss_state() returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare uid uuid := public.fco_require_user(); j public.fco_jackpot; auto jsonb;
begin
  perform public.fco_wallet_lock(uid);
  perform public.fco_tcss_sync(uid);
  auto := public.fco_tcss_auto_claim(uid);  -- mốc ≤ 80 điểm đạt từ trước bản này: nhận nốt khi mở trang
  j := public.fco_jackpot_tick();
  if jsonb_array_length(auto->'claims') = 0 then
    return jsonb_build_object('state', public.fco_tcss_view(uid), 'jackpot', public.fco_jackpot_view(j, uid));
  end if;
  return jsonb_build_object('state', public.fco_tcss_view(uid), 'jackpot', public.fco_jackpot_view(j, uid), 'auto', auto->'claims',
    'save', case when jsonb_typeof(auto->'save') = 'object' then auto->'save' end, 'wallet', public.fco_wallet_json(uid));
end;
$$;

create or replace function public.fco_tcss_play(p_count integer, p_free boolean default false, p_chance boolean default false, p_luck text[] default null) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  uid uuid := public.fco_require_user(); st public.fco_tcss_players; rules jsonb := public.fco_tcss_rules();
  use_free boolean := coalesce(p_free, false); use_chance boolean := coalesce(p_chance, false); skip text[] := p_luck;
  price integer := 0; j public.fco_jackpot; sub boolean := public.fco_is_sub(uid); jp jsonb; set1 jsonb; set2 jsonb; out jsonb; pend jsonb; title text;
begin
  if not public.fco_tcss_open() then raise exception 'FCO_EVENT_CLOSED' using errcode = 'P0001'; end if;
  if p_count is null or p_count not in (1, 10, 50, 100) or (use_free and p_count <> 1) then raise exception 'FCO_BAD_COUNT' using errcode = '22023'; end if;
  if skip is not null and (cardinality(skip) <> 2 or skip[1] is null or skip[2] is null or skip[1] = skip[2]
      or not (skip <@ array['yellow', 'green', 'blue', 'orange', 'cyan', 'pink', 'red'])) then
    raise exception 'FCO_TCSS_BAD_LUCK' using errcode = '22023';
  end if;
  perform public.fco_wallet_lock(uid);
  perform public.fco_tcss_sync(uid);
  select * into st from public.fco_tcss_players where user_id = uid for update;
  if st.pending is not null then raise exception 'FCO_TCSS_PENDING' using errcode = 'P0001'; end if;
  if use_chance and st.card_chance < 1 then raise exception 'FCO_TCSS_NO_CARD' using errcode = 'P0001'; end if;
  if skip is not null and st.card_luck < 1 then raise exception 'FCO_TCSS_NO_CARD' using errcode = 'P0001'; end if;
  if use_free then
    if st.free < 1 then raise exception 'FCO_TCSS_NO_FREE' using errcode = 'P0001'; end if;
  else
    price := case when p_count = 1 and st.paid_plays = 0 then (rules->'prices'->>'first')::integer else (rules->'prices'->>p_count::text)::integer end;
    perform public.fco_apply_fc(uid, -price, 'tcss', jsonb_build_object('count', p_count, 'chance', use_chance, 'luck', to_jsonb(skip)));
  end if;
  select * into j from public.fco_jackpot where id = 1 for update;
  jp := jsonb_build_object('pot', j.pot, 'sub', sub,
    'sp', st.jp_at is null or (st.jp_at at time zone 'Asia/Ho_Chi_Minh')::date < public.fco_today(),
    'mini', st.mini_prev is null or st.mini_prev <= now() - interval '24 hours');
  set1 := public.fco_tcss_roll(p_count, skip, jp);
  update public.fco_tcss_players set plays = plays + p_count, paid_plays = paid_plays + case when use_free then 0 else p_count end,
    free = free - case when use_free then 1 else 0 end,
    card_chance = card_chance - case when use_chance then 1 else 0 end, card_luck = card_luck - case when skip is not null then 1 else 0 end,
    updated_at = now() where user_id = uid;
  title := 'Tuyển chọn siêu sao · ' || p_count || ' lượt' || case when use_free then ' miễn phí' else ' · −' || public.fco_inv_money(price) || ' FC' end
    || case when skip is not null then ' · Thẻ khí vận' else '' end;
  if use_chance then
    set2 := public.fco_tcss_roll(p_count, skip, jp);
    if not sub then update public.fco_jackpot set pot = pot + p_count * (rules->'jackpot'->>'potPerPlay')::bigint where id = 1; end if;
    pend := jsonb_build_object('count', p_count, 'paid', price, 'free', use_free, 'luck', to_jsonb(skip), 'title', title || ' · Thẻ cơ hội',
      'sets', jsonb_build_array(set1->'shots', set2->'shots'));
    update public.fco_tcss_players set pending = pend where user_id = uid;
    j := public.fco_jackpot_tick();
    return jsonb_build_object('pending', pend, 'paid', price, 'state', public.fco_tcss_view(uid), 'wallet', public.fco_wallet_json(uid), 'jackpot', public.fco_jackpot_view(j, uid));
  end if;
  out := public.fco_tcss_settle(uid, set1->'shots', true, title);
  select * into j from public.fco_jackpot where id = 1;
  return jsonb_build_object('plays', out->'shots', 'points', out->'points', 'paid', price, 'save', out->'save', 'auto', out->'auto',
    'state', public.fco_tcss_view(uid), 'wallet', public.fco_wallet_json(uid), 'jackpot', public.fco_jackpot_view(j, uid));
end;
$$;

create or replace function public.fco_tcss_choose(p_set integer) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare uid uuid := public.fco_require_user(); st public.fco_tcss_players; out jsonb; j public.fco_jackpot;
begin
  if p_set is null or p_set not in (0, 1) then raise exception 'FCO_BAD_COUNT' using errcode = '22023'; end if;
  perform public.fco_wallet_lock(uid);
  select * into st from public.fco_tcss_players where user_id = uid for update;
  if not found or st.pending is null then raise exception 'FCO_TCSS_NO_PENDING' using errcode = 'P0001'; end if;
  update public.fco_tcss_players set pending = null where user_id = uid;
  out := public.fco_tcss_settle(uid, st.pending->'sets'->p_set, false, coalesce(st.pending->>'title', 'Tuyển chọn siêu sao · Thẻ cơ hội'));
  select * into j from public.fco_jackpot where id = 1;
  return jsonb_build_object('plays', out->'shots', 'points', out->'points', 'save', out->'save', 'auto', out->'auto',
    'state', public.fco_tcss_view(uid), 'wallet', public.fco_wallet_json(uid), 'jackpot', public.fco_jackpot_view(j, uid));
end;
$$;
