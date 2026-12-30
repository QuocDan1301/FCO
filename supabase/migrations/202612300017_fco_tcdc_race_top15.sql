begin;

-- Đua top Thăng cấp đỉnh cao: thêm quà Top 11–15 (người dùng 2026-12-30: "Thêm 5 top vào bxh đua top sự kiện thăng cấp đỉnh cao").
--   · Bảng xếp hạng và quà từ Top 10 lên Top 15. Quà Top 1–10 giữ nguyên. Thẻ trong gói +1 như Top 1–10.
--   · Đợt 1 (kết thúc 23h 28/12) giữ Top 10: nếu chưa chốt thì file này chốt luôn trước khi thêm hạng. Top 11–15 chỉ có ở Đợt 2.
-- CẦN: đưa bản game có 10 gói mới lên → Quản trị FC → Đồng bộ dữ liệu, rồi chạy file này TRƯỚC 23h 02/01/2027 (giờ chốt Đợt 2).
-- Chạy SAU 202612240027 và 202612240028. Chạy lại được. Chạy lại 202612240027 thì chạy lại file này.

do $$
declare missing text;
begin
  select string_agg(p, ', ') into missing from unnest(array['tdt-bl-all', 'tdt-my-c13', 'tdt-pxr-c13', 'tdt-my-c14', 'tdt-pxr-c14', 'tdt-my-c15', 'tdt-pxr-c15', 'tdt-my-c16', 'tdt-pxr-c16', 'tdt-my-c17', 'tdt-pxr-c17']::text[]) p
    where not exists (select 1 from public.fco_cat_packs c where c.id = p);
  if missing is not null then raise exception 'Chưa có gói % trên máy chủ: đưa bản game mới lên → Quản trị FC → Đồng bộ dữ liệu, rồi chạy lại migration này.', missing; end if;
end $$;

do $$ begin
  if to_regclass('public.fco_tcdc_race_rewards') is null then raise exception 'Chưa có Đua top Thăng cấp đỉnh cao: chạy 202612240027 và 202612240028 trước.'; end if;
  if exists (select 1 from public.fco_tcdc_races where round = 2 and settled_at is not null) then
    raise notice 'Đợt 2 đã chốt: Top 11–15 không được gửi quà tự động.';
  elsif exists (select 1 from public.fco_tcdc_races where round = 2 and now() < ends_at) then
    perform public.fco_tcdc_race_tick();   -- chốt Đợt 1 theo Top 10 (đã chốt rồi thì không làm gì)
  end if;
end $$;

alter table public.fco_tcdc_race_rewards drop constraint if exists fco_tcdc_race_rewards_rank_check;
alter table public.fco_tcdc_race_rewards add constraint fco_tcdc_race_rewards_rank_check check (rank between 1 and 15);

insert into public.fco_tcdc_race_rewards (rank, rewards, note) values
  (11, '[{"pack":"tdt-bl-all","count":1},{"pack":"tdt-my-c13","count":1},{"pack":"tdt-pxr-c13","count":1},{"bp":40000000000}]', ''),   -- Gói BLUE LOCK All + Gói MY Chỉ định 13 + Gói PXR Chỉ định 13 + 40 tỷ BP
  (12, '[{"pack":"tdt-bl-all","count":1},{"pack":"tdt-my-c14","count":1},{"pack":"tdt-pxr-c14","count":1},{"bp":30000000000}]', ''),   -- Gói BLUE LOCK All + Gói MY Chỉ định 14 + Gói PXR Chỉ định 14 + 30 tỷ BP
  (13, '[{"pack":"tdt-bl-all","count":1},{"pack":"tdt-my-c15","count":1},{"pack":"tdt-pxr-c15","count":1},{"bp":20000000000}]', ''),   -- Gói BLUE LOCK All + Gói MY Chỉ định 15 + Gói PXR Chỉ định 15 + 20 tỷ BP
  (14, '[{"pack":"tdt-bl-all","count":1},{"pack":"tdt-my-c16","count":1},{"pack":"tdt-pxr-c16","count":1},{"bp":10000000000}]', ''),   -- Gói BLUE LOCK All + Gói MY Chỉ định 16 + Gói PXR Chỉ định 16 + 10 tỷ BP
  (15, '[{"pack":"tdt-bl-all","count":1},{"pack":"tdt-my-c17","count":1},{"pack":"tdt-pxr-c17","count":1},{"bp":5000000000}]', '')   -- Gói BLUE LOCK All + Gói MY Chỉ định 17 + Gói PXR Chỉ định 17 + 5 tỷ BP
on conflict (rank) do update set rewards = excluded.rewards, note = excluded.note;

