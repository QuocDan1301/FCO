begin;

-- Sự kiện G.O.A.T (2026-12-10) — nút quay 100 lần (người dùng: "Thêm nút quay 100 lần").
--   · fco_goat_spin_many(p_count) giờ nhận 1 … 100 (trước 1 … 10, 202612100007_fco_goat_spin_many.sql); game dùng 10 và 100.
--   · Luật giữ nguyên: đọc fco_goat_rules() hiện hành (202612100011_fco_goat_cell10_weight.sql — 200 FC / lượt, tỉ lệ theo weights,
--     ô 'once' C.Ronaldo / L.Messi trúng rồi thì các lượt sau, kể cả trong cùng 100 lượt, không ra nữa); trừ FC một lần cho cả 100 lượt
--     (không đủ FC thì không quay lượt nào), quà cộng một lần qua fco_inv_grant (gói cùng loại gộp "x n", BP cộng dồn).
-- Chạy sau 202612100011_fco_goat_cell10_weight.sql. Chạy lại được.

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

notify pgrst, 'reload schema';

commit;
