begin;

-- Đường chuyền siêu sao · cách dùng THẺ CƠ HỘI và THẺ KHÍ VẬN (2026-12-04, theo 2 ảnh chú thích người dùng gửi). Chạy SAU 202612040006_fco_dcss_wheel.sql. Chạy lại được.
--   · Mỗi thẻ dùng cho CẢ MỘT LẦN BẤM CHƠI (1 / 10 / 50 / 100 lượt, trả FC hay lượt đặc biệt) — người dùng chốt 2026-12-04. Dùng cùng lúc cả 2 thẻ được.
--   · Thẻ Khí Vận: bỏ 2 trong 8 hàng xu (người dùng chốt "ô quà" = hàng xu) — lần chơi đó cầu thủ chỉ sút ở 6 xu còn lại (tỷ lệ giữa các xu còn lại
--     giữ nguyên tương quan, tỷ lệ mức điểm trong từng xu không đổi).
--   · Thẻ Cơ Hội: máy chủ quay 2 BỘ QUÀ (mỗi bộ đủ số lượt của lần bấm, cùng thẻ nhân đôi / Khí Vận), lưu lại (fco_dcss_players.pending), người chơi chọn
--     1 bộ (fco_dcss_choose) mới nhận quà + điểm của bộ đó. FC / lượt đặc biệt / phiếu giảm giá / lượt nhân đôi / tiến độ nhiệm vụ / Tích Lũy Vé tính ngay lúc bấm.
--     Còn bộ quà chưa chọn thì không chơi tiếp được (FCO_DCSS_PENDING); đóng trang mở lại vẫn chọn tiếp được.
--   · Thẻ nhận ở Bảng chiến thuật (Thẻ hỗ trợ) và mốc quà tích lũy 200 / 500 điểm (mốc quà chưa có máy chủ — chưa phát).

alter table public.fco_dcss_players add column if not exists pending jsonb;

-- Quay p_count lượt (bỏ các xu trong p_skip; p_x2 lượt đầu nhân đôi quà + điểm). Trả {shots, points}.
create or replace function public.fco_dcss_roll(p_count integer, p_x2 integer, p_skip text[]) returns jsonb language plpgsql volatile set search_path = '' as $$
declare
  rules jsonb := public.fco_dcss_rules(); ids smallint[]; ws integer[]; k integer; d public.fco_dcss_discs; slot integer; reward jsonb; pts integer; total integer := 0; dbl boolean;
  shots jsonb := '[]';
begin
  select array_agg(x.idx order by x.idx), array_agg(x.disc_weight order by x.idx) into ids, ws from public.fco_dcss_discs x where not (x.id = any(coalesce(p_skip, '{}'::text[])));
  for i in 1 .. p_count loop
    k := ids[public.fco_bilac_pick(array_length(ws, 1), ws) + 1];
    select * into d from public.fco_dcss_discs where idx = k;
    slot := public.fco_bilac_pick(6, d.weights);
    reward := d.rewards -> slot;
    pts := (rules->'points'->>slot)::integer;
    dbl := i <= coalesce(p_x2, 0);
    if dbl then
      pts := pts * 2;
      reward := case
        when reward ? 'bp' then jsonb_set(reward, '{bp}', to_jsonb((reward->>'bp')::bigint * 2))
        when reward ? 'fc' then jsonb_set(reward, '{fc}', to_jsonb((reward->>'fc')::bigint * 2))
        when reward ? 'pack' then jsonb_set(reward, '{count}', to_jsonb(coalesce((reward->>'count')::integer, 1) * 2))
        else reward end;
    end if;
    total := total + pts;
    shots := shots || jsonb_build_array(jsonb_build_object('disc', d.id, 'slot', slot, 'points', pts, 'reward', reward, 'x2', dbl));
  end loop;
  return jsonb_build_object('shots', shots, 'points', total);
end;
$$;