-- Chốt các đợt đã hết giờ (mỗi đợt 1 lần): Top 15, gửi quà hạng (nếu có) vào Quà từ Admin, tin LIVE cho hạng có quà.
create or replace function public.fco_tcdc_race_tick() returns void
language plpgsql volatile security definer set search_path = '' as $$
declare r public.fco_tcdc_races; t record; who text; rw jsonb; list jsonb; gifted boolean;
begin
  if not exists (select 1 from public.fco_tcdc_races where settled_at is null and now() >= ends_at) then return; end if;
  if (select count(*) from public.fco_tcdc_race_rewards where jsonb_array_length(rewards) > 0) < 15 then return; end if;   -- chưa điền đủ quà Top 1–15: chờ, chốt ở lần gọi sau
  for r in select * from public.fco_tcdc_races where settled_at is null and now() >= ends_at order by round for update skip locked loop
    list := '[]';
    for t in select p.user_id, p.points, row_number() over (order by p.points desc, p.at, p.user_id)::integer as rn
             from public.fco_tcdc_race_points p join auth.users u on u.id = p.user_id
             where p.round = r.round and p.points > 0 and coalesce(u.banned_until, '-infinity') < now() and not public.fco_is_sub(p.user_id)
             order by p.points desc, p.at, p.user_id limit 15 loop
      who := public.fco_public_name(t.user_id);
      rw := null;
      select rewards into rw from public.fco_tcdc_race_rewards where rank = t.rn;
      gifted := rw is not null and jsonb_array_length(rw) > 0;
      if gifted then
        insert into public.fco_admin_gifts(user_id, rewards, note) values (t.user_id, rw, 'Quà Top ' || t.rn || ' Đua top Thăng cấp đỉnh cao đợt ' || r.round);
        perform public.fco_live_post(t.user_id, 'rank_prize', '🏆 Chúc mừng HLV ' || who || ' đạt Top ' || t.rn || ' Đua top Thăng cấp đỉnh cao đợt ' || r.round || '!', null);
      end if;
      list := list || jsonb_build_object('rank', t.rn, 'uid', t.user_id, 'name', who, 'points', t.points, 'gifted', gifted);
    end loop;
    update public.fco_tcdc_races set settled_at = now(), winners = list where round = r.round;
  end loop;
end;
$$;
revoke all on function public.fco_tcdc_race_tick() from public, anon, authenticated;

-- Bảng cho trang sự kiện: { rounds: [{ round, startsAt, endsAt, ended, top, me, rewards }] } (cả 2 đợt).
create or replace function public.fco_tcdc_race_top() returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare uid uuid := public.fco_require_user(); r public.fco_tcdc_races; my public.fco_tcdc_race_points; top jsonb; my_rank integer; gifts jsonb; out jsonb := '[]';
begin
  perform public.fco_tcdc_race_tick();
  gifts := coalesce((select jsonb_agg(jsonb_build_object('rank', rank, 'rewards', x.rewards, 'note', note) order by rank) from public.fco_tcdc_race_rewards x), '[]'::jsonb);
  for r in select * from public.fco_tcdc_races order by round loop
    my := null;
    select * into my from public.fco_tcdc_race_points where round = r.round and user_id = uid;
    if r.settled_at is not null then
      top := coalesce((select jsonb_agg(jsonb_build_object('rank', (x->>'rank')::integer, 'name', x->>'name', 'points', (x->>'points')::bigint,
               'mine', (x->>'uid')::uuid = uid, 'effect', public.fco_name_effect((x->>'uid')::uuid), 'club', public.fco_club_logo((x->>'uid')::uuid))
               order by (x->>'rank')::integer) from jsonb_array_elements(r.winners) x), '[]'::jsonb);
      my_rank := (select (x->>'rank')::integer from jsonb_array_elements(r.winners) x where (x->>'uid')::uuid = uid);
    else
      top := coalesce((select jsonb_agg(jsonb_build_object('rank', t.rn, 'name', public.fco_public_name(t.user_id), 'points', t.points,
               'mine', t.user_id = uid, 'effect', public.fco_name_effect(t.user_id), 'club', public.fco_club_logo(t.user_id)) order by t.rn)
             from (select p.user_id, p.points, row_number() over (order by p.points desc, p.at, p.user_id) as rn
                   from public.fco_tcdc_race_points p join auth.users u on u.id = p.user_id
                   where p.round = r.round and p.points > 0 and coalesce(u.banned_until, '-infinity') < now() and not public.fco_is_sub(p.user_id)
                   order by p.points desc, p.at, p.user_id limit 15) t), '[]'::jsonb);
      my_rank := case when coalesce(my.points, 0) > 0 then 1 + (select count(*) from public.fco_tcdc_race_points o join auth.users u on u.id = o.user_id
                   where o.round = r.round and o.points > 0 and coalesce(u.banned_until, '-infinity') < now() and not public.fco_is_sub(o.user_id) and o.user_id <> uid
                     and (o.points > my.points or (o.points = my.points and (o.at < my.at or (o.at = my.at and o.user_id < uid))))) end;
    end if;
    out := out || jsonb_build_object('round', r.round, 'startsAt', (extract(epoch from r.starts_at) * 1000)::bigint, 'endsAt', (extract(epoch from r.ends_at) * 1000)::bigint,
      'ended', r.settled_at is not null, 'top', top, 'me', jsonb_build_object('points', coalesce(my.points, 0), 'rank', my_rank), 'rewards', gifts);
  end loop;
  return jsonb_build_object('rounds', out);
end;
$$;
revoke all on function public.fco_tcdc_race_top() from public, anon;
grant execute on function public.fco_tcdc_race_top() to authenticated;

notify pgrst, 'reload schema';

commit;
