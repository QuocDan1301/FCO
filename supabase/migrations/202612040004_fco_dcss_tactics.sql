begin;

-- Đường chuyền siêu sao · BẢNG CHIẾN THUẬT (2026-12-04, bảng luật "06 loại thẻ chức năng" người dùng gửi). Chạy SAU 202612040003_fco_dcss_more_counts.sql. Chạy lại được.
--   · Nhận Bảng: đạt 30 điểm tích lũy được Bảng đầu tiên, sau đó mỗi 100 điểm thêm 1 Bảng (30, 130, 230, …). Bảng chưa mở cứ dồn lại.
--   · Mở Bảng (fco_dcss_tactic_draw): máy chủ rút 3 thẻ khác loại trong 6 loại, mỗi thẻ một cấp Chuyên Nghiệp / Thế Giới / Huyền Thoại
--     theo tỷ lệ 70 / 25 / 5 % (bảng luật không ghi tỷ lệ — TÔI TỰ ĐẶT, sửa ở fco_dcss_tactic_rules). Bảng đang mở lưu lại, mở lại vẫn ra đúng 3 thẻ đó.
--   · Chọn 1 thẻ (fco_dcss_tactic_pick):
--       giảm giá 15 / 25 / 35 %  → 1 phiếu, dùng cho 1 lần mua lượt (1 / 10 / 50 / 100 lần) — fco_dcss_play_ex(p_coupon)
--       tặng lượt 3 / 8 / 15      → lượt chơi đặc biệt (không trả FC) — fco_dcss_play_ex(p_special = true)
--       quà tặng                  → 2 quà ngẫu nhiên từ hàng xu Xanh lá / Cam & Hồng / Vàng & Tím (mỗi quà: chọn đều 1 màu, rồi ô quà theo đúng tỷ lệ lượt chơi), không cộng điểm
--       hỗ trợ                    → 1 Thẻ Cơ Hội / 1 Thẻ Khí Vận / cả hai (chỉ cộng số thẻ — cách dùng CHƯA có)
--       nhân đôi 3 / 7 / 15       → N lượt chơi kế tiếp (mọi loại lượt) nhân đôi quà (BP / FC / số gói) và điểm tích lũy
--       nhiệm vụ 15 / 25 / 30     → chơi thêm đủ số lượt (mọi loại lượt, tính từ lúc chọn) thì tự nhận gói dcssq-*; nhận được nhiều nhiệm vụ cùng lúc
--   · fco_dcss_play(p_count) cũ giữ nguyên cách gọi (= fco_dcss_play_ex(p_count, null, false)).

do $$
begin
  if (select count(*) from public.fco_cat_packs where id in ('dcssq-cuut-all-10', 'dcssq-cuut-109-10', 'dcssq-hazard-10', 'dcssq-gerrard-10')) < 4 then
    raise exception 'Chưa có các gói dcssq-* trên máy chủ: đưa bản game mới lên → Quản trị FC → Đồng bộ dữ liệu, rồi chạy lại migration này.';
  end if;
end $$;

alter table public.fco_dcss_players
  add column if not exists boards_used integer not null default 0 check (boards_used >= 0),
  add column if not exists board jsonb,
  add column if not exists special integer not null default 0 check (special >= 0),
  add column if not exists x2 integer not null default 0 check (x2 >= 0),
  add column if not exists coupons integer[] not null default '{}',
  add column if not exists card_chance integer not null default 0 check (card_chance >= 0),
  add column if not exists card_luck integer not null default 0 check (card_luck >= 0),
  add column if not exists missions jsonb not null default '[]';

-- Hằng số (src/dcss-play.ts DCSS_TACTIC_RULES ghi cùng số — tests/dcss.test.ts so khớp).
create or replace function public.fco_dcss_tactic_rules() returns jsonb language sql immutable set search_path = '' as $$
  select '{
    "first": 30, "step": 100, "pick": 3,
    "tiers": ["pro", "world", "legend"], "tierWeights": [70, 25, 5],
    "kinds": ["coupon", "turns", "gift", "item", "x2", "mission"],
    "giftCount": 2,
    "cards": {
      "pro":    {"coupon": 15, "turns": 3,  "gift": ["green"],           "item": {"chance": 1, "luck": 0}, "x2": 3,  "mission": {"need": 15, "packs": ["dcssq-cuut-all-10"]}},
      "world":  {"coupon": 25, "turns": 8,  "gift": ["orange", "pink"],  "item": {"chance": 0, "luck": 1}, "x2": 7,  "mission": {"need": 25, "packs": ["dcssq-cuut-109-10"]}},
      "legend": {"coupon": 35, "turns": 15, "gift": ["yellow", "violet"], "item": {"chance": 1, "luck": 1}, "x2": 15, "mission": {"need": 30, "packs": ["dcssq-hazard-10", "dcssq-gerrard-10"]}}
    }
  }'::jsonb
