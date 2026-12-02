-- Cờ tỷ phú: trúng Ultimate Prize (Jackpot) / Mini Prize nhận KHÔNG ĐỦ (người dùng 2026-12-02: "lỗi jp và mini jp nhận ko đủ").
-- Nguyên nhân:
--   · fco_ctp_play đọc quỹ thẳng từ bảng (chưa chạy nhịp bot, không khoá dòng) rồi mới mô phỏng xem có trúng không. Quỹ đọc được có
--     thể cũ hàng phút. Sau đó fco_ctp_apply chạy fco_jackpot_tick (bù các nhịp bot còn thiếu): bot hay ăn Giải Đặc Biệt trong lúc đó
--     → quỹ về ~2.000, người chơi vẫn "trúng" nhưng nhận ~2.000 FC (và mất luôn lượt trúng Giải Đặc Biệt trong ngày).
--   · Hai người chơi cùng lúc cùng đọc một quỹ, cả hai đều trúng; người sau nhận phần còn lại sau khi người trước đã lấy.
--   · Thẻ Cơ Hội: hộp chọn bộ A / B hiện số FC lúc lắc, nhưng lúc bấm chọn lại tính theo quỹ khi đó (thường thấp hơn).
-- Sửa:
--   · fco_ctp_play gọi fco_jackpot_tick() TRƯỚC khi mô phỏng: bot được bù nhịp xong, dòng quỹ bị khoá tới hết giao dịch, nên quỹ mô
--     phỏng = quỹ trả thưởng (lần tick trong fco_ctp_apply cùng giao dịch không còn nhịp nào để chạy).
--   · fco_ctp_apply trả đúng số FC mô phỏng đã ghi (số người chơi đã thấy); quỹ chung: Ultimate → về 2.000, Mini → trừ số đó
--     (không thấp hơn 2.000). Bản ghi cũ không có số thì vẫn tính theo quỹ như trước.
-- Chạy SAU 202612020003_fco_security_layers.sql. Chạy lại được.
begin;

