begin;

-- Đường chuyền siêu sao · VÒNG QUAY ĐẶC BIỆT (2026-12-04, theo 2 bảng người dùng gửi: "Quy đổi lượt quay" + "Thông tin quà tại Vòng Quay Đặc Biệt").
-- Chạy SAU 202612040005_fco_dcss_quick_pick.sql. Chạy lại được (bảng quà trở về số trong file này; số lượt đã chơi chỉ được nâng lên, không bị giảm).
--   · Mỗi 5 lượt chơi TRẢ FC (có hay không dùng thẻ giảm giá; lượt chơi đặc biệt không tính) mở 1 mốc: 5, 10, …, 50. Mốc 50 tặng thêm 1 lượt
--     (2 lượt quay) → tối đa 11 lượt quay cả sự kiện. Mốc đã mở phải bấm "CLICK ĐỂ NHẬN" (fco_dcss_wheel_claim) mới thành lượt quay.
--   · Quay (fco_dcss_wheel_spin, 1 / 5 / 11 lần): mỗi lần máy chủ chọn 1 trong 10 ô theo weight (phần vạn). BẢNG QUÀ KHÔNG GHI TỶ LỆ —
--     weight do tôi đặt bằng scripts/dcss-wheel-packs.mts (ô càng đắt càng khó trúng; giá trị TB ~117M BP mỗi lần quay), src/dcss-wheel.ts ghi cùng số.
--   · Quà FC vào ví (sổ cái 'dcss_win', chi tiết {"wheel": số lần quay}), gói vào kho máy chủ qua fco_inv_grant.
-- Lượt trả FC trước migration này được tính lại từ sổ cái FC (lý do 'dcss').

do $$
begin
  if (select count(*) from public.fco_cat_packs where id in ('dcssw-lwbb-114-8', 'dcssw-cc-all-11', 'dcssw-gce-111-9', 'dcssw-usp-122-5', 'dcssw-uu-117-6',
      'dcssw-bbgc-110-8', 'dcssw-wbbhg-109-78', 'dcssw-bbgc-107-8', 'dcssw-uu-118-5')) < 9 then
    raise exception 'Chưa có các gói dcssw-* trên máy chủ: đưa bản game mới lên → Quản trị FC → Đồng bộ dữ liệu, rồi chạy lại migration này.';
  end if;
end $$;

create table if not exists public.fco_dcss_wheel (
  idx smallint primary key check (idx between 1 and 10),
  reward jsonb not null check (jsonb_typeof(reward) = 'object'),
  weight integer not null check (weight > 0)
);
alter table public.fco_dcss_wheel enable row level security;
revoke all on public.fco_dcss_wheel from anon, authenticated;
insert into public.fco_dcss_wheel (idx, reward, weight) values
  (1, '{"pack":"dcssw-lwbb-114-8"}', 139),
  (2, '{"pack":"dcssw-cc-all-11"}', 3394),
  (3, '{"pack":"dcssw-gce-111-9"}', 196),
  (4, '{"pack":"dcssw-usp-122-5"}', 165),
  (5, '{"pack":"dcssw-uu-117-6"}', 285),
  (6, '{"fc":20}', 845),
  (7, '{"pack":"dcssw-bbgc-110-8"}', 474),
  (8, '{"pack":"dcssw-wbbhg-109-78"}', 2520),
  (9, '{"pack":"dcssw-bbgc-107-8"}', 1623),
  (10, '{"pack":"dcssw-uu-118-5"}', 359)
on conflict (idx) do update set reward = excluded.reward, weight = excluded.weight;

-- paid_plays = số lượt đã trả FC; wheel_claimed = bit (i-1) bật khi đã nhận mốc thứ i (5·i lượt); wheel_tickets = lượt quay chưa dùng; wheel_spins = đã quay.
alter table public.fco_dcss_players
  add column if not exists paid_plays integer not null default 0 check (paid_plays >= 0),
  add column if not exists wheel_claimed integer not null default 0 check (wheel_claimed between 0 and 1023),
  add column if not exists wheel_tickets integer not null default 0 check (wheel_tickets >= 0),
  add column if not exists wheel_spins integer not null default 0 check (wheel_spins >= 0);

update public.fco_dcss_players p set paid_plays = l.n
from (select user_id, sum(coalesce((detail->>'count')::integer, 0))::integer n from public.fco_fc_ledger where reason = 'dcss' and delta < 0 group by user_id) l
where l.user_id = p.user_id and l.n > p.paid_plays;

-- Hằng số (src/dcss-wheel.ts DCSS_WHEEL_RULES ghi cùng số — tests/dcss.test.ts so khớp).
create or replace function public.fco_dcss_wheel_rules() returns jsonb language sql immutable set search_path = '' as $$
  select '{"step": 5, "goals": [5, 10, 15, 20, 25, 30, 35, 40, 45, 50], "bonusAt": 50, "counts": [1, 5, 11]}'::jsonb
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
    'missions', coalesce(s.missions, '[]'::jsonb),
    'wheel', jsonb_build_object(
      'plays', coalesce(s.paid_plays, 0),
      'claimed', coalesce((select jsonb_agg(5 * i order by i) from generate_series(1, 10) i where coalesce(s.wheel_claimed, 0) & (1 << (i - 1)) <> 0), '[]'::jsonb),
      'tickets', coalesce(s.wheel_tickets, 0),
      'spins', coalesce(s.wheel_spins, 0)))
  from (select 1) one left join public.fco_dcss_players s on s.user_id = p_uid
$$;

