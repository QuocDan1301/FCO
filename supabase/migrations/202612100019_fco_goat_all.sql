begin;

-- Sự kiện G.O.A.T — FILE GỘP (người dùng 2026-12-10: "hãy gộp tất cả lại cho tôi").
-- Một file dựng TRẠNG THÁI CUỐI của cả sự kiện, thay cho việc chạy lần lượt 17 file:
--   202612090006_fco_goat_spin.sql, 202612090007_fco_goat_prizes.sql, 202612090008_fco_goat_pack_prizes.sql,
--   202612100001_fco_goat_cell8_itm.sql, 202612100002_fco_goat_cell4_cell9_packs.sql, 202612100003_fco_goat_weights.sql,
--   202612100004_fco_goat_no_elimination.sql, 202612100005_fco_goat_flat_price.sql, 202612100006_fco_goat_once_cells.sql,
--   202612100007_fco_goat_spin_many.sql, 202612100008_fco_goat_cell3_cell5_50b.sql, 202612100009_fco_goat_bp_30b.sql,
--   202612100010_fco_goat_bp_20b.sql, 202612100011_fco_goat_cell10_weight.sql, 202612100012_fco_goat_spin_100.sql,
--   202612100013_fco_goat_bp_15b.sql, 202612100016_fco_goat_history.sql.
-- Mỗi phần chép NGUYÊN VĂN từ bản mới nhất của nó (ghi nguồn ở từng mục) — không đổi luật, không đổi hàm.
--   · Luật hiện hành: 10 ô, 200 FC / lượt; quà ô 1 gói C.Ronaldo ITM · ô 2/3/5/7 15B BP · ô 4 gói PRIME All (+8) · ô 6 gói L.Messi ITM ·
--     ô 8 gói ITM All (+7~+8) · ô 9 gói DB All · ô 10 1000B BP; trọng số [10, 50, 15, 15, 20, 15, 50, 15, 5, 1]; ô 1 và ô 6 chỉ trúng 1 lần.
--   · Quay 1 / nhiều lượt (1–100), lịch sử nhận quà 100 lần gần nhất, reset tài khoản xoá cả tiến trình + lịch sử G.O.A.T.
-- Cũng thay luôn 202612100014_fco_account_reset_events.sql (chỉ có hàm fco_admin_account_reset, bản mới hơn nằm trong file này): máy MỚI bỏ qua
-- file 0014 — chạy nó trước khi có bảng G.O.A.T sẽ báo "Chưa có bảng fco_goat_players" và tự huỷ, không hại gì.
-- KHÔNG gồm 202612100015_fco_goat_reset_all.sql (lệnh xoá tiến trình mọi tài khoản — chỉ chạy riêng khi muốn reset).
-- KHÔNG mở sự kiện: trạng thái đóng / mở (fco_goat_state) giữ nguyên nếu đã có; mở bằng
--   update public.fco_goat_state set open = true where id = 1;   và EVENT_GOAT_ENABLED = true trong src/config.ts.
-- Máy chủ ĐÃ chạy đủ các file trên thì chạy file này cũng không đổi gì (mọi lệnh đều "if not exists" / "create or replace").
-- Máy chủ MỚI: chạy file này thay cho 17 file trên. Cần có sẵn ví / kho máy chủ (fco_wallets, fco_inv_grant…), các gói goat-* trong
-- fco_cat_packs (đồng bộ từ trang Quản trị) và bảng Đường chuyền siêu sao (fco_admin_account_reset xoá cả dữ liệu sự kiện đó).
-- Chạy sau 202612100018_fco_tier_permanent.sql. Chạy lại được.

-- ── Bảng (202612090006_fco_goat_spin.sql + cột claimed của 202612100006_fco_goat_once_cells.sql) ──
create table if not exists public.fco_goat_state (
  id integer primary key default 1 check (id = 1),
  open boolean not null default false
);
-- Tiến trình từng tài khoản: vòng hiện tại, các ô đã trúng trong vòng (0–9, theo thứ tự trúng), tổng lượt / FC đã trả.
create table if not exists public.fco_goat_players (
  user_id uuid primary key references auth.users(id) on delete cascade,
  round integer not null default 1 check (round >= 1),
  hits smallint[] not null default '{}',
  spins integer not null default 0 check (spins >= 0),
  spent bigint not null default 0 check (spent >= 0),
  updated_at timestamptz not null default now()
);
alter table public.fco_goat_state enable row level security;
alter table public.fco_goat_players enable row level security;
revoke all on public.fco_goat_state, public.fco_goat_players from anon, authenticated;
insert into public.fco_goat_state (id, open) values (1, false) on conflict (id) do nothing;
alter table public.fco_goat_players add column if not exists claimed smallint[] not null default '{}';

-- ── Luật: giá, quà, trọng số, ô chỉ trúng 1 lần (202612100013_fco_goat_bp_15b.sql) ──
create or replace function public.fco_goat_rules() returns jsonb language sql immutable set search_path = '' as $$
  select jsonb_build_object('cells', 10, 'prices', '[200,200,200,200,200,200,200,200,200,200]'::jsonb,
    'prizes', '[{"pack":"goat-itm-ronaldo","count":1}, {"bp":15000000000}, {"bp":15000000000}, {"pack":"goat-prm-all-8","count":1}, {"bp":15000000000},
                {"pack":"goat-itm-messi","count":1}, {"bp":15000000000}, {"pack":"goat-itm-all-7-8","count":1}, {"pack":"goat-db-all","count":1}, {"bp":1000000000000}]'::jsonb,
    'weights', '[10, 50, 15, 15, 20, 15, 50, 15, 5, 1]'::jsonb,
    'once', '[0, 5]'::jsonb)
$$;

-- ── Mở / đóng, trạng thái người chơi, cấu hình (202612090006_fco_goat_spin.sql; fco_goat_view từ 202612100006_fco_goat_once_cells.sql) ──
create or replace function public.fco_goat_open() returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce((select open from public.fco_goat_state where id = 1), false)
      or (exists (select 1 from public.fco_admins a where a.user_id = auth.uid()) and coalesce(auth.jwt()->>'aal', '') = 'aal2')
$$;

create or replace function public.fco_goat_view(p_uid uuid) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'round', coalesce(p.round, 1), 'hits', coalesce(to_jsonb(p.hits), '[]'::jsonb), 'spins', coalesce(p.spins, 0), 'spent', coalesce(p.spent, 0),
    'claimed', coalesce(to_jsonb(p.claimed), '[]'::jsonb))
  from (select 1) one left join public.fco_goat_players p on p.user_id = p_uid
$$;

create or replace function public.fco_goat_config() returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare uid uuid := public.fco_require_user();
begin
  return jsonb_build_object('open', public.fco_goat_open(), 'rules', public.fco_goat_rules(), 'state', public.fco_goat_view(uid));
end;
$$;

revoke all on function public.fco_goat_rules(), public.fco_goat_open(), public.fco_goat_view(uuid) from public, anon, authenticated;
revoke all on function public.fco_goat_config() from public, anon;
grant execute on function public.fco_goat_config() to authenticated;

-- ── Lịch sử nhận quà, quay 1 lượt, quay nhiều lượt, reset tài khoản (202612100016_fco_goat_history.sql) ──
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
revoke all on function public.fco_admin_account_reset(uuid, boolean) from public, anon;
grant execute on function public.fco_admin_account_reset(uuid, boolean) to authenticated;

notify pgrst, 'reload schema';

commit;
