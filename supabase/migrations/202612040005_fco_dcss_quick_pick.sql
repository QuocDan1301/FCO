begin;

-- Đường chuyền siêu sao · CHỌN NHANH BẢNG CHIẾN THUẬT (2026-12-04, ảnh "Cài đặt chọn nhanh" người dùng gửi). Chạy SAU 202612040004_fco_dcss_tactics.sql. Chạy lại được.
--   fco_dcss_tactic_quick(p_count, p_order): xử lý tối đa p_count Bảng (Bảng đang mở dở trước, rồi mở tiếp Bảng chưa mở), mỗi Bảng tự chọn 1 thẻ:
--     1. bậc thẻ xét trước: Huyền Thoại > Thế Giới > Chuyên Nghiệp — chỉ một thẻ bậc cao nhất thì chọn thẻ đó;
--     2. nhiều thẻ cùng bậc cao nhất: theo thứ tự ưu tiên p_order (loại thẻ: item / turns / coupon / x2 / gift / mission) người chơi cài; loại chưa cài xếp sau,
--        còn hoà thì lấy thẻ đứng trước trên Bảng. Thẻ bậc thấp hơn không được xét.
--   Lựa chọn tự động ghi nhận ngay sau từng Bảng, không đổi lại được. Quà Thẻ quà tặng gộp một lần vào kho / ví.
--   Tách phần rút thẻ / áp hiệu ứng của 0004 thành hàm nội bộ dùng chung (fco_dcss_tactic_deal, fco_dcss_tactic_effect); draw / pick giữ nguyên cách gọi và kết quả.

create or replace function public.fco_dcss_tactic_deal() returns jsonb language plpgsql volatile set search_path = '' as $$
declare tr jsonb := public.fco_dcss_tactic_rules(); kinds text[]; tws integer[]; cards jsonb := '[]';
begin
  select array_agg(k order by random()) into kinds from jsonb_array_elements_text(tr->'kinds') as k;
  select array_agg(w::integer order by o) into tws from jsonb_array_elements_text(tr->'tierWeights') with ordinality x(w, o);
  for i in 1 .. (tr->>'pick')::integer loop
    cards := cards || jsonb_build_array(jsonb_build_object('kind', kinds[i], 'tier', tr->'tiers'->>public.fco_bilac_pick(array_length(tws, 1), tws)));
  end loop;
  return cards;
end;
$$;

-- Áp hiệu ứng 1 thẻ cho người chơi; Thẻ quà tặng chỉ quay quà và trả danh sách {disc, slot, reward} — người gọi cộng FC + đưa vào kho.
create or replace function public.fco_dcss_tactic_effect(p_uid uuid, p_card jsonb) returns jsonb language plpgsql volatile set search_path = '' as $$
declare tr jsonb := public.fco_dcss_tactic_rules(); kind text := p_card->>'kind'; spec jsonb; colors text[]; color text; d public.fco_dcss_discs; slot integer; prizes jsonb := '[]';
begin
  spec := tr->'cards'->(p_card->>'tier')->kind;
  if spec is null then raise exception 'FCO_BAD_COUNT' using errcode = '22023'; end if;
  if kind = 'coupon' then
    update public.fco_dcss_players set coupons = coupons || (spec::text)::integer where user_id = p_uid;
  elsif kind = 'turns' then
    update public.fco_dcss_players set special = special + (spec::text)::integer where user_id = p_uid;
  elsif kind = 'x2' then
    update public.fco_dcss_players set x2 = x2 + (spec::text)::integer where user_id = p_uid;
  elsif kind = 'item' then
    update public.fco_dcss_players set card_chance = card_chance + (spec->>'chance')::integer, card_luck = card_luck + (spec->>'luck')::integer where user_id = p_uid;
  elsif kind = 'mission' then
    update public.fco_dcss_players set missions = missions || jsonb_build_array(jsonb_build_object('tier', p_card->>'tier', 'need', spec->'need', 'done', 0, 'packs', spec->'packs'))
      where user_id = p_uid;
  elsif kind = 'gift' then
    select array_agg(c order by o) into colors from jsonb_array_elements_text(spec) with ordinality x(c, o);
    for i in 1 .. (tr->>'giftCount')::integer loop
      color := colors[1 + floor(random() * array_length(colors, 1))::integer]; -- chọn màu trước: random() trong where bị tính lại theo từng dòng
      select * into d from public.fco_dcss_discs where id = color;
      slot := public.fco_bilac_pick(6, d.weights);
      prizes := prizes || jsonb_build_array(jsonb_build_object('disc', d.id, 'slot', slot, 'reward', d.rewards -> slot));
    end loop;
  else
    raise exception 'FCO_BAD_COUNT' using errcode = '22023';
  end if;
  return prizes;
