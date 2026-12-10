begin;

-- Sự kiện G.O.A.T (2026-12-09) — quà BP trong các ô của bảng 10 ô (người dùng: "ô số 2 là 50B, ô số 3 là 150B, ô số 4 là 200B, ô số 5 là 150B,
-- ô số 7 là 50B, ô số 8 là 150B, ô số 9 là 250B, ô số 10 là 1000B"; B = tỷ BP).
--   · Số ô = số hiện trên bảng (1 … 10, ô 1 trên cùng, theo chiều kim đồng hồ) = chỉ số máy chủ + 1.
--   · Ô 1 và ô 6 CHƯA có quà (người dùng chưa nói) → trúng chỉ đánh dấu ô như trước.
--   · Quà vào kho máy chủ qua fco_inv_grant (lịch sử loại 'event'); trả 'reward' + 'save' cho game.
--   · Giữ nguyên giá lượt quay của 202612090006_fco_goat_spin.sql (10 lượt = 10.000 FC). Chạy sau 202612090006. Chạy lại được.

create or replace function public.fco_goat_rules() returns jsonb language sql immutable set search_path = '' as $$
  select jsonb_build_object('cells', 10, 'prices', '[100,200,400,600,800,1000,1200,1500,2000,2200]'::jsonb,
    'prizes', '[null, {"bp":50000000000}, {"bp":150000000000}, {"bp":200000000000}, {"bp":150000000000},
                null, {"bp":50000000000}, {"bp":150000000000}, {"bp":250000000000}, {"bp":1000000000000}]'::jsonb)
$$;

create or replace function public.fco_goat_spin() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := public.fco_require_user(); w public.fco_wallets; st public.fco_goat_players; rules jsonb := public.fco_goat_rules();
  n integer := (rules->>'cells')::integer; price integer; cell smallint; done boolean; reward jsonb; granted jsonb;
begin
  if not public.fco_goat_open() then raise exception 'FCO_EVENT_CLOSED' using errcode = 'P0001'; end if;
  -- Khoá ví trước: mọi lượt quay của một tài khoản chạy lần lượt.
  w := public.fco_wallet_lock(uid);
  insert into public.fco_goat_players (user_id) values (uid) on conflict (user_id) do nothing;
  select * into st from public.fco_goat_players where user_id = uid for update;
  price := (rules->'prices'->>coalesce(cardinality(st.hits), 0))::integer;
  perform public.fco_apply_fc(uid, -price, 'goat', jsonb_build_object('round', st.round, 'spin', cardinality(st.hits) + 1));
  select c::smallint into cell from generate_series(0, n - 1) c where not (c::smallint = any(st.hits)) order by random() limit 1;
  done := cardinality(st.hits) + 1 >= n;
  update public.fco_goat_players set
    hits = case when done then '{}' else hits || cell end,
    round = case when done then round + 1 else round end,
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

revoke all on function public.fco_goat_rules() from public, anon, authenticated;
revoke all on function public.fco_goat_spin() from public, anon;
grant execute on function public.fco_goat_spin() to authenticated;

notify pgrst, 'reload schema';

commit;