create or replace function public.fco_dcss_config() returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare uid uuid := public.fco_require_user();
begin
  return jsonb_build_object('open', public.fco_dcss_open(), 'rules', public.fco_dcss_rules(), 'tactics', public.fco_dcss_tactic_rules(),
    'wheel', public.fco_dcss_wheel_rules(), 'state', public.fco_dcss_view(uid));
end;
$$;

-- Như 202612040004_fco_dcss_tactics.sql, thêm: lượt trả FC cộng vào paid_plays (tiến độ Vòng Quay Đặc Biệt).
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
  -- Khoá ví trước: mọi lượt chơi / chọn thẻ / vòng quay của một tài khoản chạy lần lượt.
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
    paid_plays = paid_plays + (case when use_special then 0 else p_count end),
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

-- Nhận lượt quay ở mốc p_goal (5, 10, …, 50); p_goal = null: nhận mọi mốc đã đạt mà chưa nhận. Mốc 50 cho 2 lượt.
create or replace function public.fco_dcss_wheel_claim(p_goal integer default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := public.fco_require_user(); st public.fco_dcss_players; wr jsonb := public.fco_dcss_wheel_rules();
  step integer := (wr->>'step')::integer; bonus_at integer := (wr->>'bonusAt')::integer;
  mask integer; got jsonb := '[]'; added integer := 0;
begin
  if not public.fco_dcss_open() then raise exception 'FCO_EVENT_CLOSED' using errcode = 'P0001'; end if;
  if p_goal is not null and not (wr->'goals') @> to_jsonb(p_goal) then raise exception 'FCO_BAD_COUNT' using errcode = '22023'; end if;
  perform public.fco_wallet_lock(uid);
  insert into public.fco_dcss_players (user_id) values (uid) on conflict (user_id) do nothing;
  select * into st from public.fco_dcss_players where user_id = uid for update;
  mask := st.wheel_claimed;
  for i in 1 .. jsonb_array_length(wr->'goals') loop
    continue when p_goal is not null and p_goal <> step * i;
    continue when st.paid_plays < step * i or mask & (1 << (i - 1)) <> 0;
    mask := mask | (1 << (i - 1));
    added := added + case when step * i = bonus_at then 2 else 1 end;
    got := got || to_jsonb(step * i);
  end loop;
  if added = 0 then raise exception 'FCO_DCSS_WHEEL_LOCKED' using errcode = 'P0001'; end if;
  update public.fco_dcss_players set wheel_claimed = mask, wheel_tickets = wheel_tickets + added, updated_at = now() where user_id = uid;
  return jsonb_build_object('claimed', got, 'tickets', added, 'state', public.fco_dcss_view(uid));
end;
$$;

-- Quay p_count lần (1 / 5 / 11), mỗi lần dùng 1 lượt quay. Trả từng ô trúng (slot 0..9 = thứ tự bảng quà).
create or replace function public.fco_dcss_wheel_spin(p_count integer) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := public.fco_require_user(); st public.fco_dcss_players; ws integer[]; rewards jsonb[]; slot integer; reward jsonb;
  spins jsonb := '[]'; grants jsonb := '[]'; fc_won bigint := 0; granted jsonb;
begin
  if not public.fco_dcss_open() then raise exception 'FCO_EVENT_CLOSED' using errcode = 'P0001'; end if;
  if p_count is null or not (public.fco_dcss_wheel_rules()->'counts') @> to_jsonb(p_count) then raise exception 'FCO_BAD_COUNT' using errcode = '22023'; end if;
  perform public.fco_wallet_lock(uid);
  insert into public.fco_dcss_players (user_id) values (uid) on conflict (user_id) do nothing;
  select * into st from public.fco_dcss_players where user_id = uid for update;
  if st.wheel_tickets < p_count then raise exception 'FCO_DCSS_NO_TICKET' using errcode = 'P0001'; end if;
  select array_agg(weight order by idx), array_agg(w.reward order by idx) into ws, rewards from public.fco_dcss_wheel w;
  for i in 1 .. p_count loop
    slot := public.fco_bilac_pick(array_length(ws, 1), ws);
    reward := rewards[slot + 1];
    if reward ? 'pack' then reward := reward || '{"count":1}'::jsonb; end if;
    if reward ? 'fc' then fc_won := fc_won + (reward->>'fc')::bigint; end if;
    grants := grants || jsonb_build_array(reward);
    spins := spins || jsonb_build_array(jsonb_build_object('slot', slot, 'reward', reward));
  end loop;
  update public.fco_dcss_players set wheel_tickets = wheel_tickets - p_count, wheel_spins = wheel_spins + p_count, updated_at = now() where user_id = uid;
  if fc_won > 0 then perform public.fco_apply_fc(uid, fc_won, 'dcss_win', jsonb_build_object('wheel', p_count)); end if;
  granted := public.fco_inv_grant(uid, grants, 'event', 'Đường chuyền siêu sao · Vòng Quay Đặc Biệt ' || p_count || ' lần',
    coalesce(nullif(public.fco_inv_reward_text(grants), ''), 'Không có quà'));
  return jsonb_build_object('spins', spins, 'state', public.fco_dcss_view(uid), 'wallet', public.fco_wallet_json(uid), 'save', granted);
end;
$$;

revoke all on function public.fco_dcss_wheel_rules(), public.fco_dcss_view(uuid) from public, anon, authenticated;
revoke all on function public.fco_dcss_config(), public.fco_dcss_play_ex(integer, integer, boolean), public.fco_dcss_wheel_claim(integer), public.fco_dcss_wheel_spin(integer) from public, anon;
grant execute on function public.fco_dcss_config(), public.fco_dcss_play_ex(integer, integer, boolean), public.fco_dcss_wheel_claim(integer), public.fco_dcss_wheel_spin(integer) to authenticated;

commit;