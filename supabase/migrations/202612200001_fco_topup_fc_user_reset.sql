begin;

-- RESET MỐC KHUYẾN MÃI FC NẠP TÍCH LUỸ RIÊNG TỪNG NGƯỜI (người dùng 2026-12-20: "Làm migration reset riêng từng người đi").
-- Trước bản này tiến độ KM FC = tổng nạp trong khung giờ sự kiện KM FC đang chạy (fco_topup_event_vnd), muốn về 0 chỉ có cách
-- kết thúc sự kiện cho tất cả mọi người.
--   · fco_topup_fc_resets (người, sự kiện): reset_at = mốc bắt đầu tính lại; base_round = vòng lưu sổ đầu tiên sau reset
--     (lớn hơn mọi vòng đã nhận trong sự kiện), nên các mốc nhận lại từ đầu mà không đụng sổ nhận cũ (sổ cũ giữ nguyên, không trả 2 lần).
--   · fco_topup_fc_vnd: tổng nạp tính từ max(đầu sự kiện, reset_at) theo giờ TẠO đơn như cũ — đơn tạo TRƯỚC lúc reset mà duyệt sau
--     không tính vào mốc mới (nên duyệt hết đơn chờ của người đó rồi mới reset).
--   · Tự cộng / nút Nhận / thanh trang nạp (fco_topup_auto_award, fco_topup_tier_claim, fco_topup_tiers_me của
--     202612070006_fco_topup_fc_rounds.sql) đổi sang tổng + vòng sau reset. Thanh hiện vòng đếm lại từ 1, "recent" chỉ lần cộng sau reset.
--   · CHỈ KM FC. Quà mốc nạp (sự kiện kind 'gift'), mốc nạp sự kiện Tạo thẻ, Top Đặc Huấn, hạng tài khoản vẫn dùng fco_topup_event_vnd / sổ nạp như cũ.
--   · Sự kiện KM FC mới không có dòng reset → mọi người tính từ đầu sự kiện như bình thường.
-- Dùng (SQL Editor):  select public.fco_topup_fc_reset_user('<user_id>');          -- reset
--                     select public.fco_topup_fc_reset_user('<user_id>', true);    -- hoàn tác lần reset gần nhất
-- Admin trong game / trang quản lý (cần mã 2 lớp): fco_admin_topup_fc_reset(p_user, p_undo).
-- Chạy SAU 202612070006_fco_topup_fc_rounds.sql. Chạy lại được.

create table if not exists public.fco_topup_fc_resets (
  user_id uuid not null references auth.users(id) on delete cascade,
  event_id bigint not null references public.fco_topup_events(id) on delete cascade,
  reset_at timestamptz not null,
  base_round integer not null check (base_round >= 0),
  prev_reset_at timestamptz,
  prev_base_round integer,
  reset_by uuid,
  primary key (user_id, event_id)
);
alter table public.fco_topup_fc_resets enable row level security;
revoke all on public.fco_topup_fc_resets from public, anon, authenticated;

-- Tổng tiền nạp tính cho KM FC của một người trong sự kiện (sau lần reset gần nhất nếu có).
create or replace function public.fco_topup_fc_vnd(p_uid uuid, p_event public.fco_topup_events) returns bigint
language sql stable security definer set search_path = '' as $$
  select greatest(coalesce(sum(public.fco_topup_vnd(l.delta, l.created_at)), 0), 0)::bigint
  from public.fco_fc_ledger l
  left join public.fco_topup_orders o on o.code = l.detail->>'order'
  where l.user_id = p_uid and l.reason = 'admin'
    and coalesce(o.created_at, l.created_at) >= greatest(p_event.starts_at,
      coalesce((select r.reset_at from public.fco_topup_fc_resets r where r.user_id = p_uid and r.event_id = p_event.id), p_event.starts_at))
    and coalesce(o.created_at, l.created_at) < p_event.ends_at
$$;

-- Vòng lưu sổ ứng với vòng 1 hiện tại của người đó (0 nếu chưa reset).
create or replace function public.fco_topup_fc_base(p_uid uuid, p_event public.fco_topup_events) returns integer
language sql stable security definer set search_path = '' as $$
  select coalesce((select r.base_round from public.fco_topup_fc_resets r where r.user_id = p_uid and r.event_id = p_event.id), 0)
$$;

