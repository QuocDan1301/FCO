begin;

-- Quà mốc nạp tích luỹ THEO VÒNG (người dùng 2026-12-01: "có, làm theo vòng đi" — qua hết mốc thì bắt đầu lại, nạp đủ tiếp được nhận tiếp).
--   · Một vòng dài bằng mốc quà cao nhất (fco_topup_gift_cycle()). Tổng nạp trong sự kiện quà T: vòng 1 = 0 … mốc cao nhất, vòng 2 tiếp theo…
--     Mốc m của vòng r (đếm từ 0) đạt khi T ≥ r × chu kỳ + m. Mỗi mốc mỗi vòng nhận một lần.
--     Ví dụ mốc 50k / 100k / 200k / 500k: tổng 560k → đủ 4 mốc vòng 1 + mốc 50k vòng 2; nạp tới 1tr → đủ cả vòng 2.
--   · fco_topup_gift_claims thêm cột round (0 = vòng 1); quà đã trao trước bản này là vòng 1. Khoá chính (người, sự kiện, vòng, mốc).
--   · Tự trao (trigger nạp) trao mọi mốc của mọi vòng đã đạt mà chưa nhận; nút Nhận lấy vòng thấp nhất còn thiếu mốc đó.
--   · fco_topup_gifts_me: totalVnd = tiến độ TRONG VÒNG hiện tại (thanh mốc của game cũ vẫn đúng; nạp tròn hết vòng thì vẫn hiện vòng vừa xong),
--     thêm cumulativeVnd (tổng cả sự kiện),
--     round (vòng hiện tại, từ 1), cycleVnd, recent (30 lần trao gần nhất để báo "vừa trao").
--   · Tối đa 200 vòng mỗi sự kiện (chặn vòng lặp khi mốc cao nhất quá nhỏ).
--   · Admin đổi mốc cao nhất giữa sự kiện thì độ dài vòng đổi theo; mốc đã trao giữ nguyên.
-- Chạy SAU 202612010003_fco_topup_gift_events.sql. Chạy lại được.

alter table public.fco_topup_gift_claims add column if not exists round integer not null default 0 check (round >= 0);
do $$
begin
  if not exists (select 1 from pg_constraint where conrelid = 'public.fco_topup_gift_claims'::regclass and contype = 'p'
      and pg_get_constraintdef(oid) like '%round%') then
    alter table public.fco_topup_gift_claims drop constraint if exists fco_topup_gift_claims_pkey;
    alter table public.fco_topup_gift_claims add constraint fco_topup_gift_claims_pkey primary key (user_id, event_id, round, min_vnd);
  end if;
end $$;

create or replace function public.fco_topup_gift_cycle() returns bigint
language sql stable security definer set search_path = '' as $$ select max(min_vnd) from public.fco_topup_gift_tiers $$;
create or replace function public.fco_topup_gift_max_rounds() returns integer language sql immutable set search_path = '' as $$ select 200 $$;

-- Vòng cao nhất (đếm từ 0) mà tổng nạp đã chạm tới.
create or replace function public.fco_topup_gift_last_round(p_total bigint, p_cycle bigint) returns integer
language sql immutable set search_path = '' as $$
  select case when p_cycle is null or p_cycle <= 0 or p_total is null or p_total <= 0 then 0
    else least(p_total / p_cycle, (public.fco_topup_gift_max_rounds() - 1)::bigint)::integer end
$$;

