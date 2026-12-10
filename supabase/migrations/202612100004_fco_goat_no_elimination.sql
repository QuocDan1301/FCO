begin;

-- Sự kiện G.O.A.T (2026-12-10) — quay không loại ô (người dùng: "Từ giờ quay các ô không loại bỏ nữa").
--   · Mỗi lượt chọn trong CẢ 10 ô theo tỉ lệ 'weights' của fco_goat_rules() (202612100003_fco_goat_weights.sql):
--     P(ô i) = weights[i] / 195,1 ở MỌI lượt — ô đã trúng vẫn có thể ra lại (ô 2 / ô 7 ≈ 25,6%, ô 10 ≈ 0,05%).
--   · Giá giữ bậc thang cũ theo chu kỳ 10 lượt: lượt thứ k trong chu kỳ trả prices[k − 1] (100 … 2200), đủ 10 lượt = 10.000 FC
--     rồi chu kỳ mới (round + 1). fco_goat_players.hits giờ là các ô đã ra trong chu kỳ hiện tại (có thể trùng), chỉ để tính giá.
--   · Quà, giá, tỉ lệ giữ nguyên; chỉ đổi fco_goat_spin.
-- Chạy sau 202612100003_fco_goat_weights.sql. Chạy lại được.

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
  price := (rules->'prices'->>least(coalesce(cardinality(st.hits), 0), n - 1))::integer;
  perform public.fco_apply_fc(uid, -price, 'goat', jsonb_build_object('round', st.round, 'spin', cardinality(st.hits) + 1));
  -- Chọn theo trọng số trong CẢ 10 ô (không loại ô đã trúng): ô có −ln(U) / trọng số nhỏ nhất ⇒ P(ô i) = w_i / Σ w.
  select c::smallint into cell from generate_series(0, n - 1) c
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
