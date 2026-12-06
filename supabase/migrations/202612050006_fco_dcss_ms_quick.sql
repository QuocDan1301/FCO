begin;

-- Đường chuyền siêu sao · CHỌN NHANH quà mốc "chọn 1 trong 3" (người dùng 2026-12-05: "Thêm mở nhiều gói mốc nhanh giống sk cờ tỷ phú").
-- Chạy SAU 202612040020_fco_dcss_history.sql (dùng fco_dcss_ms_give bản có ghi Lịch sử nhận quà). Chạy lại được.
-- Như Cờ tỷ phú: mốc còn từ 2 lượt chọn trở lên thì người chơi đặt số lượt cho từng phần quà (−/+/Tất cả) rồi bấm "Nhận nhanh N lượt";
-- một lần gọi nhận tối đa 100 lượt (như fco_ctp_claim). Luật lượt giữ nguyên fco_dcss_ms_pick (202612040016_fco_dcss_milestones.sql):
--   · mốc 100 → 1.350: số lượt còn = số lần tổng điểm chạm mốc − số lần đã chọn ở mốc đó;
--   · mốc 750: dùng lượt chọn quà mốc 750 (mid_tokens).
-- Quà các lượt gộp lại (cùng gói cộng số lượng, BP cộng dồn) rồi phát 1 lần → kho máy chủ 1 dòng lịch sử, Lịch sử nhận quà (Quà tích luỹ) 1 dòng.
-- p_options: mỗi phần tử là 1 lượt, giá trị = phần quà 0 / 1 / 2 (vd {0,0,2} = 2 lượt quà 1 + 1 lượt quà 3).

create or replace function public.fco_dcss_ms_pick_many(p_points integer, p_options integer[]) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := public.fco_require_user(); st public.fco_dcss_players; rules jsonb := public.fco_dcss_ms_rules(); opts jsonb; mid boolean;
  n integer := coalesce(cardinality(p_options), 0); avail bigint; merged jsonb; granted jsonb; label text;
begin
  if not public.fco_dcss_open() then raise exception 'FCO_EVENT_CLOSED' using errcode = 'P0001'; end if;
  mid := p_points = (rules->'mid'->>'points')::integer;
  opts := case when mid then rules->'mid'->'pick' else rules->'picks'->(p_points::text) end;
  if opts is null or n < 1 or n > 100 or exists (select 1 from unnest(p_options) o where o is null or o < 0 or o >= jsonb_array_length(opts)) then
    raise exception 'FCO_DCSS_MS_BAD' using errcode = '22023';
  end if;
  perform public.fco_wallet_lock(uid);
  select * into st from public.fco_dcss_players where user_id = uid for update;
  if not found then raise exception 'FCO_DCSS_MS_LOCKED' using errcode = 'P0001'; end if;
  if mid then
    if st.mid_tokens < n then raise exception 'FCO_DCSS_MS_LOCKED' using errcode = 'P0001'; end if;
    update public.fco_dcss_players set mid_tokens = mid_tokens - n, updated_at = now() where user_id = uid;
  else
    avail := public.fco_dcss_ms_hits(p_points, (rules->>'round')::integer, st.points) - coalesce((st.ms_picked->>(p_points::text))::bigint, 0);
    if avail < n then raise exception 'FCO_DCSS_MS_LOCKED' using errcode = 'P0001'; end if;
    update public.fco_dcss_players set ms_picked = ms_picked || jsonb_build_object(p_points::text, coalesce((ms_picked->>(p_points::text))::bigint, 0) + n), updated_at = now()
      where user_id = uid;
  end if;
  -- Gộp quà: gói / phiếu / Thẻ Cơ Hội, Khí Vận cộng số lượng, BP và Huy Hiệu cộng dồn, thẻ cầu thủ (nếu có) giữ từng thẻ.
  with ch as (select o, count(*)::bigint c from unnest(p_options) o group by o),
  items as (select ch.c, x from ch cross join lateral jsonb_array_elements(opts->ch.o) x),
  parts as (
    select 1 k, x->>'pack' s, jsonb_build_object('pack', x->>'pack', 'count', sum(coalesce((x->>'count')::bigint, 1) * c)) r from items where x ? 'pack' group by x->>'pack'
    union all select 2, x->>'card', jsonb_build_object('card', x->>'card', 'count', sum(coalesce((x->>'count')::bigint, 1) * c)) from items where x ? 'card' group by x->>'card'
    union all select 3, lpad(x->>'voucher', 4, '0'), jsonb_build_object('voucher', (x->>'voucher')::integer, 'count', sum(coalesce((x->>'count')::bigint, 1) * c)) from items where x ? 'voucher' group by x->>'voucher'
    union all select 4, '', jsonb_build_object('badge', sum((x->>'badge')::bigint * c)) from items where x ? 'badge' having count(*) > 0
    union all select 5, '', x from items cross join lateral generate_series(1, c) where x ? 'player'
    union all select 6, '', jsonb_build_object('bp', sum((x->>'bp')::bigint * c)) from items where x ? 'bp' having count(*) > 0)
  select coalesce(jsonb_agg(r order by k, s), '[]') into merged from parts;
  select string_agg('quà ' || (o + 1) || ' × ' || c, ', ' order by o) into label from (select o, count(*) c from unnest(p_options) o group by o) t;
  granted := public.fco_dcss_ms_give(uid, merged, 'Đường chuyền siêu sao · Quà mốc ' || p_points || ' điểm · chọn nhanh ' || n || ' lượt (' || label || ')');
  return jsonb_build_object('points', p_points, 'options', to_jsonb(p_options), 'count', n, 'rewards', merged,
    'state', public.fco_dcss_view(uid), 'wallet', public.fco_wallet_json(uid), 'save', granted);
end;
$$;
revoke all on function public.fco_dcss_ms_pick_many(integer, integer[]) from public, anon;
grant execute on function public.fco_dcss_ms_pick_many(integer, integer[]) to authenticated;

commit;