$$;

-- Số Bảng đã đạt theo điểm tích lũy: 30 → 1, 130 → 2, 230 → 3, …
create or replace function public.fco_dcss_boards_earned(p_points integer) returns integer language sql immutable set search_path = '' as $$
  select case when coalesce(p_points, 0) < (r->>'first')::integer then 0 else 1 + (p_points - (r->>'first')::integer) / (r->>'step')::integer end
  from (select public.fco_dcss_tactic_rules() r) x
$$;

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
    'missions', coalesce(s.missions, '[]'::jsonb))
  from (select 1) one left join public.fco_dcss_players s on s.user_id = p_uid
$$;

create or replace function public.fco_dcss_config() returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare uid uuid := public.fco_require_user();
begin
  return jsonb_build_object('open', public.fco_dcss_open(), 'rules', public.fco_dcss_rules(), 'tactics', public.fco_dcss_tactic_rules(), 'state', public.fco_dcss_view(uid));
end;
$$;

-- Mở 1 Bảng: rút 3 thẻ khác loại, cấp theo tierWeights. Đang có Bảng mở dở thì trả lại đúng Bảng đó (không rút lại).
create or replace function public.fco_dcss_tactic_draw() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := public.fco_require_user(); st public.fco_dcss_players; tr jsonb := public.fco_dcss_tactic_rules();
  kinds text[]; tws integer[]; cards jsonb := '[]';
begin
  if not public.fco_dcss_open() then raise exception 'FCO_EVENT_CLOSED' using errcode = 'P0001'; end if;
  perform public.fco_wallet_lock(uid);
  insert into public.fco_dcss_players (user_id) values (uid) on conflict (user_id) do nothing;
  select * into st from public.fco_dcss_players where user_id = uid for update;
  if st.board is null then
    if public.fco_dcss_boards_earned(st.points) - st.boards_used <= 0 then raise exception 'FCO_DCSS_NO_BOARD' using errcode = 'P0001'; end if;
    select array_agg(k order by random()) into kinds from jsonb_array_elements_text(tr->'kinds') as k;
    select array_agg(w::integer order by o) into tws from jsonb_array_elements_text(tr->'tierWeights') with ordinality x(w, o);
    for i in 1 .. (tr->>'pick')::integer loop
      cards := cards || jsonb_build_array(jsonb_build_object('kind', kinds[i], 'tier', tr->'tiers'->>public.fco_bilac_pick(array_length(tws, 1), tws)));
    end loop;
    update public.fco_dcss_players set board = cards, boards_used = boards_used + 1, updated_at = now() where user_id = uid;
  end if;
  return jsonb_build_object('state', public.fco_dcss_view(uid));
end;
$$;

-- Chọn thẻ thứ p_index (0..2) của Bảng đang mở và nhận hiệu ứng.
create or replace function public.fco_dcss_tactic_pick(p_index integer) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := public.fco_require_user(); st public.fco_dcss_players; tr jsonb := public.fco_dcss_tactic_rules();
  card jsonb; kind text; spec jsonb; colors text[]; color text; d public.fco_dcss_discs; slot integer; reward jsonb;
  prizes jsonb := '[]'; rewards jsonb := '[]'; fc_won bigint := 0; granted jsonb;
