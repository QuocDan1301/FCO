begin;

-- Sự kiện G.O.A.T (2026-12-10) — LỊCH SỬ NHẬN QUÀ (người dùng: "thêm lịch sử nhận quà").
--   · Bảng fco_goat_log: mỗi lần bấm quay (1 / 10 / 100 lượt) 1 dòng — số lượt, FC đã trả, ô trúng từng lượt và QUÀ ĐÚNG LÚC QUAY
--     (quà trong ô đã đổi nhiều lần nên không suy ngược từ ô). Giữ 100 lần quay gần nhất mỗi tài khoản. Chỉ ghi từ lúc chạy file này.
--   · fco_goat_spin chép từ 202612100006_fco_goat_once_cells.sql, fco_goat_spin_many chép từ 202612100012_fco_goat_spin_100.sql — mỗi hàm chỉ thêm 1 dòng ghi.
--   · Người chơi đọc bằng fco_goat_history(): 100 lần quay gần nhất, mới nhất trước.
--   · Reset tài khoản: chép 202612100014_fco_account_reset_events.sql, thêm xoá lịch sử G.O.A.T.
-- Chạy sau 202612100015_fco_goat_reset_all.sql. Chạy lại được.

create table if not exists public.fco_goat_log (
  id bigserial primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  count integer not null check (count between 1 and 100),
  paid bigint not null default 0 check (paid >= 0),
  cells jsonb not null default '[]' check (jsonb_typeof(cells) = 'array'),
  rewards jsonb not null default '[]' check (jsonb_typeof(rewards) = 'array'),
  at timestamptz not null default now()
);
create index if not exists fco_goat_log_user on public.fco_goat_log(user_id, id desc);
alter table public.fco_goat_log enable row level security;
revoke all on public.fco_goat_log from anon, authenticated;
revoke all on sequence public.fco_goat_log_id_seq from anon, authenticated;

create or replace function public.fco_goat_log_add(p_uid uuid, p_count integer, p_paid bigint, p_cells jsonb, p_rewards jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare cut bigint;
begin
  if p_uid is null then return; end if;
  insert into public.fco_goat_log (user_id, count, paid, cells, rewards) values (p_uid, p_count, coalesce(p_paid, 0), coalesce(p_cells, '[]'), coalesce(p_rewards, '[]'));
  select id into cut from public.fco_goat_log where user_id = p_uid order by id desc offset 100 limit 1;
  if cut is not null then delete from public.fco_goat_log where user_id = p_uid and id <= cut; end if;
end;
$$;
revoke all on function public.fco_goat_log_add(uuid, integer, bigint, jsonb, jsonb) from public, anon, authenticated;

create or replace function public.fco_goat_history() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('at', l.at, 'count', l.count, 'paid', l.paid, 'cells', l.cells, 'rewards', l.rewards) order by l.id desc), '[]'::jsonb)
  from (select * from public.fco_goat_log where user_id = public.fco_require_user() order by id desc limit 100) l
$$;
revoke all on function public.fco_goat_history() from public, anon;
grant execute on function public.fco_goat_history() to authenticated;

create or replace function public.fco_goat_spin() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := public.fco_require_user(); w public.fco_wallets; st public.fco_goat_players; rules jsonb := public.fco_goat_rules();
  n integer := (rules->>'cells')::integer; price integer; cell smallint; done boolean; reward jsonb; granted jsonb; once boolean;
