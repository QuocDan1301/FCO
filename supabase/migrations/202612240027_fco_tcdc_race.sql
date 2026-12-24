begin;

-- Đua top Thăng cấp đỉnh cao (người dùng 2026-12-24: "Thêm bxh đua top sự kiện giống với sự kiện trước", quà ở Desktop/duatop.xlsx).
-- Làm y như Đua top Tuyển chọn siêu sao (202612190005_fco_tcss_race.sql). Chạy SAU 202612240012_fco_tcdc.sql. Chạy lại được.
--   · Đợt 1: từ 0h 24/12/2026 đến 23h 28/12/2026 (giờ VN).   · Đợt 2: từ 0h 29/12/2026 đến 23h 02/01/2027 (sự kiện đóng 0h 03/01).
--     Điểm kiếm ngoài 2 khung giờ (23h–24h 28/12, sau 23h 02/01) không tính đua top (vẫn tính quà mốc), như sự kiện trước.
--   · Mỗi đợt xếp riêng theo ĐIỂM THĂNG CẤP ĐỈNH CAO KIẾM TRONG ĐỢT; Top 10; bằng điểm ai tới trước xếp trên; bỏ tài khoản khoá và acc phụ.
--     Trigger trên fco_tcdc_players cộng phần điểm tăng thêm vào đợt đang diễn ra — không phải sửa hàm chơi.
--   · Điểm đã kiếm từ đầu sự kiện (24/12) tới lúc chạy file này (fco_tcdc_players.points) tính vào Đợt 1.
--   · Quà hạng: bảng fco_tcdc_race_rewards (Top 1–10, điền ở 202612240028_fco_tcdc_race_rewards.sql) dùng CHUNG cho cả 2 đợt.
--   · Hết giờ đợt nào thì lần gọi fco_tcdc_race_top đầu tiên sau đó chốt đợt đó (1 lần), gửi quà vào "Quà từ Admin" + tin LIVE.
--     Chưa có quà hạng trong bảng thì KHÔNG chốt (chờ chạy file 0028), để không ai mất quà.
-- Đổi giờ: update public.fco_tcdc_races set starts_at = ..., ends_at = ... where round = N and settled_at is null;

do $$ begin
  if to_regclass('public.fco_tcdc_players') is null then raise exception 'Chưa có public.fco_tcdc_players: chạy 202612240012_fco_tcdc.sql trước.'; end if;
end $$;

create table if not exists public.fco_tcdc_races (
  round smallint primary key check (round between 1 and 9),
  starts_at timestamptz not null, ends_at timestamptz not null,
  settled_at timestamptz, winners jsonb not null default '[]'
);
alter table public.fco_tcdc_races enable row level security;
revoke all on public.fco_tcdc_races from anon, authenticated;
insert into public.fco_tcdc_races (round, starts_at, ends_at) values
  (1, '2026-12-24 00:00+07', '2026-12-28 23:00+07'),
  (2, '2026-12-29 00:00+07', '2027-01-02 23:00+07')
on conflict (round) do nothing;

create table if not exists public.fco_tcdc_race_points (
  round smallint not null references public.fco_tcdc_races(round) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  points bigint not null default 0 check (points >= 0),
  at timestamptz not null default now(),     -- lúc điểm đua tăng gần nhất (bằng điểm thì ai tới trước xếp trên)
  primary key (round, user_id)
);
create index if not exists fco_tcdc_race_points_top on public.fco_tcdc_race_points (round, points desc, at);
alter table public.fco_tcdc_race_points enable row level security;
revoke all on public.fco_tcdc_race_points from anon, authenticated;
drop trigger if exists a_fco_sub_skip on public.fco_tcdc_race_points;
create trigger a_fco_sub_skip before insert or update on public.fco_tcdc_race_points for each row execute function public.fco_sub_skip();

