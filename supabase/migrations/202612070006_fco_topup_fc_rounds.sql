begin;

-- KHUYẾN MÃI FC nạp tích luỹ THEO VÒNG như quà mốc (người dùng 2026-12-07: "Gói x nạp fc sao không reset" → chọn "Qua hết mốc thì sang vòng mới").
-- Trước đây qua hết mốc KM FC là thôi, nạp tiếp không được cộng nữa.
--   · Một vòng dài bằng mốc KM cao nhất (fco_topup_fc_cycle()). Mốc m của vòng r (đếm từ 0) đạt khi tổng nạp trong sự kiện ≥ r × chu kỳ + m;
--     mỗi mốc mỗi vòng cộng một lần. Ví dụ mốc 100k / 500k / 1tr: tổng 1,6tr → đủ vòng 1 + mốc 100k, 500k vòng 2.
--   · Dùng chung fco_topup_gift_last_round / fco_topup_gift_max_rounds (tối đa 200 vòng) của 202612010005_fco_topup_gift_rounds.sql.
--   · fco_topup_tier_claims thêm cột round (0 = vòng 1); KM đã cộng trước bản này là vòng 1. Khoá chính (người, sự kiện, vòng, mốc).
--     Dòng "đợt 0" (KM theo đơn cũ, 202611220012_fco_topup_no_double_bonus.sql) vẫn chỉ chặn vòng 1.
--   · Tự cộng (trigger nạp) cộng mọi mốc của mọi vòng đã đạt mà chưa nhận; nút Nhận lấy vòng thấp nhất còn thiếu mốc đó.
--   · fco_topup_tiers_me trả thêm như fco_topup_gifts_me: totalVnd = tiến độ TRONG VÒNG, cumulativeVnd, round (từ 1), cycleVnd, recent.
--   · Cuối file CỘNG BÙ ngay cho ai trong sự kiện KM FC đang chạy đã nạp quá mốc cao nhất (các mốc vòng 2 trở đi trước đây bị bỏ qua).
-- Chạy SAU 202612070005_fco_my_serial.sql. Chạy lại được.

alter table public.fco_topup_tier_claims add column if not exists round integer not null default 0 check (round >= 0);
do $$
begin
  if not exists (select 1 from pg_constraint where conrelid = 'public.fco_topup_tier_claims'::regclass and contype = 'p'
      and pg_get_constraintdef(oid) like '%round%') then
    alter table public.fco_topup_tier_claims drop constraint if exists fco_topup_tier_claims_pkey;
    alter table public.fco_topup_tier_claims add constraint fco_topup_tier_claims_pkey primary key (user_id, event_id, round, min_vnd);
  end if;
end $$;

create or replace function public.fco_topup_fc_cycle() returns bigint
language sql stable security definer set search_path = '' as $$ select max(min_vnd) from public.fco_topup_tiers $$;

-- Mốc p_vnd vòng p_round đã nhận trong sự kiện chưa (vòng 1 còn tính dòng "đợt 0" nhận từ lúc sự kiện bắt đầu).
create or replace function public.fco_topup_tier_taken(p_uid uuid, p_event public.fco_topup_events, p_round integer, p_vnd bigint) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.fco_topup_tier_claims c where c.user_id = p_uid and c.min_vnd = p_vnd
    and ((c.event_id = p_event.id and c.round = p_round) or (p_round = 0 and c.event_id = 0 and c.claimed_at >= p_event.starts_at)))
$$;
-- Bản 3 tham số cũ = vòng 1.
create or replace function public.fco_topup_tier_taken(p_uid uuid, p_event public.fco_topup_events, p_vnd bigint) returns boolean
language sql stable security definer set search_path = '' as $$ select public.fco_topup_tier_taken(p_uid, p_event, 0, p_vnd) $$;

