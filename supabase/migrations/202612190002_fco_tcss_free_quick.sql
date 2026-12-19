  -- Sự kiện Tuyển chọn siêu sao: DÙNG NHANH LƯỢT MIỄN PHÍ (người dùng 2026-12-19 "Thêm cơ chế dùng nhanh lượt miễn phí").
  -- fco_tcss_play(p_count, p_free = true) nhận 1 … 100 lượt miễn phí một lần (trước chỉ 1), trừ đúng p_count lượt; thiếu lượt → FCO_TCSS_NO_FREE.
  -- Lượt trả FC giữ nguyên 1 / 10 / 50 / 100. Thân hàm còn lại y hệt 202612180007_fco_tcss_auto_claim.sql (Thẻ cơ hội / khí vận dùng chung được).
  -- create or replace giữ nguyên quyền: nếu đã chạy 202612180014_fco_tcss_hide.sql (ẩn sự kiện) thì người chơi vẫn chưa gọi được hàm này.

  create or replace function public.fco_tcss_play(p_count integer, p_free boolean default false, p_chance boolean default false, p_luck text[] default null) returns jsonb
  language plpgsql volatile security definer set search_path = '' as $$
  declare
    uid uuid := public.fco_require_user(); st public.fco_tcss_players; rules jsonb := public.fco_tcss_rules();
    use_free boolean := coalesce(p_free, false); use_chance boolean := coalesce(p_chance, false); skip text[] := p_luck;
    price integer := 0; j public.fco_jackpot; sub boolean := public.fco_is_sub(uid); jp jsonb; set1 jsonb; set2 jsonb; out jsonb; pend jsonb; title text;
  begin
    if not public.fco_tcss_open() then raise exception 'FCO_EVENT_CLOSED' using errcode = 'P0001'; end if;
    -- Lượt miễn phí: dùng nhanh 1 … 100 lượt một lần (202612190002); trả FC vẫn chỉ 1 / 10 / 50 / 100.
    if p_count is null or (not use_free and p_count not in (1, 10, 50, 100)) or (use_free and (p_count < 1 or p_count > 100)) then raise exception 'FCO_BAD_COUNT' using errcode = '22023'; end if;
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
      if st.free < p_count then raise exception 'FCO_TCSS_NO_FREE' using errcode = 'P0001'; end if;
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
      free = free - case when use_free then p_count else 0 end,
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

  notify pgrst, 'reload schema';