begin
  if not public.fco_goat_open() then raise exception 'FCO_EVENT_CLOSED' using errcode = 'P0001'; end if;
  -- Khoá ví trước: mọi lượt quay của một tài khoản chạy lần lượt.
  w := public.fco_wallet_lock(uid);
  insert into public.fco_goat_players (user_id) values (uid) on conflict (user_id) do nothing;
  select * into st from public.fco_goat_players where user_id = uid for update;
  price := (rules->'prices'->>least(coalesce(cardinality(st.hits), 0), n - 1))::integer;
  -- Chọn theo trọng số trong các ô CÒN QUAY ĐƯỢC (bỏ ô 'once' đã nhận): ô có −ln(U) / trọng số nhỏ nhất ⇒ P(ô i) = w_i / Σ w còn lại.
  select c::smallint into cell from generate_series(0, n - 1) c
   where not (c::smallint = any(st.claimed))
   order by -ln(1 - random()) / greatest(coalesce((rules->'weights'->>c)::numeric, 0), 1e-12) limit 1;
  if cell is null then raise exception 'FCO_EVENT_CLOSED' using errcode = 'P0001'; end if;
  perform public.fco_apply_fc(uid, -price, 'goat', jsonb_build_object('round', st.round, 'spin', cardinality(st.hits) + 1));
  once := rules->'once' @> to_jsonb(cell);
  done := cardinality(st.hits) + 1 >= n;
  update public.fco_goat_players set
    hits = case when done then '{}' else hits || cell end,
    round = case when done then round + 1 else round end,
    claimed = case when once and not (cell = any(claimed)) then claimed || cell else claimed end,
    spins = spins + 1, spent = spent + price, updated_at = now()
  where user_id = uid;
  reward := nullif(rules->'prizes'->cell, 'null'::jsonb);
  perform public.fco_goat_log_add(uid, 1, price, jsonb_build_array(cell), jsonb_build_array(coalesce(reward, 'null'::jsonb)));
  if reward is not null then
    granted := public.fco_inv_grant(uid, jsonb_build_array(reward), 'event', 'G.O.A.T · ô ' || (cell + 1),
      public.fco_inv_reward_text(jsonb_build_array(reward)) || ' · −' || public.fco_inv_money(price) || ' FC');
  end if;
  return jsonb_build_object('cell', cell, 'paid', price, 'done', done, 'round', st.round, 'reward', reward, 'save', granted,
    'state', public.fco_goat_view(uid), 'wallet', public.fco_wallet_json(uid));
end;
$$;
revoke all on function public.fco_goat_spin() from public, anon;
grant execute on function public.fco_goat_spin() to authenticated;

create or replace function public.fco_goat_spin_many(p_count integer) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := public.fco_require_user(); w public.fco_wallets; st public.fco_goat_players; rules jsonb := public.fco_goat_rules();
  n integer := (rules->>'cells')::integer; k integer; cell smallint; price integer; total integer := 0;
  v_hits smallint[]; v_claimed smallint[]; rnd integer; cells jsonb := '[]'; rewards jsonb := '[]'; got jsonb := '[]'; reward jsonb; granted jsonb;
begin
  if p_count is null or p_count < 1 or p_count > 100 then raise exception 'FCO_BAD_COUNT' using errcode = '22023'; end if;
  if not public.fco_goat_open() then raise exception 'FCO_EVENT_CLOSED' using errcode = 'P0001'; end if;
  -- Khoá ví trước: mọi lượt quay của một tài khoản chạy lần lượt.
  w := public.fco_wallet_lock(uid);
  insert into public.fco_goat_players (user_id) values (uid) on conflict (user_id) do nothing;
  select * into st from public.fco_goat_players where user_id = uid for update;
  v_hits := st.hits; v_claimed := st.claimed; rnd := st.round;
  for k in 1 .. p_count loop
    price := (rules->'prices'->>least(coalesce(cardinality(v_hits), 0), n - 1))::integer;
    cell := null;
    select c::smallint into cell from generate_series(0, n - 1) c
     where not (c::smallint = any(v_claimed))
     order by -ln(1 - random()) / greatest(coalesce((rules->'weights'->>c)::numeric, 0), 1e-12) limit 1;
    if cell is null then raise exception 'FCO_EVENT_CLOSED' using errcode = 'P0001'; end if;
    total := total + price;
    if rules->'once' @> to_jsonb(cell) and not (cell = any(v_claimed)) then v_claimed := v_claimed || cell; end if;
    if coalesce(cardinality(v_hits), 0) + 1 >= n then v_hits := '{}'; rnd := rnd + 1; else v_hits := v_hits || cell; end if;
    reward := nullif(rules->'prizes'->cell, 'null'::jsonb);
    cells := cells || to_jsonb(cell);
    rewards := rewards || jsonb_build_array(coalesce(reward, 'null'::jsonb));
    if reward is not null then got := got || jsonb_build_array(reward); end if;
  end loop;
  perform public.fco_apply_fc(uid, -total, 'goat', jsonb_build_object('round', st.round, 'count', p_count, 'cells', cells));
  update public.fco_goat_players set hits = v_hits, round = rnd, claimed = v_claimed,
    spins = spins + p_count, spent = spent + total, updated_at = now()
  where user_id = uid;
  perform public.fco_goat_log_add(uid, p_count, total, cells, rewards);
  if jsonb_array_length(got) > 0 then
    granted := public.fco_inv_grant(uid, got, 'event', 'G.O.A.T · quay ' || p_count || ' lần',
      public.fco_inv_reward_text(got) || ' · −' || public.fco_inv_money(total) || ' FC');
  end if;
  return jsonb_build_object('cells', cells, 'rewards', rewards, 'paid', total, 'save', granted,
    'state', public.fco_goat_view(uid), 'wallet', public.fco_wallet_json(uid));
