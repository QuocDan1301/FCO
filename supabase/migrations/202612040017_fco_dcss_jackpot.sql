begin;

-- Đường chuyền siêu sao · Giải đặc biệt (Jackpot) + Giải mini đặc biệt như Cờ tỷ phú (người dùng 2026-12-04: "Gắn cơ chế jp và mini jp giống với sk cờ tỷ phú").
-- Chạy SAU 202612040016_fco_dcss_milestones.sql (cần 202612040007_fco_dcss_cards.sql). Chạy lại được.
--   · Dùng CHUNG quỹ Jackpot FC (fco_jackpot) với Cờ tỷ phú / VQTG: mỗi lượt chơi (FC hay lượt đặc biệt) góp 1 FC vào quỹ.
--   · Giải đặc biệt = cả quỹ, quỹ về 2.000 FC; Giải mini đặc biệt = 1/10 quỹ (trừ vào quỹ). Quỹ từ 10.000 FC mới nổ được.
--   · Mỗi HLV: Giải đặc biệt tối đa 1 lần / ngày (giờ Việt Nam), Giải mini tối đa 2 lần / 24 giờ — như Cờ tỷ phú.
--   · DCSS không có ô Jackpot nên tỷ lệ tính theo TỪNG LƯỢT, quy đổi từ Cờ tỷ phú (quân dừng 1 ô cụ thể ~1/28 số lần lắc):
--     Giải đặc biệt 0,8 % / 28 ≈ 0,03 % mỗi lượt, Giải mini 6 % / 28 ≈ 0,2 % mỗi lượt (tôi tự quy đổi — người dùng chưa chốt tỷ lệ).
--   · Lượt trúng vẫn nhận quà ô bình thường, FC giải cộng thêm (shot.jackpot = {kind, fc}).
--   · Bù nhịp bot + khoá dòng quỹ TRƯỚC khi quay (bài học 202612020004_fco_ctp_jackpot_full.sql); Thẻ Cơ Hội: 2 bộ quay cùng một quỹ, trả đúng số FC đã hiện
--     ở bộ được chọn. Acc phụ không góp quỹ, không trúng, không lên bảng tin.

alter table public.fco_dcss_players add column if not exists jp_at timestamptz;
alter table public.fco_dcss_players add column if not exists jp_prev timestamptz;
alter table public.fco_dcss_players add column if not exists mini_at timestamptz;
alter table public.fco_dcss_players add column if not exists mini_prev timestamptz;

create or replace function public.fco_dcss_jp_rules() returns jsonb language sql immutable set search_path = '' as $$
  select jsonb_build_object('potPerPlay', 1, 'jackpotMin', 10000, 'reset', 2000, 'specialChance', 0.0003, 'miniChance', 0.002)
$$;

-- Gắn Giải đặc biệt / mini vào từng lượt của một bộ quà (p_shots). Trả {shots, pot, jpAt, jpPrev, miniAt, miniPrev}.
create or replace function public.fco_dcss_jp_roll(p_shots jsonb, p_pot bigint, p_sub boolean,
  p_jp_at timestamptz, p_jp_prev timestamptz, p_mini_at timestamptz, p_mini_prev timestamptz) returns jsonb
language plpgsql volatile set search_path = '' as $$
declare
  r jsonb := public.fco_dcss_jp_rules(); pot bigint := p_pot; jmin bigint := (r->>'jackpotMin')::bigint;
  jp_at timestamptz := p_jp_at; jp_prev timestamptz := p_jp_prev; mini_at timestamptz := p_mini_at; mini_prev timestamptz := p_mini_prev;
  s jsonb; amount bigint; out jsonb := '[]';
