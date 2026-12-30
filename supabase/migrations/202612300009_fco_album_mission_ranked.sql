-- SỔ SƯU TẦM · nhiệm vụ treo GLXH (người dùng 2026-12-30): cứ 10 trận nhận 1 pack, tối đa 10 pack mỗi ngày.
-- Tính cả GLXH và GLXH 2.0, thắng / hoà / thua đều tính, đá tay hay bật Auto như nhau. Bỏ trận (bị xử thua 0–3) KHÔNG tính.
-- Chạy sau 202612270011_fco_album.sql, 202612240003_fco_ranked_weekly.sql (chạy lại 0011 thì phải chạy lại file này). Chạy lại được.
-- Bắt đầu đếm từ lúc chạy file; trận đá trước đó không tính.
begin;
create or replace function public.fco_album_count_match() returns trigger
language plpgsql security definer set search_path = '' as $$
declare today date := public.fco_today();
begin
  insert into public.fco_grind_progress as g (user_id, kind, period, pkey, n) values (new.user_id, 'ranked_match', 'day', today, 1)
  on conflict (user_id, kind, period, pkey) do update set n = g.n + 1;
  return new;
end;
$$;
revoke all on function public.fco_album_count_match() from public, anon, authenticated;
drop trigger if exists fco_album_count_match on public.fco_ranked_matches;
create trigger fco_album_count_match after insert on public.fco_ranked_matches for each row
  when (not (new.goals_for = 0 and new.goals_against = 3 and new.opponent ~ ' \(bỏ trận\)( · vòng [0-9]+ đã chốt)?$'))
  execute function public.fco_album_count_match();

-- Như 202612270011, thêm nhiệm vụ nhận được nhiều lần một ngày.
create or replace function public.fco_album_claim_pack(p_source text) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare uid uuid := public.fco_album_user(); rules jsonb := public.fco_album_rules(); d public.fco_album_days; m jsonb; k integer; used integer; top integer;
begin
  perform public.fco_album_lock(uid);
  select * into d from public.fco_album_days where user_id = uid and day = public.fco_today();
  if p_source = 'free' then
    k := (rules->>'free')::integer - d.free;
    if k <= 0 then raise exception 'FCO_ALBUM_CLAIMED' using errcode = 'P0001'; end if;
    update public.fco_album_days set free = free + k where user_id = uid and day = d.day;
  else
    select value into m from jsonb_array_elements(rules->'missions') where value->>'id' = p_source;
    if m is null then raise exception 'FCO_ALBUM_BAD' using errcode = '22023'; end if;
    -- max = số lần nhận mỗi ngày (không ghi = 1): cứ đủ `need` là thêm một lần, một lệnh nhận hết các lần đang đủ.
    used := (select count(*) from unnest(d.missions) x where x = p_source); top := coalesce((m->>'max')::integer, 1);
    if used >= top then raise exception 'FCO_ALBUM_CLAIMED' using errcode = 'P0001'; end if;
    k := least(top, coalesce((select n from public.fco_grind_progress where user_id = uid and kind = m->>'kind' and period = 'day' and pkey = d.day), 0) / (m->>'need')::integer) - used;
    if k <= 0 then raise exception 'FCO_ALBUM_MISSION' using errcode = 'P0001'; end if;
    update public.fco_album_days set missions = missions || array_fill(p_source, array[k]) where user_id = uid and day = d.day;
    k := k * (m->>'packs')::integer;
  end if;
  update public.fco_album_players set packs = packs + k, updated_at = now() where user_id = uid;
  return jsonb_build_object('got', k, 'state', public.fco_album_view(uid));
end;
$$;
revoke all on function public.fco_album_claim_pack(text) from public, anon;
grant execute on function public.fco_album_claim_pack(text) to authenticated;

update public.fco_album_config set rules = jsonb_set(rules, '{missions}', (rules->'missions') || '[{"id":"play10","kind":"ranked_match","need":10,"packs":1,"max":10}]'::jsonb)
  where id = 1 and not (rules->'missions') @> '[{"id":"play10"}]'::jsonb;
commit;