-- Trao quà một mốc của một vòng (gọi khi đã khoá ví). Đã nhận thì không làm gì, trả false.
create or replace function public.fco_topup_gift_grant(p_uid uuid, p_event public.fco_topup_events, p_round integer, p_vnd bigint, p_rewards jsonb, p_auto boolean) returns boolean
language plpgsql security definer set search_path = '' as $$
declare queued jsonb; stp bigint; label text := public.fco_inv_money(p_vnd) || 'đ' || case when p_round > 0 then ' · vòng ' || (p_round + 1) else '' end;
begin
  insert into public.fco_topup_gift_claims (user_id, event_id, round, min_vnd, rewards, auto) values (p_uid, p_event.id, p_round, p_vnd, p_rewards, p_auto)
    on conflict do nothing;
  if not found then return false; end if;
  -- Gói + BP vào hàng chờ quà (game tự nhận vào kho); STP cộng thẳng vào ví.
  select jsonb_agg(x) filter (where not x ? 'stp'), coalesce(sum((x->>'stp')::bigint) filter (where x ? 'stp'), 0)
    into queued, stp from jsonb_array_elements(p_rewards) x;
  if queued is not null then
    insert into public.fco_admin_gifts (user_id, rewards, note) values (p_uid, queued, p_event.title || ' · quà mốc nạp ' || label);
  end if;
  if stp > 0 then
    perform public.fco_apply_stp(p_uid, stp, 'topup_milestone', jsonb_build_object('event', p_event.id, 'vnd', p_vnd, 'round', p_round + 1, 'note', p_event.title));
  end if;
  return true;
end;
$$;
drop function if exists public.fco_topup_gift_grant(uuid, public.fco_topup_events, bigint, jsonb, boolean);

-- Tự trao mọi mốc của mọi vòng vừa đạt (gọi từ trigger nạp, ví đã khoá trong cùng giao dịch). Chỉ đọc sổ nhận để lọc, không ghi thử.
create or replace function public.fco_topup_gift_award(p_uid uuid) returns integer
language plpgsql security definer set search_path = '' as $$
declare e public.fco_topup_events := public.fco_topup_gift_event_now(); total bigint; cyc bigint; x record; n integer := 0;
begin
  if e.id is null or p_uid is null then return 0; end if;
  cyc := public.fco_topup_gift_cycle();
  if cyc is null then return 0; end if;
  total := public.fco_topup_event_vnd(p_uid, e);
  for x in select g.r, t.min_vnd, t.rewards
      from generate_series(0, public.fco_topup_gift_last_round(total, cyc)) g(r) cross join public.fco_topup_gift_tiers t
      where g.r * cyc + t.min_vnd <= total
        and not exists (select 1 from public.fco_topup_gift_claims c where c.user_id = p_uid and c.event_id = e.id and c.round = g.r and c.min_vnd = t.min_vnd)
      order by g.r, t.min_vnd loop
    if public.fco_topup_gift_grant(p_uid, e, x.r, x.min_vnd, x.rewards, true) then n := n + 1; end if;
  end loop;
  return n;
end;
$$;

-- Trang nạp: thanh mốc quà của vòng hiện tại.
create or replace function public.fco_topup_gifts_me() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare uid uuid := public.fco_require_user(); e public.fco_topup_events := public.fco_topup_gift_event_now(); total bigint; cyc bigint; r integer;
begin
  if e.id is null then return jsonb_build_object('event', null, 'totalVnd', 0, 'cumulativeVnd', 0, 'round', 1, 'cycleVnd', null, 'tiers', '[]'::jsonb, 'recent', '[]'::jsonb); end if;
  total := public.fco_topup_event_vnd(uid, e);
  cyc := public.fco_topup_gift_cycle();
  r := public.fco_topup_gift_last_round(total, cyc);
  -- Vừa nạp tròn hết vòng (tổng = r × chu kỳ): vẫn hiện vòng vừa xong (đủ mốc, đã trao) tới khi nạp thêm.
  if r > 0 and total = r * cyc then r := r - 1; end if;
  return jsonb_build_object(
    'event', jsonb_build_object('id', e.id, 'title', e.title, 'startsAt', (extract(epoch from e.starts_at) * 1000)::bigint,
      'endsAt', (extract(epoch from e.ends_at) * 1000)::bigint,
      'claimUntil', (extract(epoch from e.ends_at + make_interval(days => public.fco_topup_claim_days())) * 1000)::bigint),
    'totalVnd', total - r * coalesce(cyc, 0), 'cumulativeVnd', total, 'round', r + 1, 'cycleVnd', cyc,
    'tiers', coalesce((select jsonb_agg(jsonb_build_object('vnd', t.min_vnd,
        'rewards', coalesce(c.rewards, t.rewards), 'claimed', c.user_id is not null) order by t.min_vnd)
      from public.fco_topup_gift_tiers t
      left join public.fco_topup_gift_claims c on c.user_id = uid and c.event_id = e.id and c.round = r and c.min_vnd = t.min_vnd), '[]'::jsonb),
    'recent', coalesce((select jsonb_agg(jsonb_build_object('round', c.round + 1, 'vnd', c.min_vnd, 'rewards', c.rewards,
        'at', (extract(epoch from c.claimed_at) * 1000)::bigint) order by c.claimed_at desc, c.round desc, c.min_vnd desc)
      from (select * from public.fco_topup_gift_claims c where c.user_id = uid and c.event_id = e.id
            order by c.claimed_at desc, c.round desc, c.min_vnd desc limit 30) c), '[]'::jsonb));