end;
$$;
revoke all on function public.fco_goat_spin_many(integer) from public, anon;
grant execute on function public.fco_goat_spin_many(integer) to authenticated;

create or replace function public.fco_admin_account_reset(p_user uuid, p_reset_fc boolean default false) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare admin_id uuid := public.fco_require_admin(); w public.fco_wallets; old_data jsonb; remaining bigint;
begin
  if not exists (select 1 from auth.users where id = p_user) then raise exception 'FCO_USER_NOT_FOUND' using errcode = 'P0001'; end if;
  if p_reset_fc is null then raise exception 'Invalid reset option' using errcode = '22023'; end if;
  w := public.fco_wallet_lock(p_user);
  remaining := case when p_reset_fc then 0 else w.fc end;
  update public.fco_wallets set fc = remaining, event_points = 0, event_free = 0, event_paid = 0, event_missions = '{}',
    bilac_points = 0, bilac_claimed = '{}', checkin_day = 0,
    vqtg_pos = 0, vqtg_picks = 0, vqtg_tickets = 0, vqtg_tickets_at = null, vqtg_claimed = '{}',
    ctp_pos = 28, ctp_points = 0, ctp_free = 0, ctp_lucky = 1, ctp_claimed = '{}', ctp_card_chance = 0, ctp_card_luck = 0, ctp_badges = 0, ctp_draft_count = 0, updated_at = now()
  where user_id = p_user;
  select data into old_data from public.fco_game_saves where user_id = p_user for update;
  -- Chưa có bản lưu thì không có gì để xoá; lần đầu vào game sẽ tự tạo bản trống.
  if found then
    update public.fco_game_saves set revision = revision + 1, updated_at = now(), data =
      jsonb_build_object('version', 1, 'balance', 0, 'cards', '[]'::jsonb, 'history', '[]'::jsonb, 'unopened', '{}'::jsonb, 'daily', '', 'opened', 0, 'upgrades', 0,
        'sound', coalesce(old_data->'sound', 'false'::jsonb), 'reduced', coalesce(old_data->'reduced', 'false'::jsonb))
      || jsonb_strip_nulls(jsonb_build_object('reset', old_data->'reset', 'bpReset', old_data->'bpReset', 'quick', old_data->'quick', 'light', old_data->'light', 'codes', old_data->'codes'))
    where user_id = p_user;
  end if;
  delete from public.fco_ranks where user_id = p_user;
  delete from public.fco_ctp_pending where user_id = p_user;
  delete from public.fco_ctp_race_points where user_id = p_user;
  -- Đường chuyền siêu sao: điểm, lượt, Bảng chiến thuật, thẻ / phiếu / nhân đôi / nhiệm vụ, Vòng Quay, Thẻ Cơ Hội đang chờ, Huy Hiệu + số lần Tự chọn.
  delete from public.fco_dcss_players where user_id = p_user;
  -- Từ 202612100014: BXH điểm Đường chuyền siêu sao (ngày CHƯA chốt + tổng) và lịch sử chơi của sự kiện. Ngày đã chốt giữ nguyên (quà đã phát theo BXH cũ).
  delete from public.fco_dcss_day_points p where p.user_id = p_user
    and not exists (select 1 from public.fco_dcss_rank_days r where r.day = p.day and r.settled_at is not null);
  delete from public.fco_dcss_all_points where user_id = p_user;
  delete from public.fco_dcss_log where user_id = p_user;
  -- G.O.A.T: số lượt, vòng, ô C.Ronaldo / L.Messi đã nhận (claimed) — lần vào sau tự tạo dòng mới, hai ô đó quay ra lại được.
  delete from public.fco_goat_players where user_id = p_user;
  -- Từ 202612100016: lịch sử nhận quà G.O.A.T.
  delete from public.fco_goat_log where user_id = p_user;
  insert into public.fco_fc_ledger(user_id, delta, balance, reason, detail, actor)
  values (p_user, remaining - w.fc, remaining, 'reset', jsonb_build_object('resetFc', p_reset_fc), admin_id);
  return jsonb_build_object('reset', true, 'fc', remaining);
end;
$$;

notify pgrst, 'reload schema';

commit;