-- Bộ quà Thẻ Cơ Hội đang chờ chọn (null = không có).
create or replace function public.fco_dcss_view(p_uid uuid) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'points', coalesce(s.points, 0),
    'plays', coalesce(s.plays, 0),
    'firstDone', coalesce(s.first_done, false),
    'boards', greatest(0, public.fco_dcss_boards_earned(coalesce(s.points, 0)) - coalesce(s.boards_used, 0)),
    'board', s.board,
    'special', coalesce(s.special, 0),
    'x2', coalesce(s.x2, 0),
    'coupons', to_jsonb(coalesce(s.coupons, '{}'::integer[])),
    'cards', jsonb_build_object('chance', coalesce(s.card_chance, 0), 'luck', coalesce(s.card_luck, 0)),
    'missions', coalesce(s.missions, '[]'::jsonb),
    'wheel', jsonb_build_object(
      'plays', coalesce(s.paid_plays, 0),
      'claimed', coalesce((select jsonb_agg(5 * i order by i) from generate_series(1, 10) i where coalesce(s.wheel_claimed, 0) & (1 << (i - 1)) <> 0), '[]'::jsonb),
      'tickets', coalesce(s.wheel_tickets, 0),
      'spins', coalesce(s.wheel_spins, 0)),
    'pending', s.pending)
  from (select 1) one left join public.fco_dcss_players s on s.user_id = p_uid
$$;

-- Chơi p_count lượt, có thể kèm thẻ giảm giá (p_coupon) / lượt đặc biệt (p_special) như fco_dcss_play_ex, thêm Thẻ Cơ Hội (p_chance) và Thẻ Khí Vận (p_luck = 2 id xu bỏ đi).
create or replace function public.fco_dcss_play_cards(p_count integer, p_coupon integer default null, p_special boolean default false,
  p_chance boolean default false, p_luck text[] default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := public.fco_require_user(); st public.fco_dcss_players; rules jsonb := public.fco_dcss_rules();
  use_special boolean := coalesce(p_special, false); use_chance boolean := coalesce(p_chance, false); skip text[] := p_luck;
  price integer := 0; cps integer[]; pos integer;
  set1 jsonb; set2 jsonb; grants jsonb := '[]'; fc_won bigint := 0; granted jsonb; pend jsonb;
  m jsonb; keep jsonb := '[]'; finished jsonb := '[]'; detail text;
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
  set1 := public.fco_dcss_roll(p_count, st.x2, skip);
  if use_chance then set2 := public.fco_dcss_roll(p_count, st.x2, skip); end if;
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
      'luck', to_jsonb(skip), 'sets', jsonb_build_array(set1->'shots', set2->'shots'), 'pts', jsonb_build_array(set1->'points', set2->'points'));
  else
    grants := (select coalesce(jsonb_agg(s->'reward'), '[]'::jsonb) from jsonb_array_elements(set1->'shots') s) || grants;
    fc_won := (select coalesce(sum((s->'reward'->>'fc')::bigint), 0) from jsonb_array_elements(set1->'shots') s);
  end if;
  update public.fco_dcss_players set points = points + case when use_chance then 0 else (set1->>'points')::integer end,
    plays = plays + p_count, first_done = first_done or not use_special,
    paid_plays = paid_plays + (case when use_special then 0 else p_count end),
    special = special - (case when use_special then p_count else 0 end), x2 = greatest(0, x2 - p_count), coupons = cps, missions = keep,
    card_chance = card_chance - (case when use_chance then 1 else 0 end), card_luck = card_luck - (case when skip is not null then 1 else 0 end),
    pending = pend, updated_at = now()
    where user_id = uid;
  if fc_won > 0 then perform public.fco_apply_fc(uid, fc_won, 'dcss_win', jsonb_build_object('count', p_count)); end if;
  detail := case when use_chance then 'Thẻ Cơ Hội: chờ chọn 1 trong 2 bộ quà' else coalesce(nullif(public.fco_inv_reward_text(grants), ''), 'Không có quà') || ' · +' || (set1->>'points') || ' điểm' end
    || case when use_special then ' · lượt đặc biệt' else ' · −' || public.fco_inv_money(price) || ' FC' end
    || case when p_coupon is not null and not use_special then ' (thẻ giảm ' || p_coupon || '%)' else '' end
    || case when skip is not null then ' · Thẻ Khí Vận (bỏ xu ' || array_to_string(skip, ', ') || ')' else '' end
    || case when jsonb_array_length(finished) > 0 then ' · xong ' || jsonb_array_length(finished) || ' nhiệm vụ chiến thuật' else '' end;
  if jsonb_array_length(grants) > 0 then
    granted := public.fco_inv_grant(uid, grants, 'event', 'Đường chuyền siêu sao · ' || p_count || ' lượt', detail);
  end if;
  return jsonb_build_object('plays', case when use_chance then '[]'::jsonb else set1->'shots' end, 'pending', pend,
    'paid', price, 'special', use_special, 'coupon', case when use_special then null else p_coupon end, 'missions', finished, 'luck', to_jsonb(skip),
    'state', public.fco_dcss_view(uid), 'wallet', public.fco_wallet_json(uid), 'save', granted);