end;
$$;

-- Cộng FC + đưa quà Thẻ quà tặng vào kho (một lần cho cả danh sách).
create or replace function public.fco_dcss_tactic_grant(p_uid uuid, p_prizes jsonb, p_title text) returns jsonb language plpgsql volatile set search_path = '' as $$
declare rewards jsonb; fc_won bigint;
begin
  select coalesce(jsonb_agg(p->'reward'), '[]'::jsonb), coalesce(sum((p->'reward'->>'fc')::bigint), 0) into rewards, fc_won from jsonb_array_elements(coalesce(p_prizes, '[]')) p;
  if fc_won > 0 then perform public.fco_apply_fc(p_uid, fc_won, 'dcss_win', jsonb_build_object('tactic', 'gift')); end if;
  if jsonb_array_length(rewards) = 0 then return null; end if;
  return public.fco_inv_grant(p_uid, rewards, 'event', p_title, coalesce(nullif(public.fco_inv_reward_text(rewards), ''), 'Không có quà'));
end;
$$;

create or replace function public.fco_dcss_tactic_draw() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare uid uuid := public.fco_require_user(); st public.fco_dcss_players;
begin
  if not public.fco_dcss_open() then raise exception 'FCO_EVENT_CLOSED' using errcode = 'P0001'; end if;
  perform public.fco_wallet_lock(uid);
  insert into public.fco_dcss_players (user_id) values (uid) on conflict (user_id) do nothing;
  select * into st from public.fco_dcss_players where user_id = uid for update;
  if st.board is null then
    if public.fco_dcss_boards_earned(st.points) - st.boards_used <= 0 then raise exception 'FCO_DCSS_NO_BOARD' using errcode = 'P0001'; end if;
    update public.fco_dcss_players set board = public.fco_dcss_tactic_deal(), boards_used = boards_used + 1, updated_at = now() where user_id = uid;
  end if;
  return jsonb_build_object('state', public.fco_dcss_view(uid));
end;
$$;

create or replace function public.fco_dcss_tactic_pick(p_index integer) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare uid uuid := public.fco_require_user(); st public.fco_dcss_players; card jsonb; prizes jsonb; granted jsonb;
begin
  if not public.fco_dcss_open() then raise exception 'FCO_EVENT_CLOSED' using errcode = 'P0001'; end if;
  perform public.fco_wallet_lock(uid);
  select * into st from public.fco_dcss_players where user_id = uid for update;
  if st.board is null then raise exception 'FCO_DCSS_NO_BOARD' using errcode = 'P0001'; end if;
  if p_index is null or p_index < 0 or p_index >= jsonb_array_length(st.board) then raise exception 'FCO_BAD_COUNT' using errcode = '22023'; end if;
  card := st.board -> p_index;
  prizes := public.fco_dcss_tactic_effect(uid, card);
  update public.fco_dcss_players set board = null, updated_at = now() where user_id = uid;
  granted := public.fco_dcss_tactic_grant(uid, prizes, 'Đường chuyền siêu sao · Thẻ quà tặng');
  return jsonb_build_object('card', card, 'prizes', prizes, 'state', public.fco_dcss_view(uid), 'wallet', public.fco_wallet_json(uid), 'save', granted);