begin
  if not public.fco_dcss_open() then raise exception 'FCO_EVENT_CLOSED' using errcode = 'P0001'; end if;
  perform public.fco_wallet_lock(uid);
  select * into st from public.fco_dcss_players where user_id = uid for update;
  if st.board is null then raise exception 'FCO_DCSS_NO_BOARD' using errcode = 'P0001'; end if;
  if p_index is null or p_index < 0 or p_index >= jsonb_array_length(st.board) then raise exception 'FCO_BAD_COUNT' using errcode = '22023'; end if;
  card := st.board -> p_index; kind := card->>'kind'; spec := tr->'cards'->(card->>'tier')->kind;
  if spec is null then raise exception 'FCO_BAD_COUNT' using errcode = '22023'; end if;
  if kind = 'coupon' then
    update public.fco_dcss_players set coupons = coupons || (spec::text)::integer where user_id = uid;
  elsif kind = 'turns' then
    update public.fco_dcss_players set special = special + (spec::text)::integer where user_id = uid;
  elsif kind = 'x2' then
    update public.fco_dcss_players set x2 = x2 + (spec::text)::integer where user_id = uid;
  elsif kind = 'item' then
    update public.fco_dcss_players set card_chance = card_chance + (spec->>'chance')::integer, card_luck = card_luck + (spec->>'luck')::integer where user_id = uid;
  elsif kind = 'mission' then
    update public.fco_dcss_players set missions = missions || jsonb_build_array(jsonb_build_object('tier', card->>'tier', 'need', spec->'need', 'done', 0, 'packs', spec->'packs'))
      where user_id = uid;
  elsif kind = 'gift' then
    select array_agg(c order by o) into colors from jsonb_array_elements_text(spec) with ordinality x(c, o);
    for i in 1 .. (tr->>'giftCount')::integer loop
      color := colors[1 + floor(random() * array_length(colors, 1))::integer]; -- chọn màu trước: random() trong where bị tính lại theo từng dòng
      select * into d from public.fco_dcss_discs where id = color;
      slot := public.fco_bilac_pick(6, d.weights);
      reward := d.rewards -> slot;
      if reward ? 'fc' then fc_won := fc_won + (reward->>'fc')::bigint; end if;
      rewards := rewards || jsonb_build_array(reward);
      prizes := prizes || jsonb_build_array(jsonb_build_object('disc', d.id, 'slot', slot, 'reward', reward));
    end loop;
  else
    raise exception 'FCO_BAD_COUNT' using errcode = '22023';
  end if;
  update public.fco_dcss_players set board = null, updated_at = now() where user_id = uid;
  if fc_won > 0 then perform public.fco_apply_fc(uid, fc_won, 'dcss_win', jsonb_build_object('tactic', 'gift')); end if;
  if jsonb_array_length(rewards) > 0 then
    granted := public.fco_inv_grant(uid, rewards, 'event', 'Đường chuyền siêu sao · Thẻ quà tặng', coalesce(nullif(public.fco_inv_reward_text(rewards), ''), 'Không có quà'));
  end if;
  return jsonb_build_object('card', card, 'prizes', prizes, 'state', public.fco_dcss_view(uid), 'wallet', public.fco_wallet_json(uid), 'save', granted);
end;
$$;

-- Chơi p_count lượt. p_special = dùng lượt chơi đặc biệt (1..100, không trả FC, không dùng phiếu); còn lại trả FC theo bảng giá 1 / 10 / 50 / 100,
-- p_coupon = % của 1 phiếu giảm giá đang có (giá sau giảm làm tròn lên). Thẻ nhân đôi áp cho các lượt đầu; nhiệm vụ cộng tiến độ, xong thì tự nhận gói.
create or replace function public.fco_dcss_play_ex(p_count integer, p_coupon integer default null, p_special boolean default false) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := public.fco_require_user(); st public.fco_dcss_players; rules jsonb := public.fco_dcss_rules();
  use_special boolean := coalesce(p_special, false); price integer := 0; cps integer[]; pos integer;
  ws integer[]; k integer; d public.fco_dcss_discs; slot integer; reward jsonb; pts integer; pts_won integer := 0; dbl boolean;
  shots jsonb := '[]'; grants jsonb := '[]'; fc_won bigint := 0; granted jsonb;
  m jsonb; keep jsonb := '[]'; finished jsonb := '[]'; detail text;