-- Tự cộng mọi mốc của mọi vòng đã đạt sau reset (trigger nạp gọi, ví đã khoá trong cùng giao dịch).
create or replace function public.fco_topup_auto_award(p_uid uuid) returns integer
language plpgsql security definer set search_path = '' as $$
declare e public.fco_topup_events := public.fco_topup_event_now(); total bigint; cyc bigint; b integer; x record; n integer := 0;
begin
  if e.id is null or p_uid is null then return 0; end if;
  cyc := public.fco_topup_fc_cycle();
  if cyc is null then return 0; end if;
  total := public.fco_topup_fc_vnd(p_uid, e);
  b := public.fco_topup_fc_base(p_uid, e);
  for x in select g.r, t.min_vnd, t.bonus_fc
      from generate_series(0, public.fco_topup_gift_last_round(total, cyc)) g(r) cross join public.fco_topup_tiers t
      where g.r * cyc + t.min_vnd <= total
        and not exists (select 1 from public.fco_topup_tier_claims c where c.user_id = p_uid and c.event_id = e.id and c.round = b + g.r and c.min_vnd = t.min_vnd)
      order by g.r, t.min_vnd loop
    if public.fco_topup_fc_grant(p_uid, e, b + x.r, x.min_vnd, x.bonus_fc, true) then n := n + 1; end if;
  end loop;
  return n;
end;
$$;

-- Nhận tay (dự phòng): vòng thấp nhất (sau reset) đã đạt mốc này mà chưa nhận.
create or replace function public.fco_topup_tier_claim(p_vnd bigint) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare uid uuid := public.fco_require_user(); e public.fco_topup_events := public.fco_topup_event_now(); t public.fco_topup_tiers;
  total bigint; cyc bigint; b integer; r integer;
begin
  if e.id is null or now() >= e.ends_at then raise exception 'FCO_TOPUP_NO_EVENT' using errcode = 'P0001'; end if;
  select * into t from public.fco_topup_tiers x where x.min_vnd = p_vnd;
  if not found then raise exception 'FCO_MILESTONE_NOT_FOUND' using errcode = 'P0001'; end if;
  perform public.fco_wallet_lock(uid);
  total := public.fco_topup_fc_vnd(uid, e);
  if total < t.min_vnd then raise exception 'FCO_MILESTONE_NOT_REACHED' using errcode = 'P0001'; end if;
  cyc := public.fco_topup_fc_cycle();
  b := public.fco_topup_fc_base(uid, e);
  select g.r into r from generate_series(0, public.fco_topup_gift_last_round(total, cyc)) g(r)
    where g.r * cyc + t.min_vnd <= total and not public.fco_topup_tier_taken(uid, e, b + g.r, t.min_vnd)
    order by g.r limit 1;
  if r is null or not public.fco_topup_fc_grant(uid, e, b + r, t.min_vnd, t.bonus_fc, false) then
    raise exception 'FCO_MILESTONE_CLAIMED' using errcode = 'P0001';
  end if;
  return jsonb_build_object('vnd', t.min_vnd, 'bonus', t.bonus_fc, 'round', r + 1, 'wallet', public.fco_wallet_json(uid));
end;
$$;

-- Trang nạp: thanh mốc KM FC của vòng hiện tại, đếm lại từ lần reset gần nhất.
create or replace function public.fco_topup_tiers_me() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare uid uuid := public.fco_require_user(); e public.fco_topup_events := public.fco_topup_event_now(); total bigint; cyc bigint; b integer; r integer;
begin
  if e.id is null then return jsonb_build_object('event', null, 'totalVnd', 0, 'cumulativeVnd', 0, 'round', 1, 'cycleVnd', null, 'tiers', '[]'::jsonb, 'recent', '[]'::jsonb); end if;
  total := public.fco_topup_fc_vnd(uid, e);
  cyc := public.fco_topup_fc_cycle();
  b := public.fco_topup_fc_base(uid, e);
  r := public.fco_topup_gift_last_round(total, cyc);
  -- Vừa nạp tròn hết vòng: vẫn hiện vòng vừa xong (đủ mốc, đã cộng) tới khi nạp thêm.
  if r > 0 and total = r * cyc then r := r - 1; end if;
  return jsonb_build_object(
    'event', jsonb_build_object('id', e.id, 'title', e.title, 'startsAt', (extract(epoch from e.starts_at) * 1000)::bigint,
      'endsAt', (extract(epoch from e.ends_at) * 1000)::bigint,
      'claimUntil', (extract(epoch from e.ends_at + make_interval(days => public.fco_topup_claim_days())) * 1000)::bigint),
    'totalVnd', total - r * coalesce(cyc, 0), 'cumulativeVnd', total, 'round', r + 1, 'cycleVnd', cyc,
    'tiers', coalesce((select jsonb_agg(jsonb_build_object('vnd', t.min_vnd, 'bonus', t.bonus_fc,
        'claimed', public.fco_topup_tier_taken(uid, e, b + r, t.min_vnd)) order by t.min_vnd)
      from public.fco_topup_tiers t), '[]'::jsonb),
    'recent', coalesce((select jsonb_agg(jsonb_build_object('round', c.round - b + 1, 'vnd', c.min_vnd, 'bonus', c.bonus_fc,
        'at', (extract(epoch from c.claimed_at) * 1000)::bigint) order by c.claimed_at desc, c.round desc, c.min_vnd desc)
      from (select * from public.fco_topup_tier_claims c where c.user_id = uid and c.event_id = e.id and c.round >= b
            order by c.claimed_at desc, c.round desc, c.min_vnd desc limit 30) c), '[]'::jsonb));
