-- Sự kiện Tuyển chọn siêu sao: CHỌN NHANH quà mốc (người dùng 2026-12-18 "như các sự kiện trước" — Bi Lắc 202612120002_fco_bilac_ms_quick.sql).
-- p_points = mốc chọn 1 trong N (100 … 1.650, hoặc 1.800 = mốc vòng), p_choices = phần quà của từng lượt (mỗi phần tử 0..N-1), 1–100 lượt mỗi lần gọi.
-- Quà gộp theo phần quà (nhân số lượng), trao một lần, ghi 1 dòng lịch sử 'accum'. Chạy sau 202612180005 … 202612180007.

create or replace function public.fco_tcss_claim_many(p_points integer, p_choices integer[]) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  uid uuid := public.fco_require_user(); st public.fco_tcss_players; data jsonb := public.fco_tcss_data(); rnd integer := (data->>'round')::integer;
  m jsonb; opts jsonb; avail integer; n integer := coalesce(cardinality(p_choices), 0); rewards jsonb := '[]'; picks jsonb := '{}'; k integer; c integer; save jsonb;
begin
  if n < 1 or n > 100 or array_position(p_choices, null) is not null then raise exception 'FCO_BAD_COUNT' using errcode = '22023'; end if;
  perform public.fco_wallet_lock(uid);
  perform public.fco_tcss_sync(uid);
  select * into st from public.fco_tcss_players where user_id = uid for update;
  if p_points = rnd then
    opts := data->'roundPrizes';
    avail := (st.points / rnd)::integer - st.round_used;
  else
    select x into m from jsonb_array_elements(data->'milestones') x where (x->>'points')::integer = p_points;
    if m is null then raise exception 'FCO_TCSS_BAD_MS' using errcode = '22023'; end if;
    opts := m->'options';
    avail := public.fco_tcss_ms_reach(st.points, p_points, coalesce((m->>'once')::boolean, false), st.paid_plays) - coalesce((st.ms->>p_points::text)::integer, 0);
  end if;
  if exists (select 1 from unnest(p_choices) x where x < 0 or x >= jsonb_array_length(opts)) then raise exception 'FCO_TCSS_BAD_MS' using errcode = '22023'; end if;
  if avail < n then raise exception 'FCO_TCSS_MS_NONE' using errcode = 'P0001'; end if;
  for k, c in select x, count(*)::integer from unnest(p_choices) x group by x order by x loop
    rewards := rewards || (select jsonb_agg(public.fco_tcss_times(r, c)) from jsonb_array_elements(opts->k) r);
    picks := picks || jsonb_build_object(k::text, c);
  end loop;
  if p_points = rnd then
    update public.fco_tcss_players set round_used = round_used + n, updated_at = now() where user_id = uid;
  else
    update public.fco_tcss_players set ms = ms || jsonb_build_object(p_points::text, coalesce((ms->>p_points::text)::integer, 0) + n), updated_at = now() where user_id = uid;
  end if;
  save := public.fco_tcss_give(uid, rewards, 'Tuyển chọn siêu sao · Quà mốc ' || public.fco_inv_money(p_points) || ' điểm · chọn nhanh ' || n || ' lượt',
    'accum', jsonb_build_object('points', p_points, 'picks', picks, 'times', n, 'rewards', rewards));
  return jsonb_build_object('rewards', rewards, 'save', save, 'state', public.fco_tcss_view(uid), 'wallet', public.fco_wallet_json(uid));
end;
$$;
revoke all on function public.fco_tcss_claim_many(integer, integer[]) from public, anon;
grant execute on function public.fco_tcss_claim_many(integer, integer[]) to authenticated;