-- Cộng KM một mốc của một vòng (gọi khi đã khoá ví). Đã nhận thì không làm gì, trả false.
create or replace function public.fco_topup_fc_grant(p_uid uuid, p_event public.fco_topup_events, p_round integer, p_vnd bigint, p_bonus bigint, p_auto boolean) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  if public.fco_topup_tier_taken(p_uid, p_event, p_round, p_vnd) then return false; end if;
  insert into public.fco_topup_tier_claims (user_id, event_id, round, min_vnd, bonus_fc) values (p_uid, p_event.id, p_round, p_vnd, p_bonus) on conflict do nothing;
  if not found then return false; end if;
  if p_bonus > 0 then
    perform public.fco_apply_fc(p_uid, p_bonus, 'topup_bonus', jsonb_build_object('note', p_event.title || ' · mốc ' || public.fco_inv_money(p_vnd) || 'đ'
      || case when p_round > 0 then ' · vòng ' || (p_round + 1) else '' end || case when p_auto then ' · tự cộng' else '' end,
      'event', p_event.id, 'round', p_round + 1));
  end if;
  return true;
end;
$$;

-- Tự cộng mọi mốc của mọi vòng đã đạt (trigger nạp gọi, ví đã khoá trong cùng giao dịch).
create or replace function public.fco_topup_auto_award(p_uid uuid) returns integer
language plpgsql security definer set search_path = '' as $$
declare e public.fco_topup_events := public.fco_topup_event_now(); total bigint; cyc bigint; x record; n integer := 0;
begin
  if e.id is null or p_uid is null then return 0; end if;
  cyc := public.fco_topup_fc_cycle();
  if cyc is null then return 0; end if;
  total := public.fco_topup_event_vnd(p_uid, e);
  for x in select g.r, t.min_vnd, t.bonus_fc
      from generate_series(0, public.fco_topup_gift_last_round(total, cyc)) g(r) cross join public.fco_topup_tiers t
      where g.r * cyc + t.min_vnd <= total
        and not exists (select 1 from public.fco_topup_tier_claims c where c.user_id = p_uid and c.event_id = e.id and c.round = g.r and c.min_vnd = t.min_vnd)
      order by g.r, t.min_vnd loop
    if public.fco_topup_fc_grant(p_uid, e, x.r, x.min_vnd, x.bonus_fc, true) then n := n + 1; end if;
  end loop;
  return n;
end;
$$;

-- Nhận tay (dự phòng): vòng thấp nhất đã đạt mốc này mà chưa nhận.
create or replace function public.fco_topup_tier_claim(p_vnd bigint) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare uid uuid := public.fco_require_user(); e public.fco_topup_events := public.fco_topup_event_now(); t public.fco_topup_tiers;
  total bigint; cyc bigint; r integer;
begin
  if e.id is null or now() >= e.ends_at then raise exception 'FCO_TOPUP_NO_EVENT' using errcode = 'P0001'; end if;
  select * into t from public.fco_topup_tiers x where x.min_vnd = p_vnd;
  if not found then raise exception 'FCO_MILESTONE_NOT_FOUND' using errcode = 'P0001'; end if;
  perform public.fco_wallet_lock(uid);
  total := public.fco_topup_event_vnd(uid, e);
  if total < t.min_vnd then raise exception 'FCO_MILESTONE_NOT_REACHED' using errcode = 'P0001'; end if;
  cyc := public.fco_topup_fc_cycle();
  select g.r into r from generate_series(0, public.fco_topup_gift_last_round(total, cyc)) g(r)
    where g.r * cyc + t.min_vnd <= total and not public.fco_topup_tier_taken(uid, e, g.r, t.min_vnd)
    order by g.r limit 1;
  if r is null or not public.fco_topup_fc_grant(uid, e, r, t.min_vnd, t.bonus_fc, false) then
    raise exception 'FCO_MILESTONE_CLAIMED' using errcode = 'P0001';
  end if;
  return jsonb_build_object('vnd', t.min_vnd, 'bonus', t.bonus_fc, 'round', r + 1, 'wallet', public.fco_wallet_json(uid));
end;
$$;