end;
$$;

-- Thẻ tự chọn trong 1 Bảng theo luật chọn nhanh (0..2).
create or replace function public.fco_dcss_tactic_auto(p_cards jsonb, p_order text[]) returns integer language sql immutable set search_path = '' as $$
  select (o - 1)::integer from jsonb_array_elements(p_cards) with ordinality c(card, o)
  order by array_position(array['legend', 'world', 'pro'], card->>'tier'), coalesce(array_position(p_order, card->>'kind'), 99), o
  limit 1
$$;

create or replace function public.fco_dcss_tactic_quick(p_count integer, p_order text[] default '{}') returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := public.fco_require_user(); st public.fco_dcss_players; ord text[] := coalesce(p_order, '{}');
  cards jsonb; idx integer; picks jsonb := '[]'; prizes jsonb := '[]'; granted jsonb;
begin
  if not public.fco_dcss_open() then raise exception 'FCO_EVENT_CLOSED' using errcode = 'P0001'; end if;
  if p_count is null or p_count < 1 or p_count > 100 then raise exception 'FCO_BAD_COUNT' using errcode = '22023'; end if;
  if cardinality(ord) > 6 or (select count(distinct k) from unnest(ord) k) <> cardinality(ord)
     or exists (select 1 from unnest(ord) k where k is null or not (public.fco_dcss_tactic_rules()->'kinds') ? k) then
    raise exception 'FCO_BAD_COUNT' using errcode = '22023';
  end if;
  perform public.fco_wallet_lock(uid);
  insert into public.fco_dcss_players (user_id) values (uid) on conflict (user_id) do nothing;
  select * into st from public.fco_dcss_players where user_id = uid for update;
  if st.board is null and public.fco_dcss_boards_earned(st.points) - st.boards_used <= 0 then raise exception 'FCO_DCSS_NO_BOARD' using errcode = 'P0001'; end if;
  for i in 1 .. p_count loop
    select * into st from public.fco_dcss_players where user_id = uid;
    cards := st.board;
    if cards is null then
      exit when public.fco_dcss_boards_earned(st.points) - st.boards_used <= 0;
      cards := public.fco_dcss_tactic_deal();
      update public.fco_dcss_players set boards_used = boards_used + 1 where user_id = uid;
    end if;
    idx := public.fco_dcss_tactic_auto(cards, ord);
    prizes := prizes || public.fco_dcss_tactic_effect(uid, cards -> idx);
    update public.fco_dcss_players set board = null, updated_at = now() where user_id = uid;
    picks := picks || jsonb_build_array(jsonb_build_object('cards', cards, 'index', idx));
  end loop;
  granted := public.fco_dcss_tactic_grant(uid, prizes, 'Đường chuyền siêu sao · Chọn nhanh ' || jsonb_array_length(picks) || ' Bảng chiến thuật');
  return jsonb_build_object('picks', picks, 'prizes', prizes, 'state', public.fco_dcss_view(uid), 'wallet', public.fco_wallet_json(uid), 'save', granted);
end;
$$;

revoke all on function public.fco_dcss_tactic_deal(), public.fco_dcss_tactic_effect(uuid, jsonb), public.fco_dcss_tactic_grant(uuid, jsonb, text),
  public.fco_dcss_tactic_auto(jsonb, text[]) from public, anon, authenticated;
revoke all on function public.fco_dcss_tactic_draw(), public.fco_dcss_tactic_pick(integer), public.fco_dcss_tactic_quick(integer, text[]) from public, anon;
grant execute on function public.fco_dcss_tactic_draw(), public.fco_dcss_tactic_pick(integer), public.fco_dcss_tactic_quick(integer, text[]) to authenticated;

commit;