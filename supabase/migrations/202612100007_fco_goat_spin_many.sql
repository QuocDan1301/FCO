begin;

-- Sự kiện G.O.A.T (2026-12-10) — nút quay 10 lần (người dùng: "Thêm nút quay 10 lần").
--   · fco_goat_spin_many(p_count) quay liền p_count lượt (1 … 10; game dùng 10) trong MỘT giao dịch, cùng luật fco_goat_spin
--     (202612100006_fco_goat_once_cells.sql): giá theo prices (200 FC / lượt), chọn ô theo weights trong các ô còn quay được,
--     ô 'once' (C.Ronaldo / L.Messi) trúng rồi thì các lượt SAU trong cùng 10 lượt cũng không ra nữa.
--   · Trừ FC một lần (tổng 10 lượt, sổ FC 'goat', detail count); không đủ FC thì không quay lượt nào (FCO_NOT_ENOUGH_FC).
--   · Quà cả 10 lượt cộng một lần qua fco_inv_grant (lịch sử: 1 dòng "G.O.A.T · quay 10 lần").
--   · Trả: cells (ô từng lượt, theo thứ tự), rewards (quà từng lượt), paid (tổng FC), save, state, wallet.
-- Chạy sau 202612100006_fco_goat_once_cells.sql. Chạy lại được.

create or replace function public.fco_goat_spin_many(p_count integer) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := public.fco_require_user(); w public.fco_wallets; st public.fco_goat_players; rules jsonb := public.fco_goat_rules();
  n integer := (rules->>'cells')::integer; k integer; cell smallint; price integer; total integer := 0;
  v_hits smallint[]; v_claimed smallint[]; rnd integer; cells jsonb := '[]'; rewards jsonb := '[]'; got jsonb := '[]'; reward jsonb; granted jsonb;
begin
  if p_count is null or p_count < 1 or p_count > 10 then raise exception 'FCO_BAD_COUNT' using errcode = '22023'; end if;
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
