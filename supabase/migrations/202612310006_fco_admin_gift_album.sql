-- Admin tặng pack Sổ sưu tầm (người dùng 2026-12-31 "thêm pack vào quà tặng"): thêm loại quà thứ tư ở Quản trị → Tài khoản → Tặng quà,
-- cho một tài khoản và cho nhiều tài khoản cùng lúc, 1–1000 pack mỗi tài khoản.
--   · Pack cộng thẳng vào Sổ sưu tầm ngay lúc tặng (như FC vào ví); hàng quà chờ chỉ để người chơi thấy thông báo và lời nhắn, không cộng lần hai.
--   · Không tính vào giới hạn mua pack mỗi ngày, Đã nạp, doanh thu.
-- Chạy sau 202612270011_fco_album.sql (chạy lại 202611180017 hoặc 202612100023 thì chạy lại file này). Chạy lại được. Không cần Đồng bộ dữ liệu.
begin;

do $$ begin
  if to_regclass('public.fco_album_players') is null then raise exception 'Chạy 202612270011_fco_album.sql trước.'; end if;
end $$;

-- Bỏ bản cũ (thiếu p_album): để cả hai thì máy chủ không biết gọi bản nào.
drop function if exists public.fco_admin_send_gift(uuid, bigint, text, integer, text, bigint);
drop function if exists public.fco_admin_gift_bulk(uuid, uuid[], boolean, text, text, bigint, text, integer, text, bigint);

