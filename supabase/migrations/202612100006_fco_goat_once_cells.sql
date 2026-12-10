begin;

-- Sự kiện G.O.A.T (2026-12-10) — ô thẻ C. Ronaldo / L. Messi chỉ trúng 1 lần (người dùng: "khi quay trúng thẻ cầu thủ Messi và Ronaldo
-- thì không quay trúng nữa").
--   · fco_goat_rules() thêm 'once': [0, 5] (ô 1 = gói C.Ronaldo ITM, ô 6 = gói L.Messi ITM).
--   · fco_goat_players.claimed: các ô 'once' tài khoản đã trúng — giữ MÃI (không reset theo chu kỳ 10 lượt). Lượt sau chọn theo
--     tỉ lệ 'weights' trong các ô còn lại (ô đã nhận bị loại, tỉ lệ các ô khác chia lại theo trọng số).
--   · Không truy được ai đã trúng trước migration này (hits chỉ giữ chu kỳ hiện tại) nên claimed bắt đầu rỗng — sự kiện chưa mở cho người chơi.
--   · Giá 200 FC / lượt, quà, tỉ lệ giữ như 202612100005_fco_goat_flat_price.sql.
-- Chạy sau 202612100005_fco_goat_flat_price.sql. Chạy lại được.

alter table public.fco_goat_players add column if not exists claimed smallint[] not null default '{}';

create or replace function public.fco_goat_rules() returns jsonb language sql immutable set search_path = '' as $$
  select jsonb_build_object('cells', 10, 'prices', '[200,200,200,200,200,200,200,200,200,200]'::jsonb,
    'prizes', '[{"pack":"goat-itm-ronaldo","count":1}, {"bp":50000000000}, {"bp":150000000000}, {"pack":"goat-prm-all-8","count":1}, {"bp":150000000000},
                {"pack":"goat-itm-messi","count":1}, {"bp":50000000000}, {"pack":"goat-itm-all-7-8","count":1}, {"pack":"goat-db-all","count":1}, {"bp":1000000000000}]'::jsonb,
    'weights', '[10, 50, 15, 15, 20, 15, 50, 15, 5, 0.1]'::jsonb,
    'once', '[0, 5]'::jsonb)
$$;

revoke all on function public.fco_goat_rules() from public, anon, authenticated;

create or replace function public.fco_goat_view(p_uid uuid) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'round', coalesce(p.round, 1), 'hits', coalesce(to_jsonb(p.hits), '[]'::jsonb), 'spins', coalesce(p.spins, 0), 'spent', coalesce(p.spent, 0),
    'claimed', coalesce(to_jsonb(p.claimed), '[]'::jsonb))
  from (select 1) one left join public.fco_goat_players p on p.user_id = p_uid
$$;

revoke all on function public.fco_goat_view(uuid) from public, anon, authenticated;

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

notify pgrst, 'reload schema';

commit;
