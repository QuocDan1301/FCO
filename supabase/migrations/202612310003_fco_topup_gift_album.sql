begin;

-- Quà mốc nạp tích luỹ (người dùng 2026-12-31 "Thêm pack vào quà tích lũy nạp"): thêm loại quà pack Sổ sưu tầm, dạng {"album": số pack}.
--   · Admin chọn "Pack sưu tầm" ở Đơn nạp → Quà mốc, 1–1000 pack mỗi phần quà. File này KHÔNG tự thêm quà vào mốc nào.
--   · Qua mốc là máy chủ cộng thẳng pack vào Sổ sưu tầm (như STP); gói và BP vẫn vào hàng chờ quà. Không tính vào giới hạn mua pack mỗi ngày.
-- Chạy sau 202612270011_fco_album.sql (chạy lại 202611250004 / 202612010005 thì chạy lại file này). Chạy lại được. Không cần Đồng bộ dữ liệu.

do $$ begin
  if to_regclass('public.fco_album_players') is null then raise exception 'Chạy 202612270011_fco_album.sql trước.'; end if;
  if to_regprocedure('public.fco_topup_gift_grant(uuid, public.fco_topup_events, integer, bigint, jsonb, boolean)') is null then raise exception 'Chạy 202612010005_fco_topup_gift_rounds.sql trước.'; end if;
end $$;

-- Như 202611250004, thêm {album 1–1000}.
create or replace function public.fco_topup_gift_reward_ok(r jsonb) returns boolean language sql immutable set search_path = '' as $$
  select jsonb_typeof(r) = 'object' and case
    when r ? 'pack' then (select count(*) from jsonb_object_keys(r)) = 2 and jsonb_typeof(r->'pack') = 'string' and (r->>'pack') ~ '^[A-Za-z0-9._-]{1,64}$'
      and jsonb_typeof(r->'count') = 'number' and (r->>'count')::numeric between 1 and 1000 and (r->>'count')::numeric = trunc((r->>'count')::numeric)
    when r ? 'bp' then (select count(*) from jsonb_object_keys(r)) = 1 and jsonb_typeof(r->'bp') = 'number'
      and (r->>'bp')::numeric between 1 and 1000000000000000 and (r->>'bp')::numeric = trunc((r->>'bp')::numeric)
    when r ? 'stp' then (select count(*) from jsonb_object_keys(r)) = 1 and jsonb_typeof(r->'stp') = 'number'
      and (r->>'stp')::numeric between 1 and 100000 and (r->>'stp')::numeric = trunc((r->>'stp')::numeric)
    when r ? 'album' then (select count(*) from jsonb_object_keys(r)) = 1 and jsonb_typeof(r->'album') = 'number'
      and (r->>'album')::numeric between 1 and 1000 and (r->>'album')::numeric = trunc((r->>'album')::numeric)
    else false end
$$;

-- Như 202612010005, thêm phần cộng pack. Ví đã khoá trước khi gọi (cùng thứ tự khoá ví → sổ với fco_album_buy).
create or replace function public.fco_topup_gift_grant(p_uid uuid, p_event public.fco_topup_events, p_round integer, p_vnd bigint, p_rewards jsonb, p_auto boolean) returns boolean
language plpgsql security definer set search_path = '' as $$
declare queued jsonb; stp bigint; album integer; label text := public.fco_inv_money(p_vnd) || 'đ' || case when p_round > 0 then ' · vòng ' || (p_round + 1) else '' end;
begin
  insert into public.fco_topup_gift_claims (user_id, event_id, round, min_vnd, rewards, auto) values (p_uid, p_event.id, p_round, p_vnd, p_rewards, p_auto)
    on conflict do nothing;
  if not found then return false; end if;
  -- Gói + BP vào hàng chờ quà (game tự nhận vào kho); STP cộng thẳng vào ví, pack cộng thẳng vào Sổ sưu tầm.
  select jsonb_agg(x) filter (where not x ? 'stp' and not x ? 'album'), coalesce(sum((x->>'stp')::bigint) filter (where x ? 'stp'), 0),
      coalesce(sum((x->>'album')::integer) filter (where x ? 'album'), 0)
    into queued, stp, album from jsonb_array_elements(p_rewards) x;
  if queued is not null then
    insert into public.fco_admin_gifts (user_id, rewards, note) values (p_uid, queued, p_event.title || ' · quà mốc nạp ' || label);
  end if;
  if stp > 0 then
    perform public.fco_apply_stp(p_uid, stp, 'topup_milestone', jsonb_build_object('event', p_event.id, 'vnd', p_vnd, 'round', p_round + 1, 'note', p_event.title));
  end if;
  if album > 0 then
    insert into public.fco_album_players as p (user_id, packs) values (p_uid, album)
      on conflict (user_id) do update set packs = p.packs + excluded.packs, updated_at = now();
  end if;
  return true;
end;
$$;

revoke all on function public.fco_topup_gift_reward_ok(jsonb), public.fco_topup_gift_grant(uuid, public.fco_topup_events, integer, bigint, jsonb, boolean) from public, anon, authenticated;

notify pgrst, 'reload schema';

commit;

-- Kết quả (chỉ đọc): phải là true.
select public.fco_topup_gift_reward_ok('{"album": 5}'::jsonb) as "mốc quà nạp nhận được pack Sổ sưu tầm";