-- Như 202611180017, thêm p_album.
CREATE OR REPLACE FUNCTION public.fco_admin_send_gift(p_user uuid, p_fc bigint DEFAULT NULL::bigint, p_pack text DEFAULT NULL::text, p_count integer DEFAULT NULL::integer, p_note text DEFAULT ''::text, p_bp bigint DEFAULT NULL::bigint, p_album integer DEFAULT NULL::integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  admin_id uuid := public.fco_require_admin();
  note text := left(trim(coalesce(p_note, '')), 200);
  reward jsonb;
  balance bigint;
  gift_id bigint;
begin
  if not exists (select 1 from auth.users where id = p_user) then raise exception 'FCO_USER_NOT_FOUND' using errcode = 'P0001'; end if;
  if (p_fc is not null)::int + (p_pack is not null)::int + (p_bp is not null)::int + (p_album is not null)::int <> 1 then raise exception 'FCO_GIFT_BAD_REWARDS' using errcode = '22023'; end if;
  if p_album is not null then
    if p_album < 1 or p_album > 1000 then raise exception 'FCO_GIFT_BAD_REWARDS' using errcode = '22023'; end if;
    insert into public.fco_album_players as a (user_id, packs) values (p_user, p_album)
      on conflict (user_id) do update set packs = a.packs + excluded.packs, updated_at = now();
    reward := jsonb_build_object('album', p_album);
  elsif p_bp is not null then
    -- BP: vào hàng chờ Quà từ Admin như gói, game nhận vào kho (fco_inv_claim_gifts) trong ≤ 60 giây khi người chơi đang online.
    if p_bp <= 0 or p_bp > 1000000000000000 then raise exception 'FCO_BAD_AMOUNT' using errcode = '22023'; end if;
    reward := jsonb_build_object('bp', p_bp);
  elsif p_fc is not null then
    if p_fc <= 0 or p_fc > 1000000000000 then raise exception 'FCO_BAD_AMOUNT' using errcode = '22023'; end if;
    perform public.fco_wallet_lock(p_user);
    balance := public.fco_apply_fc(p_user, p_fc, 'admin_gift', jsonb_build_object('note', note), admin_id);
    reward := jsonb_build_object('fc', p_fc);
  else
    if p_pack !~ '^[A-Za-z0-9._-]{1,64}$' or p_count is null or p_count < 1 or p_count > 1000 then raise exception 'FCO_GIFT_BAD_REWARDS' using errcode = '22023'; end if;
    reward := jsonb_build_object('pack', p_pack, 'count', p_count);
  end if;
  insert into public.fco_admin_gifts(user_id, rewards, note, actor) values (p_user, jsonb_build_array(reward), note, admin_id) returning id into gift_id;
  return jsonb_build_object('id', gift_id, 'fc', balance);
end;
$function$;

CREATE OR REPLACE FUNCTION public.fco_admin_gift_bulk(p_batch uuid, p_users uuid[] DEFAULT NULL::uuid[], p_all boolean DEFAULT false, p_search text DEFAULT NULL::text, p_status text DEFAULT NULL::text, p_fc bigint DEFAULT NULL::bigint, p_pack text DEFAULT NULL::text, p_count integer DEFAULT NULL::integer, p_note text DEFAULT ''::text, p_bp bigint DEFAULT NULL::bigint, p_album integer DEFAULT NULL::integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  admin_id uuid := public.fco_require_admin();
  q text := nullif(lower(trim(coalesce(p_search, ''))), '');
  note text := left(trim(coalesce(p_note, '')), 200);
  reward jsonb;
  targets uuid[];
  batch uuid[];
  t uuid;
begin
  if p_batch is null or p_all is null then raise exception 'Invalid gift request' using errcode = '22023'; end if;
  if not p_all and coalesce(cardinality(p_users), 0) = 0 then raise exception 'FCO_NO_ACCOUNTS' using errcode = '22023'; end if;
  if not p_all and cardinality(p_users) > 5000 then raise exception 'FCO_TOO_MANY_ACCOUNTS' using errcode = '22023'; end if;
  if (p_fc is not null)::int + (p_pack is not null)::int + (p_bp is not null)::int + (p_album is not null)::int <> 1 then raise exception 'FCO_GIFT_BAD_REWARDS' using errcode = '22023'; end if;
  if p_album is not null then
    if p_album < 1 or p_album > 1000 then raise exception 'FCO_GIFT_BAD_REWARDS' using errcode = '22023'; end if;
    reward := jsonb_build_object('album', p_album);
  elsif p_bp is not null then
    if p_bp <= 0 or p_bp > 1000000000000000 then raise exception 'FCO_BAD_AMOUNT' using errcode = '22023'; end if;
    reward := jsonb_build_object('bp', p_bp);
  elsif p_fc is not null then
    if p_fc <= 0 or p_fc > 1000000000000 then raise exception 'FCO_BAD_AMOUNT' using errcode = '22023'; end if;
    reward := jsonb_build_object('fc', p_fc);
  else
    if p_pack !~ '^[A-Za-z0-9._-]{1,64}$' or p_count is null or p_count < 1 or p_count > 1000 then raise exception 'FCO_GIFT_BAD_REWARDS' using errcode = '22023'; end if;
    reward := jsonb_build_object('pack', p_pack, 'count', p_count);
  end if;
  select coalesce(array_agg(u.id order by u.created_at, u.id), '{}') into targets from auth.users u
  where (case when p_all
      then (q is null or position(q in public.fco_login_name(u.email)) > 0) and public.fco_account_status_match(u.id, p_status)
      else u.id = any(p_users) end)
    and not exists (select 1 from public.fco_admin_gifts g where g.batch = p_batch and g.user_id = u.id);
  batch := targets[1:200];
  foreach t in array batch loop
    if p_fc is not null then
      perform public.fco_wallet_lock(t);
      perform public.fco_apply_fc(t, p_fc, 'admin_gift', jsonb_build_object('note', note, 'batch', p_batch), admin_id);
    end if;
    if p_album is not null then
      insert into public.fco_album_players as a (user_id, packs) values (t, p_album)
        on conflict (user_id) do update set packs = a.packs + excluded.packs, updated_at = now();
    end if;
    insert into public.fco_admin_gifts(user_id, rewards, note, actor, batch) values (t, jsonb_build_array(reward), note, admin_id, p_batch);
  end loop;
  return jsonb_build_object('sent', cardinality(batch), 'remaining', greatest(cardinality(targets) - cardinality(batch), 0),
    'total', (select count(*) from public.fco_admin_gifts g where g.batch = p_batch));
end;
$function$;

-- Như 202612100023, thêm chữ cho pack Sổ sưu tầm (thông báo và lịch sử "Quà từ Admin").
create or replace function public.fco_inv_reward_text(p_rewards jsonb) returns text language sql stable security definer set search_path = '' as $$
  select coalesce(string_agg(t, ', ' order by k, n), '') from (
    select 0 as k, 0 as n, case when r->>'jackpot' = 'special' then 'Giải Đặc Biệt' else 'Giải Phụ' end || coalesce(' ' || public.fco_inv_money((r->>'fc')::bigint) || ' FC', '') as t
      from jsonb_array_elements(p_rewards) r where r ? 'jackpot'
    union all
    select 1, min(o), coalesce((select name from public.fco_cat_packs where id = p), p) || case when sum(c) > 1 then ' x ' || sum(c) else '' end
      from (select r->>'pack' as p, (r->>'count')::bigint as c, o from jsonb_array_elements(p_rewards) with ordinality x(r, o) where r ? 'pack') s group by p
    union all
    select 2, 0, public.fco_inv_money(sum((r->>'fc')::bigint)::bigint) || ' FC' from jsonb_array_elements(p_rewards) r where r ? 'fc' and not r ? 'jackpot' having count(*) > 0
    union all
    select 3, 0, public.fco_inv_money(sum((r->>'bp')::bigint)::bigint) || ' BP' from jsonb_array_elements(p_rewards) r where r ? 'bp' having count(*) > 0
    union all
    select 4, o, 'Thẻ ' || public.fco_inv_name((r->>'card')::integer) || ' +' || coalesce(r->>'level', '1')
      from jsonb_array_elements(p_rewards) with ordinality x(r, o) where r ? 'card' and jsonb_typeof(r->'card') = 'number'
    union all
    select 5, 0, public.fco_inv_money(sum((r->>'album')::bigint)::bigint) || ' pack Sổ sưu tầm' from jsonb_array_elements(p_rewards) r where r ? 'album' having count(*) > 0
  ) parts
$$;

revoke all on function public.fco_admin_send_gift(uuid, bigint, text, integer, text, bigint, integer), public.fco_admin_gift_bulk(uuid, uuid[], boolean, text, text, bigint, text, integer, text, bigint, integer), public.fco_inv_reward_text(jsonb) from public, anon, authenticated;
grant execute on function public.fco_admin_send_gift(uuid, bigint, text, integer, text, bigint, integer), public.fco_admin_gift_bulk(uuid, uuid[], boolean, text, text, bigint, text, integer, text, bigint, integer) to authenticated;

notify pgrst, 'reload schema';

commit;

-- Kết quả (chỉ đọc): phải là "5 pack Sổ sưu tầm".
select public.fco_inv_reward_text('[{"album": 5}]'::jsonb) as "quà tặng nhận được pack Sổ sưu tầm";