create table if not exists public.fco_tcdc_race_rewards (
  rank smallint primary key check (rank between 1 and 10),
  rewards jsonb not null check (jsonb_typeof(rewards) = 'array'),
  note text not null default ''             -- ghi chú hiện khi quà hạng chưa có
);
alter table public.fco_tcdc_race_rewards enable row level security;
revoke all on public.fco_tcdc_race_rewards from anon, authenticated;

-- Điểm đã kiếm từ đầu sự kiện → Đợt 1 (chạy lại không cộng trùng).
insert into public.fco_tcdc_race_points (round, user_id, points, at)
  select 1, p.user_id, p.points, p.updated_at from public.fco_tcdc_players p where p.points > 0
  on conflict (round, user_id) do nothing;

-- Cộng điểm đua mỗi khi điểm sự kiện tăng trong lúc có đợt đang diễn ra.
create or replace function public.fco_tcdc_race_track() returns trigger
language plpgsql security definer set search_path = '' as $$
declare r smallint;
begin
  if coalesce(new.points, 0) <= coalesce(old.points, 0) then return new; end if;
  select round into r from public.fco_tcdc_races where settled_at is null and now() >= starts_at and now() < ends_at order by round limit 1;
  if r is null then return new; end if;
  insert into public.fco_tcdc_race_points as p (round, user_id, points, at) values (r, new.user_id, new.points - coalesce(old.points, 0), now())
    on conflict (round, user_id) do update set points = p.points + excluded.points, at = now();
  return new;
end;
$$;
revoke all on function public.fco_tcdc_race_track() from public, anon, authenticated;
drop trigger if exists fco_tcdc_players_race on public.fco_tcdc_players;
create trigger fco_tcdc_players_race after update of points on public.fco_tcdc_players
  for each row execute function public.fco_tcdc_race_track();

-- Admin reset tài khoản (fco_admin_account_reset xoá dòng fco_tcdc_players) → xoá luôn điểm đua của các đợt chưa chốt.
create or replace function public.fco_tcdc_race_forget() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.fco_tcdc_race_points p using public.fco_tcdc_races r where r.round = p.round and r.settled_at is null and p.user_id = old.user_id;
  return old;
end;
$$;
revoke all on function public.fco_tcdc_race_forget() from public, anon, authenticated;
drop trigger if exists fco_tcdc_players_race_forget on public.fco_tcdc_players;
create trigger fco_tcdc_players_race_forget after delete on public.fco_tcdc_players
  for each row execute function public.fco_tcdc_race_forget();

-- Chốt các đợt đã hết giờ (mỗi đợt 1 lần): Top 10, gửi quà hạng (nếu có) vào Quà từ Admin, tin LIVE cho hạng có quà.
create or replace function public.fco_tcdc_race_tick() returns void
language plpgsql volatile security definer set search_path = '' as $$
declare r public.fco_tcdc_races; t record; who text; rw jsonb; list jsonb; gifted boolean;
begin
  if not exists (select 1 from public.fco_tcdc_races where settled_at is null and now() >= ends_at) then return; end if;
  if (select count(*) from public.fco_tcdc_race_rewards where jsonb_array_length(rewards) > 0) < 10 then return; end if;   -- chưa điền đủ quà Top 1–10: chờ, chốt ở lần gọi sau
  for r in select * from public.fco_tcdc_races where settled_at is null and now() >= ends_at order by round for update skip locked loop
    list := '[]';
    for t in select p.user_id, p.points, row_number() over (order by p.points desc, p.at, p.user_id)::integer as rn
             from public.fco_tcdc_race_points p join auth.users u on u.id = p.user_id
             where p.round = r.round and p.points > 0 and coalesce(u.banned_until, '-infinity') < now() and not public.fco_is_sub(p.user_id)
             order by p.points desc, p.at, p.user_id limit 10 loop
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
                   order by p.points desc, p.at, p.user_id limit 10) t), '[]'::jsonb);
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
