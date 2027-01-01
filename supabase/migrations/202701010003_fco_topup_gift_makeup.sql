begin;

-- Bù quà mốc nạp cho người đã nạp TRƯỚC khi admin đổi quà (người dùng 2027-01-01 "tôi vừa thay đổi gói quà km, lệnh bù những tài khoản đã nạp trước đó").
-- File này chỉ tạo lệnh và cho XEM TRƯỚC danh sách ở kết quả, CHƯA phát gì. Xem đúng rồi thì chạy riêng dòng này để phát:
--     select * from public.fco_topup_gift_makeup(true);
--   · So quà đang đặt ở từng mốc với quà người chơi đã nhận ở mốc đó, chỉ phát PHẦN CÒN THIẾU theo từng loại:
--     trước 1 gói A, giờ 3 gói A → bù 2 gói A. Trước gói A, giờ đổi thành gói B → bù gói B, gói A đã nhận không lấy lại.
--     Quà mới ít hơn quà cũ thì không bù và không trừ.
--   · Mốc mới thêm mà người chơi đã nạp đủ: phát cả mốc.
--   · Tính theo sự kiện quà đang chạy (hết rồi thì sự kiện gần nhất); muốn sự kiện khác: fco_topup_gift_makeup(true, <mã sự kiện>).
--   · Phát xong ghi lại vào sổ đã nhận, chạy lại không phát lần hai. Lần sau đổi quà tiếp thì chạy lại đúng lệnh trên là bù tiếp.
--   · Gói và BP vào Quà từ Admin (game tự nhận), STP vào ví, pack vào Sổ sưu tầm. Không đụng FC khuyến mãi, Đã nạp, doanh thu.
-- Chạy sau 202612310003_fco_topup_gift_album.sql. Chạy lại được. Không cần Đồng bộ dữ liệu.

do $$ begin
  if to_regclass('public.fco_album_players') is null or not public.fco_topup_gift_reward_ok('{"album": 1}'::jsonb) then raise exception 'Chạy 202612310003_fco_topup_gift_album.sql trước.'; end if;
end $$;

-- Gộp danh sách quà theo loại: số lượng lớn nhất giữa hai danh sách (p_more = true) hoặc phần p_new nhiều hơn p_old (p_more = false).
create or replace function public.fco_topup_gift_diff(p_new jsonb, p_old jsonb, p_more boolean default false) returns jsonb
language sql immutable set search_path = '' as $$
  with item as (
    select s.side, s.o, case when s.r ? 'pack' then 'pack' when s.r ? 'bp' then 'bp' when s.r ? 'stp' then 'stp' when s.r ? 'album' then 'album' end as kind, s.r->>'pack' as pack,
      (case when s.r ? 'pack' then s.r->>'count' when s.r ? 'bp' then s.r->>'bp' when s.r ? 'stp' then s.r->>'stp' else s.r->>'album' end)::numeric::bigint as n
    from (select 1 as side, o, r from jsonb_array_elements(coalesce(p_new, '[]'::jsonb)) with ordinality a(r, o)
      union all select 2, o, r from jsonb_array_elements(coalesce(p_old, '[]'::jsonb)) with ordinality b(r, o)) s
  ), total as (
    select kind, pack, coalesce(sum(n) filter (where side = 1), 0)::bigint as new_n, coalesce(sum(n) filter (where side = 2), 0)::bigint as old_n, min(side * 1000 + o) as pos
    from item where kind is not null group by kind, pack
  ), pick as (select kind, pack, pos, case when p_more then greatest(new_n, old_n) else new_n - old_n end as n from total)
  select coalesce(jsonb_agg(case when kind = 'pack' then jsonb_build_object('pack', pack, 'count', n) else jsonb_build_object(kind, n) end order by pos), '[]'::jsonb) from pick where n > 0
$$;

create or replace function public.fco_topup_gift_makeup_text(p_rewards jsonb) returns text language sql stable security definer set search_path = '' as $$
  select coalesce(nullif(concat_ws(', ', nullif(public.fco_inv_reward_text(p_rewards), ''),
    (select public.fco_inv_money(sum((r->>'stp')::bigint)::bigint) || ' STP' from jsonb_array_elements(p_rewards) r where r ? 'stp' having count(*) > 0)), ''), '—')
$$;

drop function if exists public.fco_topup_gift_makeup(boolean, bigint);
create function public.fco_topup_gift_makeup(p_apply boolean default false, p_event bigint default null)
returns table("Tài khoản" text, "Mốc" text, "Vòng" integer, "Đã nhận" text, "Bù thêm" text, "Trạng thái" text)
language plpgsql volatile security definer set search_path = '' as $$
declare
  e public.fco_topup_events; cyc bigint := public.fco_topup_gift_cycle(); x record; lines jsonb := '[]'; people uuid[] := '{}';
  have jsonb; more jsonb; queued jsonb; stp bigint; album integer; done boolean; n integer := 0;