end;
$$;

-- Reset (hoặc hoàn tác lần reset gần nhất) mốc KM FC của một người trong sự kiện KM FC đang chạy.
create or replace function public.fco_topup_fc_reset_user(p_user uuid, p_undo boolean default false, p_by uuid default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare e public.fco_topup_events := public.fco_topup_event_now(); old public.fco_topup_fc_resets; b integer; awarded integer := 0;
begin
  if e.id is null or now() >= e.ends_at then raise exception 'FCO_TOPUP_NO_EVENT' using errcode = 'P0001'; end if;
  if not exists (select 1 from auth.users where id = p_user) then raise exception 'FCO_USER_NOT_FOUND' using errcode = 'P0001'; end if;
  perform public.fco_wallet_lock(p_user);   -- cùng khoá với trigger tự cộng khi nạp
  select * into old from public.fco_topup_fc_resets where user_id = p_user and event_id = e.id for update;
  if coalesce(p_undo, false) then
    if old.user_id is null then raise exception 'FCO_TOPUP_NO_RESET' using errcode = 'P0001'; end if;
    if old.prev_reset_at is null then delete from public.fco_topup_fc_resets where user_id = p_user and event_id = e.id;
    else update public.fco_topup_fc_resets set reset_at = old.prev_reset_at, base_round = old.prev_base_round,
           prev_reset_at = null, prev_base_round = null, reset_by = p_by
         where user_id = p_user and event_id = e.id;
    end if;
    awarded := public.fco_topup_auto_award(p_user);   -- tiến độ cũ trở lại: cộng mốc nào đã đủ mà chưa nhận
  else
    select greatest(coalesce(max(c.round) + 1, 0), coalesce(old.base_round, 0), 1) into b
      from public.fco_topup_tier_claims c where c.user_id = p_user and c.event_id = e.id;
    insert into public.fco_topup_fc_resets (user_id, event_id, reset_at, base_round, reset_by) values (p_user, e.id, now(), b, p_by)
    on conflict (user_id, event_id) do update set prev_reset_at = public.fco_topup_fc_resets.reset_at,
      prev_base_round = public.fco_topup_fc_resets.base_round, reset_at = excluded.reset_at, base_round = excluded.base_round, reset_by = excluded.reset_by;
  end if;
  return jsonb_build_object('user', p_user, 'event', e.id, 'title', e.title, 'undo', coalesce(p_undo, false),
    'resetAt', (select floor(extract(epoch from r.reset_at) * 1000)::bigint from public.fco_topup_fc_resets r where r.user_id = p_user and r.event_id = e.id),
    'vnd', public.fco_topup_fc_vnd(p_user, e), 'awarded', awarded);
end;
$$;

create or replace function public.fco_admin_topup_fc_reset(p_user uuid, p_undo boolean default false) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare admin_id uuid := public.fco_require_admin();
begin
  return public.fco_topup_fc_reset_user(p_user, p_undo, admin_id);
end;
$$;

revoke all on function public.fco_topup_fc_vnd(uuid, public.fco_topup_events), public.fco_topup_fc_base(uuid, public.fco_topup_events),
  public.fco_topup_auto_award(uuid), public.fco_topup_fc_reset_user(uuid, boolean, uuid) from public, anon, authenticated;
revoke all on function public.fco_topup_tiers_me(), public.fco_topup_tier_claim(bigint), public.fco_admin_topup_fc_reset(uuid, boolean) from public, anon;
grant execute on function public.fco_topup_tiers_me(), public.fco_topup_tier_claim(bigint), public.fco_admin_topup_fc_reset(uuid, boolean) to authenticated;

notify pgrst, 'reload schema';

commit;
