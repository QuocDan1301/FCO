-- GLXH Cấm mùa: 10 mùa mỗi tuần. Chạy sau 202612240003_fco_ranked_weekly.sql.
-- Giữ danh sách của tuần trước và 5 mùa đã bốc tuần này. Chạy lại không bốc lại.
begin;

alter table public.fco_ranked_bans drop constraint if exists fco_ranked_bans_seasons_check;

create or replace function public.fco_ranked_bans_now() returns text[]
language plpgsql volatile security definer set search_path = '' as $$
declare
  d date := public.fco_ranked_week();
  bans text[];
  target constant integer := 10;
begin
  select seasons into bans from public.fco_ranked_bans where week_start = d;
  if cardinality(bans) = target then return bans; end if;

  -- Cùng khoá với bản 5 mùa. Đọc lại sau khi chờ để không bốc hai lần.
  perform pg_advisory_xact_lock(241203, d - date '2000-01-01');
  select seasons into bans from public.fco_ranked_bans where week_start = d;
  if cardinality(bans) = target then return bans; end if;

  bans := coalesce(bans, '{}'::text[]);
  bans := bans || array(
    select season from (
      select season from public.fco_cat_players
      where btrim(season) <> '' and not (season = any(bans))
      group by season order by random() limit (target - cardinality(bans))
    ) pool order by season
  );
  if cardinality(bans) <> target then raise exception 'FCO_RANKED_BANS_UNAVAILABLE'; end if;

  insert into public.fco_ranked_bans(week_start, seasons) values (d, bans)
    on conflict (week_start) do update set seasons = excluded.seasons;
  return bans;
end;
$$;
revoke all on function public.fco_ranked_bans_now() from public, anon, authenticated;

do $$
declare d date := public.fco_ranked_week();
begin
  -- Tuần đã có danh sách thì bổ sung ngay. Tuần chưa ai mở vẫn bốc ở lần mở đầu tiên.
  if exists (select 1 from public.fco_ranked_bans where week_start = d) then
    perform public.fco_ranked_bans_now();
  end if;
  -- Chỉ các tuần trước ngày chuyển đổi mới được giữ danh sách 5 mùa.
  execute format('alter table public.fco_ranked_bans add constraint fco_ranked_bans_seasons_check
    check (cardinality(seasons) = 10 or (week_start < %L::date and cardinality(seasons) = 5))', d);
end $$;

commit;