create or replace function public.fco_ctp_play(p_count integer, p_mode text, p_chance boolean default false, p_exclude text[] default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := public.fco_require_user(); w public.fco_wallets; rules jsonb := public.fco_ctp_rules(); price integer; ex text[]; pot bigint; a jsonb; b jsonb; note text;
begin
  if not public.fco_ctp_open() then raise exception 'FCO_EVENT_CLOSED' using errcode = 'P0001'; end if;
  if p_mode not in ('fc', 'free') then raise exception 'FCO_BAD_MODE' using errcode = '22023'; end if;
  w := public.fco_wallet_lock(uid);
  if exists (select 1 from public.fco_ctp_pending where user_id = uid) then raise exception 'FCO_CTP_PENDING' using errcode = 'P0001'; end if;
  if p_mode = 'fc' then
    select (p->>'price')::integer into price from jsonb_array_elements(rules->'prices') p where (p->>'count')::integer = p_count;
    if price is null then raise exception 'FCO_BAD_COUNT' using errcode = '22023'; end if;
    if p_count = 1 and not w.ctp_first_done then price := (rules->>'firstPrice')::integer; end if;
  else
    if p_count is null or p_count not between 1 and 100 then raise exception 'FCO_BAD_COUNT' using errcode = '22023'; end if;
    if w.ctp_free < p_count then raise exception 'FCO_NO_FREE_PLAYS' using errcode = 'P0001'; end if;
    price := 0;
  end if;
  if coalesce(p_chance, false) and w.ctp_card_chance < 1 then raise exception 'FCO_CTP_NO_CARD' using errcode = 'P0001'; end if;
  if p_exclude is not null then
    ex := array(select distinct x from unnest(p_exclude) x);
    if coalesce(array_length(ex, 1), 0) <> 3 or exists (select 1 from unnest(ex) x where not exists (select 1 from public.fco_ctp_rails r where r.id = x)) then
      raise exception 'FCO_CTP_BAD_EXCLUDE' using errcode = '22023';
    end if;
    if w.ctp_card_luck < 1 then raise exception 'FCO_CTP_NO_CARD' using errcode = 'P0001'; end if;
  end if;
  if price > 0 then perform public.fco_apply_fc(uid, -price, 'ctp', jsonb_build_object('count', p_count, 'chance', coalesce(p_chance, false), 'luck', ex is not null)); end if;
  update public.fco_wallets set ctp_free = ctp_free - case when p_mode = 'free' then p_count else 0 end,
    ctp_first_done = ctp_first_done or p_mode = 'fc',
    ctp_card_chance = ctp_card_chance - case when coalesce(p_chance, false) then 1 else 0 end,
    ctp_card_luck = ctp_card_luck - case when ex is not null then 1 else 0 end
    where user_id = uid;
  note := case when coalesce(p_chance, false) then ' · Thẻ Cơ Hội' else '' end || case when ex is not null then ' · Thẻ Khí Vận' else '' end;
  -- 202612020004: bù nhịp bot + khoá dòng quỹ TRƯỚC khi mô phỏng (trước đây đọc quỹ cũ, không khoá).
  pot := (public.fco_jackpot_tick()).pot;
  -- Acc phụ (202611220019): quỹ coi như âm → không bao giờ đủ mức nổ Ultimate / Mini, quân không dừng ô 7 / 21.
  if public.fco_is_sub(uid) then pot := -1000000000000000; end if;
  a := public.fco_ctp_sim(p_count, w.ctp_pos, w.ctp_lucky, pot, w.ctp_jp_at, w.ctp_jp_prev, w.ctp_mini_at, w.ctp_mini_prev, ex);
  if coalesce(p_chance, false) then
    b := public.fco_ctp_sim(p_count, w.ctp_pos, w.ctp_lucky, pot, w.ctp_jp_at, w.ctp_jp_prev, w.ctp_mini_at, w.ctp_mini_prev, ex);
    insert into public.fco_ctp_pending (user_id, count, mode, price, exclude, outcomes) values (uid, p_count, p_mode, price, ex, jsonb_build_array(a, b));
    return jsonb_build_object('pending', public.fco_ctp_pending_view(uid), 'paid', price, 'wallet', public.fco_wallet_json(uid));
  end if;
  return public.fco_ctp_apply(uid, a, p_count, p_mode, price, note);
end;
$$;

create or replace function public.fco_ctp_apply(p_uid uuid, o jsonb, p_count integer, p_mode text, p_price integer, p_note text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  rules jsonb := public.fco_ctp_rules(); j public.fco_jackpot; p jsonb; reward jsonb; amount bigint; plays jsonb := '[]'; grants jsonb := '[]';
  fc_won bigint := 0; granted jsonb; sub boolean := public.fco_is_sub(p_uid); w public.fco_wallets; now_ms bigint := (extract(epoch from now()) * 1000)::bigint;
begin
  -- 202611220005: hết giờ đợt đua thì chốt bảng TRƯỚC khi lượt này cộng điểm.
  perform public.fco_ctp_race_tick();
  j := public.fco_jackpot_tick();
  for p in select value from jsonb_array_elements(o->'plays') loop
    if not sub and not coalesce((p->>'bonus')::boolean, false) then j.pot := j.pot + (rules->>'potPerPlay')::bigint; end if;
    reward := p->'reward';
    if not sub and jsonb_typeof(reward) = 'object' and reward ? 'jackpot' then
      -- 202612020004: trả đúng số đã mô phỏng (số người chơi thấy); bản ghi thiếu số thì tính theo quỹ như cũ.
      amount := case when (reward->>'fc') ~ '^[0-9]+$' then (reward->>'fc')::bigint
                     when reward->>'jackpot' = 'special' then j.pot else floor(j.pot / 10) end;
      if reward->>'jackpot' = 'special' then j.pot := 2000; else j.pot := greatest(2000, j.pot - amount); end if;
      reward := jsonb_build_object('fc', amount, 'jackpot', reward->>'jackpot');
      p := jsonb_set(p, '{reward}', reward);
      j.feed := public.fco_jackpot_push(j.feed, jsonb_build_object('name', public.fco_public_name(p_uid), 'uid', p_uid, 'amount', amount, 'kind', reward->>'jackpot', 'time', now_ms));
    end if;
    if jsonb_typeof(reward) = 'object' then
      if reward ? 'fc' then fc_won := fc_won + (reward->>'fc')::bigint; end if;
      grants := grants || jsonb_build_array(reward);
    end if;
    plays := plays || jsonb_build_array(p);
  end loop;
  -- Acc phụ không góp quỹ, không trúng, không lên bảng tin jackpot.
  if not sub then update public.fco_jackpot set pot = j.pot, feed = j.feed where id = 1; end if;
  update public.fco_wallets set ctp_pos = (o->>'pos')::integer, ctp_points = ctp_points + (o->>'ptsWon')::integer, ctp_free = ctp_free + (o->>'freeWon')::integer,
    ctp_lucky = (o->>'lucky')::integer, ctp_jp_at = (o->>'jpAt')::timestamptz, ctp_jp_prev = (o->>'jpPrev')::timestamptz,
    ctp_mini_at = (o->>'miniAt')::timestamptz, ctp_mini_prev = (o->>'miniPrev')::timestamptz
    where user_id = p_uid returning * into w;
  perform public.fco_ctp_race_add(p_uid, (o->>'ptsWon')::integer);
  if fc_won > 0 then perform public.fco_apply_fc(p_uid, fc_won, 'ctp_win', jsonb_build_object('count', p_count)); end if;
  granted := public.fco_inv_grant(p_uid, grants, 'event',
    'Cờ tỷ phú · ' || p_count || ' lượt' || case when p_mode = 'free' then ' miễn phí' else '' end || coalesce(p_note, ''),
    coalesce(nullif(public.fco_inv_reward_text(grants), ''), 'Không có quà') || ' · +' || (o->>'ptsWon') || ' điểm'
      || case when (o->>'freeWon')::integer > 0 then ' · +' || (o->>'freeWon') || ' lượt miễn phí' else '' end
      || case when p_price > 0 then ' · −' || public.fco_inv_money(p_price) || ' FC' else '' end);
  return jsonb_build_object('plays', plays, 'paid', p_price, 'pos', w.ctp_pos, 'points', w.ctp_points, 'free', w.ctp_free, 'lucky', w.ctp_lucky,
    'jackpot', public.fco_jackpot_view(j, p_uid), 'wallet', public.fco_wallet_json(p_uid), 'save', granted);
end;
$$;

revoke all on function public.fco_ctp_apply(uuid, jsonb, integer, text, integer, text) from public, anon, authenticated;
revoke all on function public.fco_ctp_play(integer, text, boolean, text[]) from public, anon;
grant execute on function public.fco_ctp_play(integer, text, boolean, text[]) to authenticated;

commit;
