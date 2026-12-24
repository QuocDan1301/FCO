begin;

-- Khôi phục bộ đếm hiển thị sau 202612220001; KHÔNG bật lại giới hạn 20 lần.
-- Nếu máy chủ vẫn đang dùng bản có giới hạn, giữ nguyên hàm nâng cấp đó.
create table if not exists public.fco_protect_daily (
  user_id uuid not null references auth.users(id) on delete cascade,
  day date not null,
  used integer not null default 0 check (used >= 0),
  primary key (user_id, day)
);
alter table public.fco_protect_daily enable row level security;
revoke all on public.fco_protect_daily from public, anon, authenticated;

do $$
begin
  if to_regprocedure('public.fco_inv_upgrade(text, text, text[], integer)') is null then
    raise exception 'Máy chủ chưa có fco_inv_upgrade.';
  end if;
  if to_regprocedure('public.fco_inv_upgrade_core(text, text, text[], integer)') is null then
    alter function public.fco_inv_upgrade(text, text, text[], integer) rename to fco_inv_upgrade_core;
    execute $definition$
      create function public.fco_inv_upgrade(p_catalog text, p_target text, p_materials text[], p_protect integer default 0) returns jsonb
      language plpgsql volatile security definer set search_path = '' as $body$
      declare uid uuid := public.fco_require_user(); n integer; res jsonb;
      begin
        res := public.fco_inv_upgrade_core(p_catalog, p_target, p_materials, p_protect);
        if coalesce(p_protect, 0) > 0 then
          insert into public.fco_protect_daily as d (user_id, day, used)
          values (uid, (now() at time zone 'Asia/Ho_Chi_Minh')::date, 1)
          on conflict (user_id, day) do update set used = d.used + 1
          returning used into n;
        end if;
        return case when n is null then res else res || jsonb_build_object('protectUsed', n) end;
      end;
      $body$;
    $definition$;
  end if;
end $$;
revoke all on function public.fco_inv_upgrade_core(text, text, text[], integer) from public, anon, authenticated;
revoke all on function public.fco_inv_upgrade(text, text, text[], integer) from public, anon;
grant execute on function public.fco_inv_upgrade(text, text, text[], integer) to authenticated;

create or replace function public.fco_protect_today() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare uid uuid := public.fco_require_user(); n integer; cap integer;
begin
  select d.used into n from public.fco_protect_daily d
    where d.user_id = uid and d.day = (now() at time zone 'Asia/Ho_Chi_Minh')::date;
  if to_regprocedure('public.fco_protect_limit()') is not null then
    execute 'select public.fco_protect_limit()' into cap;
  end if;
  return jsonb_build_object('used', coalesce(n, 0), 'limit', cap);
end;
$$;
revoke all on function public.fco_protect_today() from public, anon;
grant execute on function public.fco_protect_today() to authenticated;

notify pgrst, 'reload schema';
commit;