end;
$$;

-- Nhận tay (dự phòng): vòng thấp nhất đã đạt mốc này mà chưa nhận.
create or replace function public.fco_topup_gift_claim(p_vnd bigint) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare uid uuid := public.fco_require_user(); e public.fco_topup_events := public.fco_topup_gift_event_now(); t public.fco_topup_gift_tiers;
  total bigint; cyc bigint; r integer;
begin
  if e.id is null or now() >= e.ends_at then raise exception 'FCO_TOPUP_NO_EVENT' using errcode = 'P0001'; end if;
  select * into t from public.fco_topup_gift_tiers x where x.min_vnd = p_vnd;
  if not found then raise exception 'FCO_MILESTONE_NOT_FOUND' using errcode = 'P0001'; end if;
  perform public.fco_wallet_lock(uid);
  total := public.fco_topup_event_vnd(uid, e);
  if total < t.min_vnd then raise exception 'FCO_MILESTONE_NOT_REACHED' using errcode = 'P0001'; end if;
  cyc := public.fco_topup_gift_cycle();
  select g.r into r from generate_series(0, public.fco_topup_gift_last_round(total, cyc)) g(r)
    where g.r * cyc + t.min_vnd <= total
      and not exists (select 1 from public.fco_topup_gift_claims c where c.user_id = uid and c.event_id = e.id and c.round = g.r and c.min_vnd = t.min_vnd)
    order by g.r limit 1;
  if r is null or not public.fco_topup_gift_grant(uid, e, r, t.min_vnd, t.rewards, false) then
    raise exception 'FCO_MILESTONE_CLAIMED' using errcode = 'P0001';
  end if;
  return jsonb_build_object('vnd', t.min_vnd, 'round', r + 1, 'rewards', t.rewards, 'wallet', public.fco_wallet_json(uid));
end;
$$;

revoke all on function public.fco_topup_gift_cycle(), public.fco_topup_gift_max_rounds(), public.fco_topup_gift_last_round(bigint, bigint),
  public.fco_topup_gift_grant(uuid, public.fco_topup_events, integer, bigint, jsonb, boolean), public.fco_topup_gift_award(uuid) from public, anon, authenticated;
revoke all on function public.fco_topup_gifts_me(), public.fco_topup_gift_claim(bigint) from public, anon;
grant execute on function public.fco_topup_gifts_me(), public.fco_topup_gift_claim(bigint) to authenticated;

-- Trao bù ngay: ai đang trong sự kiện quà và đã sang vòng 2 trở đi thì nhận các mốc vòng mới (trước đây bị bỏ qua).
do $$
declare e public.fco_topup_events := public.fco_topup_gift_event_now(); u uuid; n integer := 0;
begin
  if e.id is null or now() >= e.ends_at then raise notice 'Không có sự kiện quà mốc đang chạy — không trao bù.'; return; end if;
  for u in select distinct l.user_id from public.fco_fc_ledger l where l.reason = 'admin' and l.delta > 0 and l.created_at >= e.starts_at loop
    perform public.fco_wallet_lock(u);
    n := n + public.fco_topup_gift_award(u);
  end loop;
  raise notice 'Đã trao bù % mốc quà (theo vòng) trong sự kiện "%".', n, e.title;
end $$;

commit;