begin
  if p_event is not null then select * into e from public.fco_topup_events t where t.id = p_event and t.kind = 'gift';
  else
    e := public.fco_topup_gift_event_now();
    if e.id is null then select * into e from public.fco_topup_events t where t.kind = 'gift' and t.starts_at <= now() order by t.starts_at desc limit 1; end if;
  end if;
  if e.id is null or cyc is null then
    return query select case when e.id is null then 'Không thấy sự kiện quà mốc nạp nào' else 'Chưa đặt mốc quà nạp nào' end, '—'::text, null::integer, '—'::text, '—'::text, '—'::text;
    return;
  end if;
  for x in
    with payer as (select distinct l.user_id from public.fco_fc_ledger l where l.reason = 'admin' and l.delta > 0 and l.created_at >= e.starts_at),
    tot as materialized (select p.user_id, public.fco_topup_event_vnd(p.user_id, e) as total from payer p)
    -- Mốc đã nhận nhưng quà giờ khác (bỏ qua người đã bị trừ tiền nạp nhầm, không còn đủ mốc).
    select c.user_id as uid, c.round as r, c.min_vnd, t.rewards, false as fresh from public.fco_topup_gift_claims c
      join public.fco_topup_gift_tiers t on t.min_vnd = c.min_vnd join tot on tot.user_id = c.user_id
      where c.event_id = e.id and tot.total >= (c.round + 1) * c.min_vnd and public.fco_topup_gift_diff(t.rewards, c.rewards) <> '[]'::jsonb
    union all
    -- Mốc đã nạp đủ mà chưa nhận (mốc mới thêm).
    select tot.user_id, g.r, t.min_vnd, t.rewards, true from tot cross join lateral generate_series(0, public.fco_topup_gift_last_round(tot.total, cyc)) g(r) cross join public.fco_topup_gift_tiers t
      where g.r * cyc + t.min_vnd <= tot.total
        and not exists (select 1 from public.fco_topup_gift_claims c where c.user_id = tot.user_id and c.event_id = e.id and c.round = g.r and c.min_vnd = t.min_vnd)
    order by 1, 2, 3
  loop
    have := '[]'; more := x.rewards; done := false;
    if p_apply then perform public.fco_wallet_lock(x.uid); end if;
    if x.fresh then
      if p_apply then done := public.fco_topup_gift_grant(x.uid, e, x.r, x.min_vnd, x.rewards, true); if not done then continue; end if; end if;
    else
      -- Đọc lại sau khi khoá ví: hai lệnh chạy cùng lúc thì lệnh sau thấy đã bù rồi.
      select c.rewards into have from public.fco_topup_gift_claims c where c.user_id = x.uid and c.event_id = e.id and c.round = x.r and c.min_vnd = x.min_vnd;
      more := public.fco_topup_gift_diff(x.rewards, have);
      if more = '[]'::jsonb then continue; end if;
      if p_apply then
        update public.fco_topup_gift_claims c set rewards = public.fco_topup_gift_diff(x.rewards, have, true)
          where c.user_id = x.uid and c.event_id = e.id and c.round = x.r and c.min_vnd = x.min_vnd;
        select jsonb_agg(y) filter (where not y ? 'stp' and not y ? 'album'), coalesce(sum((y->>'stp')::bigint) filter (where y ? 'stp'), 0),
            coalesce(sum((y->>'album')::integer) filter (where y ? 'album'), 0)
          into queued, stp, album from jsonb_array_elements(more) y;
        if queued is not null then
          insert into public.fco_admin_gifts (user_id, rewards, note) values (x.uid, queued, e.title || ' · bù quà mốc nạp ' || public.fco_inv_money(x.min_vnd) || 'đ' || case when x.r > 0 then ' · vòng ' || (x.r + 1) else '' end);
        end if;
        if stp > 0 then
          perform public.fco_apply_stp(x.uid, stp, 'topup_milestone', jsonb_build_object('event', e.id, 'vnd', x.min_vnd, 'round', x.r + 1, 'note', e.title || ' · bù quà'));
        end if;
        if album > 0 then
          insert into public.fco_album_players as p (user_id, packs) values (x.uid, album) on conflict (user_id) do update set packs = p.packs + excluded.packs, updated_at = now();
        end if;
        done := true;
      end if;
    end if;
    n := n + 1; if not x.uid = any(people) then people := people || x.uid; end if;
    lines := lines || jsonb_build_array(jsonb_build_object('u', (select public.fco_login_name(u.email) from auth.users u where u.id = x.uid),
      'm', public.fco_inv_money(x.min_vnd) || 'đ', 'r', x.r + 1, 'h', case when x.fresh then 'chưa nhận mốc này' else public.fco_topup_gift_makeup_text(have) end,
      'b', public.fco_topup_gift_makeup_text(more), 's', case when done then 'đã bù' else 'chưa bù' end));
  end loop;
  return query select 'TỔNG: ' || cardinality(people) || ' tài khoản', n || ' mốc', null::integer, 'Sự kiện: ' || e.title,
    case when n = 0 then 'Không ai thiếu quà' when p_apply then '' else 'Chạy: select * from public.fco_topup_gift_makeup(true);' end,
    case when n = 0 then '—' when p_apply then 'đã bù' else 'chưa bù' end;
  return query select l->>'u', l->>'m', (l->>'r')::integer, l->>'h', l->>'b', l->>'s' from jsonb_array_elements(lines) with ordinality a(l, o) order by o;
end;
$$;

revoke all on function public.fco_topup_gift_diff(jsonb, jsonb, boolean), public.fco_topup_gift_makeup_text(jsonb), public.fco_topup_gift_makeup(boolean, bigint) from public, anon, authenticated;

notify pgrst, 'reload schema';

commit;

-- XEM TRƯỚC (chỉ đọc, chưa phát gì).
select * from public.fco_topup_gift_makeup(false);
