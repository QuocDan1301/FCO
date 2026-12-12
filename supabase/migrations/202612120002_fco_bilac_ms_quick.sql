begin;

-- Bi Lắc · CHỌN NHANH quà mốc (người dùng 2026-12-12: "Thêm cơ chế chọn nhanh các mốc quà"), như Cờ tỷ phú / Đường chuyền siêu sao
-- (202612050006_fco_dcss_ms_quick.sql): một lần gọi nhận nhiều lượt của MỘT mốc, tối đa 100 lượt.
--   · p_choices: mỗi phần tử là 1 lượt, giá trị = phần quà 0 / 1 / 2 / 3 của mốc (vd {0,0,2} = 2 lượt quà 1 + 1 lượt quà 3);
--     mốc chỉ có 1 phần quà thì mọi phần tử là 0.
--   · Luật lượt giữ nguyên fco_bilac_claim (bản 202611100013_fco_inventory_server.sql): số lượt được nhận = 1 + (điểm − điểm mốc) / 1.250
--     (mốc "nhận 1 lần" tối đa 1), trừ số lượt đã nhận; không đủ lượt cho cả lô thì không nhận lượt nào.
--   · Mốc vòng 1.250: lượt nhận ở đây cũng là lượt đổi Shop quà tích lũy đặc biệt (fco_bilac_shop_buy đọc cùng bilac_claimed).
--   · Quà các lượt gộp lại (cùng gói cộng số lượng, BP / FC cộng dồn) rồi phát 1 lần → kho máy chủ 1 dòng lịch sử.
-- fco_bilac_claim (nhận từng lượt) giữ nguyên. Chạy lại được.

create or replace function public.fco_bilac_claim_many(p_index integer, p_choices integer[]) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := public.fco_require_user(); w public.fco_wallets; m public.fco_bilac_milestones;
  n integer := coalesce(cardinality(p_choices), 0); opts jsonb; round_size bigint; reached bigint; done integer;
  claimed integer[]; merged jsonb; fc bigint; granted jsonb; label text;
begin
  w := public.fco_wallet_lock(uid);
  select * into m from public.fco_bilac_milestones where idx = p_index;
  if not found then raise exception 'FCO_MILESTONE_UNKNOWN' using errcode = '22023'; end if;
  opts := coalesce(m.options, jsonb_build_array(m.rewards));
  if n < 1 or n > 100 or exists (select 1 from unnest(p_choices) o where o is null or o < 0 or o >= jsonb_array_length(opts)) then
    raise exception 'FCO_MILESTONE_CHOICE' using errcode = '22023';
  end if;
  select max(points) into round_size from public.fco_bilac_milestones;
  reached := case when w.bilac_points < m.points then 0 when m.once then 1 else 1 + (w.bilac_points - m.points) / round_size end;
  done := coalesce(w.bilac_claimed[p_index + 1], 0);
  if reached = 0 then raise exception 'FCO_MILESTONE_LOCKED' using errcode = 'P0001'; end if;
  if done + n > reached then raise exception 'FCO_MILESTONE_CLAIMED' using errcode = 'P0001'; end if;
  claimed := array(select case when i = p_index + 1 then done + n else coalesce(w.bilac_claimed[i], 0) end
                   from generate_series(1, greatest(coalesce(array_upper(w.bilac_claimed, 1), 0), p_index + 1)) i order by i);
  update public.fco_wallets set bilac_claimed = claimed where user_id = uid;
  -- Gộp quà: gói cộng số lượng, FC / BP cộng dồn; loại quà khác (nếu có) giữ từng phần.
  with ch as (select o, count(*)::bigint c from unnest(p_choices) o group by o),
  items as (select ch.c, x from ch cross join lateral jsonb_array_elements(opts -> ch.o) x),
  parts as (
    select 1 k, x->>'pack' s, jsonb_build_object('pack', x->>'pack', 'count', sum(coalesce((x->>'count')::bigint, 1) * c)) r from items where x ? 'pack' group by x->>'pack'
    union all select 2, '', jsonb_build_object('fc', sum((x->>'fc')::bigint * c)) from items where x ? 'fc' and not x ? 'pack' having count(*) > 0
    union all select 3, '', jsonb_build_object('bp', sum((x->>'bp')::bigint * c)) from items where x ? 'bp' and not x ? 'pack' and not x ? 'fc' having count(*) > 0
    union all select 4, '', x from items cross join lateral generate_series(1, c) where not (x ? 'pack' or x ? 'fc' or x ? 'bp'))
  select coalesce(jsonb_agg(r order by k, s), '[]') into merged from parts;
  select coalesce(sum((r->>'fc')::bigint), 0) into fc from jsonb_array_elements(merged) r where r ? 'fc';
  if fc > 0 then perform public.fco_apply_fc(uid, fc, 'bilac_milestone', jsonb_build_object('index', p_index, 'count', n)); end if;
  select string_agg('quà ' || (o + 1) || ' × ' || c, ', ' order by o) into label from (select o, count(*) c from unnest(p_choices) o group by o) t;
  granted := public.fco_inv_grant(uid, merged, 'event', 'Bi Lắc · Quà mốc ' || m.points || ' điểm · nhận nhanh ' || n || ' lượt',
    public.fco_inv_reward_text(merged) || case when jsonb_array_length(opts) > 1 then ' (' || label || ')' else '' end);
  return jsonb_build_object('rewards', merged, 'count', n, 'wallet', public.fco_wallet_json(uid), 'save', granted);
end;
$$;
revoke all on function public.fco_bilac_claim_many(integer, integer[]) from public, anon;
grant execute on function public.fco_bilac_claim_many(integer, integer[]) to authenticated;

commit;