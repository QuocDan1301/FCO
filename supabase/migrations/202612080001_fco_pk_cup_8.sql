begin;

-- GIẢI ĐẤU PENALTY CHỈ CÒN 8 ĐỘI (người dùng 2026-12-08: "Giải đấu chỉ còn 8 đội").
--   · fco_pk_cup_rules().sizes = [8]; fco_pk_cup_create chỉ nhận 8 (cỡ khác → FCO_CUP_BAD_SIZE). Các luật khác giữ như
--     202612070003_fco_pk_cup.sql (vô địch 500 FC, 1 lần/ngày, chỗ trống máy đá, tự huỷ sau 60 phút).
--   · Giải 4 / 16 / 32 đội đã tạo trước file này (đang chờ hoặc đang đá) vẫn chạy tiếp tới hết bình thường.
-- Chạy SAU 202612070006_fco_topup_fc_rounds.sql. Chạy lại được.

create or replace function public.fco_pk_cup_rules() returns jsonb language sql immutable set search_path = '' as $$
  select '{"sizes": [8], "prize": 500, "prizePerDay": 1, "openMinutes": 60, "botGuess": 0.5, "firstKickSeconds": 30}'::jsonb
$$;

-- Như 202612070003 + chỉ nhận cỡ có trong fco_pk_cup_rules().sizes.
create or replace function public.fco_pk_cup_create(p_size integer) returns jsonb language plpgsql security definer set search_path = '' as $$
declare uid uuid := public.fco_require_user(); alphabet text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; v_code text; cid bigint;
begin
  perform public.fco_pvp_require_access(uid);
  if p_size is null or not (public.fco_pk_cup_rules()->'sizes' @> to_jsonb(p_size)) then raise exception 'FCO_CUP_BAD_SIZE' using errcode = '22023'; end if;
  perform pg_advisory_xact_lock(hashtext('fco_pk_cup_user:' || uid::text));
  perform public.fco_pk_cup_expire();
  if public.fco_pk_cup_of(uid) is not null then raise exception 'FCO_CUP_BUSY' using errcode = 'P0001'; end if;
  if (public.fco_pvp_mine(uid)).id is not null then raise exception 'FCO_PVP_BUSY' using errcode = 'P0001'; end if;
  for attempt in 1..20 loop
    v_code := ''; for i in 1..6 loop v_code := v_code || substr(alphabet, 1 + floor(random() * length(alphabet))::integer, 1); end loop;
    exit when not exists (select 1 from public.fco_pk_cups x where x.code = v_code);
  end loop;
  insert into public.fco_pk_cups(code, host, size) values (v_code, uid, p_size) returning id into cid;
  insert into public.fco_pk_cup_players(cup_id, slot, user_id) values (cid, 0, uid);
  return public.fco_pk_cup_json(cid, uid);
end $$;

revoke all on function public.fco_pk_cup_rules() from public, anon, authenticated;
revoke all on function public.fco_pk_cup_create(integer) from public, anon;
grant execute on function public.fco_pk_cup_create(integer) to authenticated;

commit;