begin
  if not public.fco_dcss_open() then raise exception 'FCO_EVENT_CLOSED' using errcode = 'P0001'; end if;
  if p_count is null or p_count < 1 or p_count > 100 then raise exception 'FCO_BAD_COUNT' using errcode = '22023'; end if;
  if not use_special then
    select (p->>'price')::integer into price from jsonb_array_elements(rules->'prices') p where (p->>'count')::integer = p_count;
    if price is null then raise exception 'FCO_BAD_COUNT' using errcode = '22023'; end if;
  end if;
  -- Khoá ví trước: mọi lượt chơi / chọn thẻ của một tài khoản chạy lần lượt.
  perform public.fco_wallet_lock(uid);
  insert into public.fco_dcss_players (user_id) values (uid) on conflict (user_id) do nothing;
  select * into st from public.fco_dcss_players where user_id = uid for update;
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
    perform public.fco_apply_fc(uid, -price, 'dcss', jsonb_build_object('count', p_count, 'coupon', p_coupon));
  end if;
  select array_agg(disc_weight order by idx) into ws from public.fco_dcss_discs;
  for i in 1 .. p_count loop
    k := public.fco_bilac_pick(array_length(ws, 1), ws) + 1;
    select * into d from public.fco_dcss_discs where idx = k;
    slot := public.fco_bilac_pick(6, d.weights);
    reward := d.rewards -> slot;
    pts := (rules->'points'->>slot)::integer;
    dbl := i <= st.x2;
    if dbl then
      pts := pts * 2;
      reward := case
        when reward ? 'bp' then jsonb_set(reward, '{bp}', to_jsonb((reward->>'bp')::bigint * 2))
        when reward ? 'fc' then jsonb_set(reward, '{fc}', to_jsonb((reward->>'fc')::bigint * 2))
        when reward ? 'pack' then jsonb_set(reward, '{count}', to_jsonb(coalesce((reward->>'count')::integer, 1) * 2))
        else reward end;
    end if;
    pts_won := pts_won + pts;
    if reward ? 'fc' then fc_won := fc_won + (reward->>'fc')::bigint; end if;
    grants := grants || jsonb_build_array(reward);
    shots := shots || jsonb_build_array(jsonb_build_object('disc', d.id, 'slot', slot, 'points', pts, 'reward', reward, 'x2', dbl));
  end loop;
  for m in select value from jsonb_array_elements(st.missions) loop
    m := jsonb_set(m, '{done}', to_jsonb(least((m->>'need')::integer, (m->>'done')::integer + p_count)));
    if (m->>'done')::integer >= (m->>'need')::integer then
      finished := finished || jsonb_build_array(m);
      grants := grants || coalesce((select jsonb_agg(jsonb_build_object('pack', p, 'count', 1)) from jsonb_array_elements_text(m->'packs') p), '[]'::jsonb);
    else
      keep := keep || jsonb_build_array(m);
    end if;
  end loop;
  update public.fco_dcss_players set points = points + pts_won, plays = plays + p_count, first_done = first_done or not use_special,
    special = special - (case when use_special then p_count else 0 end), x2 = greatest(0, x2 - p_count), coupons = cps, missions = keep, updated_at = now()
    where user_id = uid;
  if fc_won > 0 then perform public.fco_apply_fc(uid, fc_won, 'dcss_win', jsonb_build_object('count', p_count)); end if;
  detail := coalesce(nullif(public.fco_inv_reward_text(grants), ''), 'Không có quà') || ' · +' || pts_won || ' điểm'
    || case when use_special then ' · lượt đặc biệt' else ' · −' || public.fco_inv_money(price) || ' FC' end
    || case when p_coupon is not null and not use_special then ' (thẻ giảm ' || p_coupon || '%)' else '' end
    || case when jsonb_array_length(finished) > 0 then ' · xong ' || jsonb_array_length(finished) || ' nhiệm vụ chiến thuật' else '' end;
  granted := public.fco_inv_grant(uid, grants, 'event', 'Đường chuyền siêu sao · ' || p_count || ' lượt', detail);
  return jsonb_build_object('plays', shots, 'paid', price, 'special', use_special, 'coupon', case when use_special then null else p_coupon end, 'missions', finished,
    'state', public.fco_dcss_view(uid), 'wallet', public.fco_wallet_json(uid), 'save', granted);
end;
$$;

create or replace function public.fco_dcss_play(p_count integer) returns jsonb
language sql security definer set search_path = '' as $$
  select public.fco_dcss_play_ex(p_count, null, false)
$$;

revoke all on function public.fco_dcss_tactic_rules(), public.fco_dcss_boards_earned(integer), public.fco_dcss_view(uuid) from public, anon, authenticated;
revoke all on function public.fco_dcss_config(), public.fco_dcss_play(integer), public.fco_dcss_play_ex(integer, integer, boolean),
  public.fco_dcss_tactic_draw(), public.fco_dcss_tactic_pick(integer) from public, anon;
grant execute on function public.fco_dcss_config(), public.fco_dcss_play(integer), public.fco_dcss_play_ex(integer, integer, boolean),
  public.fco_dcss_tactic_draw(), public.fco_dcss_tactic_pick(integer) to authenticated;

commit;