begin
  for s in select value from jsonb_array_elements(p_shots) loop
    if not p_sub then
      pot := pot + (r->>'potPerPlay')::bigint;
      if pot >= jmin and (jp_at is null or (jp_at at time zone 'Asia/Ho_Chi_Minh')::date < public.fco_today())
         and random() < (r->>'specialChance')::double precision then
        s := s || jsonb_build_object('jackpot', jsonb_build_object('kind', 'special', 'fc', pot));
        pot := (r->>'reset')::bigint; jp_prev := jp_at; jp_at := now();
      elsif pot >= jmin and (mini_prev is null or mini_prev <= now() - interval '24 hours')
         and random() < (r->>'miniChance')::double precision then
        amount := floor(pot / 10);
        s := s || jsonb_build_object('jackpot', jsonb_build_object('kind', 'mini', 'fc', amount));
        pot := greatest((r->>'reset')::bigint, pot - amount); mini_prev := mini_at; mini_at := now();
      end if;
    end if;
    out := out || jsonb_build_array(s);
  end loop;
  return jsonb_build_object('shots', out, 'pot', pot, 'jpAt', jp_at, 'jpPrev', jp_prev, 'miniAt', mini_at, 'miniPrev', mini_prev);
end;
$$;

-- Trả Giải đặc biệt / mini của một bộ quà đã chốt, đi lần lượt từng lượt như fco_ctp_apply: (p_contrib: lượt này góp 1 FC trước) → trúng thì trừ quỹ.
-- Trả {pot, feed, fc, text}.
create or replace function public.fco_dcss_jp_pay(p_uid uuid, p_shots jsonb, p_pot bigint, p_feed jsonb, p_contrib boolean) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  r jsonb := public.fco_dcss_jp_rules(); pot bigint := p_pot; feed jsonb := p_feed; s jsonb; amount bigint; total bigint := 0; txt text := '';
  now_ms bigint := (extract(epoch from now()) * 1000)::bigint;
begin
  for s in select value from jsonb_array_elements(p_shots) loop
    if p_contrib then pot := pot + (r->>'potPerPlay')::bigint; end if;
    continue when not s ? 'jackpot';
    amount := (s->'jackpot'->>'fc')::bigint;
    if s->'jackpot'->>'kind' = 'special' then pot := (r->>'reset')::bigint; else pot := greatest((r->>'reset')::bigint, pot - amount); end if;
    feed := public.fco_jackpot_push(feed, jsonb_build_object('name', public.fco_public_name(p_uid), 'uid', p_uid, 'amount', amount, 'kind', s->'jackpot'->>'kind', 'time', now_ms));
    total := total + amount;
    txt := txt || ' · ' || case when s->'jackpot'->>'kind' = 'special' then 'Giải đặc biệt ' else 'Giải mini đặc biệt ' end || public.fco_inv_money(amount) || ' FC';
  end loop;
  return jsonb_build_object('pot', pot, 'feed', feed, 'fc', total, 'text', txt);
end;
$$;