end;
$$;

-- Chọn bộ quà Thẻ Cơ Hội (p_set = 0 hoặc 1): nhận quà + điểm của bộ đó.
create or replace function public.fco_dcss_choose(p_set integer) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare uid uuid := public.fco_require_user(); st public.fco_dcss_players; shots jsonb; pts integer; grants jsonb; fc_won bigint; granted jsonb; pend jsonb;
begin
  if not public.fco_dcss_open() then raise exception 'FCO_EVENT_CLOSED' using errcode = 'P0001'; end if;
  if p_set is null or p_set not in (0, 1) then raise exception 'FCO_BAD_COUNT' using errcode = '22023'; end if;
  perform public.fco_wallet_lock(uid);
  select * into st from public.fco_dcss_players where user_id = uid for update;
  if st.pending is null then raise exception 'FCO_DCSS_NO_PENDING' using errcode = 'P0001'; end if;
  pend := st.pending;
  shots := pend->'sets'->p_set; pts := (pend->'pts'->>p_set)::integer;
  grants := (select coalesce(jsonb_agg(s->'reward'), '[]'::jsonb) from jsonb_array_elements(shots) s);
  fc_won := (select coalesce(sum((s->'reward'->>'fc')::bigint), 0) from jsonb_array_elements(shots) s);
  update public.fco_dcss_players set points = points + pts, pending = null, updated_at = now() where user_id = uid;
  if fc_won > 0 then perform public.fco_apply_fc(uid, fc_won, 'dcss_win', jsonb_build_object('count', jsonb_array_length(shots), 'chance', p_set)); end if;
  granted := public.fco_inv_grant(uid, grants, 'event', 'Đường chuyền siêu sao · ' || jsonb_array_length(shots) || ' lượt (Thẻ Cơ Hội)',
    coalesce(nullif(public.fco_inv_reward_text(grants), ''), 'Không có quà') || ' · +' || pts || ' điểm · chọn bộ quà ' || (p_set + 1));
  return jsonb_build_object('plays', shots, 'paid', pend->'paid', 'special', pend->'special', 'coupon', pend->'coupon', 'missions', '[]'::jsonb, 'luck', pend->'luck',
    'chosen', p_set, 'state', public.fco_dcss_view(uid), 'wallet', public.fco_wallet_json(uid), 'save', granted);
end;
$$;

-- Cách gọi cũ giữ nguyên (không dùng thẻ).
create or replace function public.fco_dcss_play_ex(p_count integer, p_coupon integer default null, p_special boolean default false) returns jsonb
language sql security definer set search_path = '' as $$
  select public.fco_dcss_play_cards(p_count, p_coupon, p_special, false, null)
$$;

revoke all on function public.fco_dcss_roll(integer, integer, text[]), public.fco_dcss_view(uuid) from public, anon, authenticated;
revoke all on function public.fco_dcss_play_cards(integer, integer, boolean, boolean, text[]), public.fco_dcss_choose(integer), public.fco_dcss_play_ex(integer, integer, boolean) from public, anon;
grant execute on function public.fco_dcss_play_cards(integer, integer, boolean, boolean, text[]), public.fco_dcss_choose(integer), public.fco_dcss_play_ex(integer, integer, boolean) to authenticated;

commit;