-- Trang nạp: thanh mốc KM FC của vòng hiện tại (giống fco_topup_gifts_me).
create or replace function public.fco_topup_tiers_me() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare uid uuid := public.fco_require_user(); e public.fco_topup_events := public.fco_topup_event_now(); total bigint; cyc bigint; r integer;
begin
  if e.id is null then return jsonb_build_object('event', null, 'totalVnd', 0, 'cumulativeVnd', 0, 'round', 1, 'cycleVnd', null, 'tiers', '[]'::jsonb, 'recent', '[]'::jsonb); end if;
  total := public.fco_topup_event_vnd(uid, e);
  cyc := public.fco_topup_fc_cycle();
  r := public.fco_topup_gift_last_round(total, cyc);
  -- Vừa nạp tròn hết vòng: vẫn hiện vòng vừa xong (đủ mốc, đã cộng) tới khi nạp thêm.
  if r > 0 and total = r * cyc then r := r - 1; end if;
  return jsonb_build_object(
    'event', jsonb_build_object('id', e.id, 'title', e.title, 'startsAt', (extract(epoch from e.starts_at) * 1000)::bigint,
      'endsAt', (extract(epoch from e.ends_at) * 1000)::bigint,
      'claimUntil', (extract(epoch from e.ends_at + make_interval(days => public.fco_topup_claim_days())) * 1000)::bigint),
    'totalVnd', total - r * coalesce(cyc, 0), 'cumulativeVnd', total, 'round', r + 1, 'cycleVnd', cyc,
    'tiers', coalesce((select jsonb_agg(jsonb_build_object('vnd', t.min_vnd, 'bonus', t.bonus_fc,
        'claimed', public.fco_topup_tier_taken(uid, e, r, t.min_vnd)) order by t.min_vnd)
      from public.fco_topup_tiers t), '[]'::jsonb),
    'recent', coalesce((select jsonb_agg(jsonb_build_object('round', c.round + 1, 'vnd', c.min_vnd, 'bonus', c.bonus_fc,
        'at', (extract(epoch from c.claimed_at) * 1000)::bigint) order by c.claimed_at desc, c.round desc, c.min_vnd desc)
      from (select * from public.fco_topup_tier_claims c where c.user_id = uid and c.event_id = e.id
            order by c.claimed_at desc, c.round desc, c.min_vnd desc limit 30) c), '[]'::jsonb));
end;
$$;

revoke all on function public.fco_topup_fc_cycle(), public.fco_topup_tier_taken(uuid, public.fco_topup_events, integer, bigint),
  public.fco_topup_tier_taken(uuid, public.fco_topup_events, bigint),
  public.fco_topup_fc_grant(uuid, public.fco_topup_events, integer, bigint, bigint, boolean), public.fco_topup_auto_award(uuid) from public, anon, authenticated;
revoke all on function public.fco_topup_tiers_me(), public.fco_topup_tier_claim(bigint) from public, anon;
grant execute on function public.fco_topup_tiers_me(), public.fco_topup_tier_claim(bigint) to authenticated;

-- Cộng bù ngay: ai trong sự kiện KM FC đang chạy đã nạp qua mốc cao nhất thì nhận các mốc vòng mới.
do $$
declare e public.fco_topup_events := public.fco_topup_event_now(); u uuid; n integer := 0; fc bigint;
begin
  if e.id is null or now() >= e.ends_at then raise notice 'Không có sự kiện KM FC đang chạy — không cộng bù.'; return; end if;
  for u in select distinct l.user_id from public.fco_fc_ledger l where l.reason = 'admin' and l.delta > 0 and l.created_at >= e.starts_at loop
    perform public.fco_wallet_lock(u);
    n := n + public.fco_topup_auto_award(u);
  end loop;
  select coalesce(sum(bonus_fc), 0) into fc from public.fco_topup_tier_claims where event_id = e.id and round > 0;
  raise notice 'Đã cộng bù % mốc KM FC (theo vòng) trong sự kiện "%"; tổng KM vòng 2 trở đi của sự kiện: % FC.', n, e.title, fc;
end $$;

commit;
