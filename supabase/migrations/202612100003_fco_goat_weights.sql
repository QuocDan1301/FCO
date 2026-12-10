begin;

-- Sự kiện G.O.A.T (2026-12-10) — tỉ lệ quay trúng từng ô (người dùng: "10%, 50%, 15%, 15%, 20%, 15%, 50%, 15%, 5%, 0.1%,
-- điều chỉnh tỉ lệ quay trúng các ô lần lượt từ 1 đến 10").
--   · fco_goat_rules() thêm 'weights' (ô 1 … 10). Tổng 195,1 nên đây là TRỌNG SỐ: mỗi lượt chọn 1 ô trong các ô CHƯA trúng của vòng,
--     xác suất ô i = weights[i] / tổng weights các ô còn lại. Ví dụ lượt đầu: ô 2 / ô 7 ≈ 25,6%, ô 9 ≈ 2,6%, ô 10 ≈ 0,05%.
--   · Vòng vẫn đủ 10 ô (10 lượt = 10.000 FC), nên tỉ lệ quyết định ô nào ra sớm / muộn — ô 10 gần như luôn ra cuối.
--   · Quà và giá giữ như 202612100002_fco_goat_cell4_cell9_packs.sql; fco_goat_spin chỉ đổi cách chọn ô.
-- Chạy sau 202612100002_fco_goat_cell4_cell9_packs.sql. Chạy lại được.

create or replace function public.fco_goat_rules() returns jsonb language sql immutable set search_path = '' as $$
  select jsonb_build_object('cells', 10, 'prices', '[100,200,400,600,800,1000,1200,1500,2000,2200]'::jsonb,
    'prizes', '[{"pack":"goat-itm-ronaldo","count":1}, {"bp":50000000000}, {"bp":150000000000}, {"pack":"goat-prm-all-8","count":1}, {"bp":150000000000},
                {"pack":"goat-itm-messi","count":1}, {"bp":50000000000}, {"pack":"goat-itm-all-7-8","count":1}, {"pack":"goat-db-all","count":1}, {"bp":1000000000000}]'::jsonb,
    'weights', '[10, 50, 15, 15, 20, 15, 50, 15, 5, 0.1]'::jsonb)
$$;

revoke all on function public.fco_goat_rules() from public, anon, authenticated;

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
  -- Chọn theo trọng số trong các ô chưa trúng: lấy ô có −ln(U) / trọng số nhỏ nhất (U đều trong (0, 1]) ⇒ P(ô i) = w_i / Σ w còn lại.
  -- Trọng số ≤ 0 / thiếu coi như rất nhỏ: chỉ ra khi không còn ô nào khác.
  select c::smallint into cell from generate_series(0, n - 1) c
   where not (c::smallint = any(st.hits))
   order by -ln(1 - random()) / greatest(coalesce((rules->'weights'->>c)::numeric, 0), 1e-12) limit 1;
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

revoke all on function public.fco_goat_spin() from public, anon;
grant execute on function public.fco_goat_spin() to authenticated;

notify pgrst, 'reload schema';

commit;