create or replace function public.fco_dcss_play_cards(p_count integer, p_coupon integer default null, p_special boolean default false,
  p_chance boolean default false, p_luck text[] default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := public.fco_require_user(); st public.fco_dcss_players; rules jsonb := public.fco_dcss_rules();
  use_special boolean := coalesce(p_special, false); use_chance boolean := coalesce(p_chance, false); skip text[] := p_luck;
  price integer := 0; cps integer[]; pos integer;
  set1 jsonb; set2 jsonb; grants jsonb := '[]'; fc_won bigint := 0; granted jsonb; pend jsonb;
  m jsonb; keep jsonb := '[]'; finished jsonb := '[]'; detail text;
  j public.fco_jackpot; sub boolean := public.fco_is_sub(uid); a jsonb; b jsonb; paid jsonb;
begin
  if not public.fco_dcss_open() then raise exception 'FCO_EVENT_CLOSED' using errcode = 'P0001'; end if;
  if p_count is null or p_count < 1 or p_count > 100 then raise exception 'FCO_BAD_COUNT' using errcode = '22023'; end if;
  if skip is not null and (cardinality(skip) <> 2 or skip[1] = skip[2] or skip[1] is null or skip[2] is null
      or (select count(*) from public.fco_dcss_discs where id = any(skip)) <> 2) then
    raise exception 'FCO_BAD_COUNT' using errcode = '22023';
  end if;
  if not use_special then
    select (p->>'price')::integer into price from jsonb_array_elements(rules->'prices') p where (p->>'count')::integer = p_count;
    if price is null then raise exception 'FCO_BAD_COUNT' using errcode = '22023'; end if;
  end if;
  perform public.fco_wallet_lock(uid);
  insert into public.fco_dcss_players (user_id) values (uid) on conflict (user_id) do nothing;
  select * into st from public.fco_dcss_players where user_id = uid for update;
  if st.pending is not null then raise exception 'FCO_DCSS_PENDING' using errcode = 'P0001'; end if;
  if use_chance and st.card_chance < 1 then raise exception 'FCO_DCSS_NO_CARD' using errcode = 'P0001'; end if;
  if skip is not null and st.card_luck < 1 then raise exception 'FCO_DCSS_NO_CARD' using errcode = 'P0001'; end if;
  cps := st.coupons;
  if use_special then
    if st.special < p_count then raise exception 'FCO_DCSS_NO_SPECIAL' using errcode = 'P0001'; end if;
  else
    if p_count = 1 and not st.first_done then price := (rules->>'firstPrice')::integer; end if;
    if p_coupon is not null then
      pos := array_position(cps, p_coupon);
      if pos is null then raise exception 'FCO_DCSS_NO_COUPON' using errcode = 'P0001'; end if;
      cps := cps[1:pos - 1] || cps[pos + 1:];
      price := ceil(price * (100 - p_coupon) / 100.0)::integer;
    end if;
    perform public.fco_apply_fc(uid, -price, 'dcss', jsonb_build_object('count', p_count, 'coupon', p_coupon, 'chance', use_chance, 'luck', skip));
  end if;
  -- 202612040017: bù nhịp bot + khoá dòng quỹ chung TRƯỚC khi quay.
  j := public.fco_jackpot_tick();
  set1 := public.fco_dcss_roll(p_count, st.x2, skip);
  a := public.fco_dcss_jp_roll(set1->'shots', j.pot, sub, st.jp_at, st.jp_prev, st.mini_at, st.mini_prev);
  set1 := jsonb_set(set1, '{shots}', a->'shots');
  if use_chance then
    set2 := public.fco_dcss_roll(p_count, st.x2, skip);
    b := public.fco_dcss_jp_roll(set2->'shots', j.pot, sub, st.jp_at, st.jp_prev, st.mini_at, st.mini_prev);
    set2 := jsonb_set(set2, '{shots}', b->'shots');
  end if;
  for m in select value from jsonb_array_elements(st.missions) loop
    m := jsonb_set(m, '{done}', to_jsonb(least((m->>'need')::integer, (m->>'done')::integer + p_count)));
    if (m->>'done')::integer >= (m->>'need')::integer then
      finished := finished || jsonb_build_array(m);
      grants := grants || coalesce((select jsonb_agg(jsonb_build_object('pack', p, 'count', 1)) from jsonb_array_elements_text(m->'packs') p), '[]'::jsonb);
    else
      keep := keep || jsonb_build_array(m);
    end if;
  end loop;
  if use_chance then
    pend := jsonb_build_object('count', p_count, 'paid', price, 'special', use_special, 'coupon', case when use_special then null else p_coupon end,
      'luck', to_jsonb(skip), 'sets', jsonb_build_array(set1->'shots', set2->'shots'), 'pts', jsonb_build_array(set1->'points', set2->'points'),
      'jp', jsonb_build_array(a - 'shots', b - 'shots'));
    -- Thẻ Cơ Hội: lượt đã chơi góp quỹ ngay; giải (nếu có) trả khi chọn bộ (fco_dcss_choose).
    if not sub then j.pot := j.pot + p_count * (public.fco_dcss_jp_rules()->>'potPerPlay')::bigint; end if;
  else
    grants := (select coalesce(jsonb_agg(s->'reward'), '[]'::jsonb) from jsonb_array_elements(set1->'shots') s) || grants;
    fc_won := (select coalesce(sum((s->'reward'->>'fc')::bigint), 0) from jsonb_array_elements(set1->'shots') s);
    if not sub then
      paid := public.fco_dcss_jp_pay(uid, set1->'shots', j.pot, j.feed, true);
      j.pot := (paid->>'pot')::bigint; j.feed := paid->'feed';
    end if;
  end if;
  if not sub then update public.fco_jackpot set pot = j.pot, feed = j.feed where id = 1; end if;
  update public.fco_dcss_players set points = points + case when use_chance then 0 else (set1->>'points')::integer end,
    plays = plays + p_count, first_done = first_done or not use_special,
    paid_plays = paid_plays + (case when use_special then 0 else p_count end),
    special = special - (case when use_special then p_count else 0 end), x2 = greatest(0, x2 - p_count), coupons = cps, missions = keep,
    card_chance = card_chance - (case when use_chance then 1 else 0 end), card_luck = card_luck - (case when skip is not null then 1 else 0 end),
    pending = pend, updated_at = now(),
    jp_at = case when use_chance then jp_at else (a->>'jpAt')::timestamptz end, jp_prev = case when use_chance then jp_prev else (a->>'jpPrev')::timestamptz end,
    mini_at = case when use_chance then mini_at else (a->>'miniAt')::timestamptz end, mini_prev = case when use_chance then mini_prev else (a->>'miniPrev')::timestamptz end
    where user_id = uid;
  if fc_won > 0 then perform public.fco_apply_fc(uid, fc_won, 'dcss_win', jsonb_build_object('count', p_count)); end if;
  if coalesce((paid->>'fc')::bigint, 0) > 0 then perform public.fco_apply_fc(uid, (paid->>'fc')::bigint, 'dcss_win', jsonb_build_object('count', p_count, 'jackpot', true)); end if;
  detail := case when use_chance then 'Thẻ Cơ Hội: chờ chọn 1 trong 2 bộ quà' else coalesce(nullif(public.fco_inv_reward_text(grants), ''), 'Không có quà') || coalesce(paid->>'text', '') || ' · +' || (set1->>'points') || ' điểm' end
    || case when use_special then ' · lượt đặc biệt' else ' · −' || public.fco_inv_money(price) || ' FC' end
    || case when p_coupon is not null and not use_special then ' (thẻ giảm ' || p_coupon || '%)' else '' end
    || case when skip is not null then ' · Thẻ Khí Vận (bỏ xu ' || array_to_string(skip, ', ') || ')' else '' end
    || case when jsonb_array_length(finished) > 0 then ' · xong ' || jsonb_array_length(finished) || ' nhiệm vụ chiến thuật' else '' end;
  if jsonb_array_length(grants) > 0 then
    granted := public.fco_inv_grant(uid, grants, 'event', 'Đường chuyền siêu sao · ' || p_count || ' lượt', detail);
  end if;
  return jsonb_build_object('plays', case when use_chance then '[]'::jsonb else set1->'shots' end, 'pending', pend,
    'paid', price, 'special', use_special, 'coupon', case when use_special then null else p_coupon end, 'missions', finished, 'luck', to_jsonb(skip),
    'state', public.fco_dcss_view(uid), 'wallet', public.fco_wallet_json(uid), 'save', granted, 'jackpot', public.fco_jackpot_view(j, uid));
end;
$$;

create or replace function public.fco_dcss_choose(p_set integer) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := public.fco_require_user(); st public.fco_dcss_players; shots jsonb; pts integer; grants jsonb; fc_won bigint; granted jsonb; pend jsonb;
  j public.fco_jackpot; o jsonb; paid jsonb; sub boolean := public.fco_is_sub(uid);
begin
  if not public.fco_dcss_open() then raise exception 'FCO_EVENT_CLOSED' using errcode = 'P0001'; end if;
  if p_set is null or p_set not in (0, 1) then raise exception 'FCO_BAD_COUNT' using errcode = '22023'; end if;
  perform public.fco_wallet_lock(uid);
  select * into st from public.fco_dcss_players where user_id = uid for update;
  if st.pending is null then raise exception 'FCO_DCSS_NO_PENDING' using errcode = 'P0001'; end if;
  pend := st.pending;
  shots := pend->'sets'->p_set; pts := (pend->'pts'->>p_set)::integer; o := pend->'jp'->p_set;
  grants := (select coalesce(jsonb_agg(s->'reward'), '[]'::jsonb) from jsonb_array_elements(shots) s);
  fc_won := (select coalesce(sum((s->'reward'->>'fc')::bigint), 0) from jsonb_array_elements(shots) s);
  if not sub and exists (select 1 from jsonb_array_elements(shots) s where s ? 'jackpot') then
    j := public.fco_jackpot_tick();
    paid := public.fco_dcss_jp_pay(uid, shots, j.pot, j.feed, false);
    j.pot := (paid->>'pot')::bigint; j.feed := paid->'feed';
    update public.fco_jackpot set pot = j.pot, feed = j.feed where id = 1;
  else
    select * into j from public.fco_jackpot where id = 1;
  end if;
  update public.fco_dcss_players set points = points + pts, pending = null, updated_at = now(),
    jp_at = coalesce((o->>'jpAt')::timestamptz, jp_at), jp_prev = coalesce((o->>'jpPrev')::timestamptz, jp_prev),
    mini_at = coalesce((o->>'miniAt')::timestamptz, mini_at), mini_prev = coalesce((o->>'miniPrev')::timestamptz, mini_prev)
    where user_id = uid;
  if fc_won > 0 then perform public.fco_apply_fc(uid, fc_won, 'dcss_win', jsonb_build_object('count', jsonb_array_length(shots), 'chance', p_set)); end if;
  if coalesce((paid->>'fc')::bigint, 0) > 0 then perform public.fco_apply_fc(uid, (paid->>'fc')::bigint, 'dcss_win', jsonb_build_object('count', jsonb_array_length(shots), 'chance', p_set, 'jackpot', true)); end if;
  granted := public.fco_inv_grant(uid, grants, 'event', 'Đường chuyền siêu sao · ' || jsonb_array_length(shots) || ' lượt (Thẻ Cơ Hội)',
    coalesce(nullif(public.fco_inv_reward_text(grants), ''), 'Không có quà') || coalesce(paid->>'text', '') || ' · +' || pts || ' điểm · chọn bộ quà ' || (p_set + 1));
  return jsonb_build_object('plays', shots, 'paid', pend->'paid', 'special', pend->'special', 'coupon', pend->'coupon', 'missions', '[]'::jsonb, 'luck', pend->'luck',
    'chosen', p_set, 'state', public.fco_dcss_view(uid), 'wallet', public.fco_wallet_json(uid), 'save', granted,
    'jackpot', case when j.id is null then null else public.fco_jackpot_view(j, uid) end);
end;
$$;

revoke all on function public.fco_dcss_jp_rules(), public.fco_dcss_jp_roll(jsonb, bigint, boolean, timestamptz, timestamptz, timestamptz, timestamptz),
  public.fco_dcss_jp_pay(uuid, jsonb, bigint, jsonb, boolean) from public, anon, authenticated;
revoke all on function public.fco_dcss_play_cards(integer, integer, boolean, boolean, text[]), public.fco_dcss_choose(integer) from public, anon;
grant execute on function public.fco_dcss_play_cards(integer, integer, boolean, boolean, text[]), public.fco_dcss_choose(integer) to authenticated;

commit;