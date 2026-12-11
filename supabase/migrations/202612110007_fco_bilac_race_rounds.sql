begin;

-- Đua top Bi Lắc chia 2 ĐỢT như Đua top Cờ tỷ phú (202611220005_fco_ctp_race.sql) — người dùng 2026-12-11: "Chia bảng xếp hạng ra 2 đợt như sự kiện cũ".
-- Chạy SAU 202612110005_fco_bilac_race.sql và 202612110006_fco_bilac_race_rewards.sql. Chạy lại được.
--   · Đợt 1: từ 0h 11/12/2026 đến 23h 14/12/2026 (giờ VN).   · Đợt 2: từ 0h 15/12/2026 đến 23h 17/12/2026.
--     Điểm kiếm ngoài 2 khung giờ (23h–24h 14/12, sau 23h 17/12) không tính đua top (vẫn tính quà mốc), như Cờ tỷ phú.
--   · Mỗi đợt xếp riêng theo điểm Bi Lắc kiếm TRONG ĐỢT; Top 10; bằng điểm ai tới trước xếp trên; bỏ tài khoản khoá và acc phụ.
--   · Quà hạng: dùng CHUNG bảng fco_bilac_race_rewards (Top 1–9 ở 0006) cho cả 2 đợt → mỗi đợt trao 1 lần.
--   · Điểm đã cộng ở bảng 1 đợt cũ (fco_bilac_race_points, từ lúc chạy 0005) chuyển sang Đợt 1. Bảng cũ fco_bilac_race / fco_bilac_race_points
--     để nguyên, không dùng nữa.
--   · Hết giờ đợt nào thì lần gọi fco_bilac_race_top đầu tiên sau đó chốt đợt đó (1 lần), gửi quà vào "Quà từ Admin" + tin LIVE.
--     Đợt chốt khi chưa có quà thì winners.gifted = false (gửi bù được bằng migration sau).
-- Đổi giờ: update public.fco_bilac_races set starts_at = ..., ends_at = ... where round = N and settled_at is null;

create table if not exists public.fco_bilac_races (
  round smallint primary key check (round between 1 and 9),
  starts_at timestamptz not null, ends_at timestamptz not null,
  settled_at timestamptz, winners jsonb not null default '[]'
);
alter table public.fco_bilac_races enable row level security;
revoke all on public.fco_bilac_races from anon, authenticated;
insert into public.fco_bilac_races (round, starts_at, ends_at) values
  (1, '2026-12-11 00:00+07', '2026-12-14 23:00+07'),
  (2, '2026-12-15 00:00+07', '2026-12-17 23:00+07')
on conflict (round) do nothing;

create table if not exists public.fco_bilac_race_round_points (
  round smallint not null references public.fco_bilac_races(round) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  points bigint not null default 0 check (points >= 0),
  at timestamptz not null default now(),     -- lúc điểm đua tăng gần nhất (bằng điểm thì ai tới trước xếp trên)
  primary key (round, user_id)
);
create index if not exists fco_bilac_race_round_points_top on public.fco_bilac_race_round_points (round, points desc, at);
alter table public.fco_bilac_race_round_points enable row level security;
revoke all on public.fco_bilac_race_round_points from anon, authenticated;
drop trigger if exists a_fco_sub_skip on public.fco_bilac_race_round_points;
create trigger a_fco_sub_skip before insert or update on public.fco_bilac_race_round_points for each row execute function public.fco_sub_skip();

-- Điểm đã có ở bảng 1 đợt (0005) → Đợt 1 (chạy lại không cộng trùng).
insert into public.fco_bilac_race_round_points (round, user_id, points, at)
  select 1, p.user_id, p.points, p.at from public.fco_bilac_race_points p where p.points > 0
  on conflict (round, user_id) do nothing;

-- Trigger trên fco_wallets (tạo ở 0005) giữ nguyên tên; hàm nay cộng vào đợt đang diễn ra.
create or replace function public.fco_bilac_race_track() returns trigger
language plpgsql security definer set search_path = '' as $$
declare r smallint;
begin
  if coalesce(new.bilac_points, 0) <= coalesce(old.bilac_points, 0) then return new; end if;
  select round into r from public.fco_bilac_races where settled_at is null and now() >= starts_at and now() < ends_at order by round limit 1;
  if r is null then return new; end if;
  insert into public.fco_bilac_race_round_points as p (round, user_id, points, at) values (r, new.user_id, new.bilac_points - coalesce(old.bilac_points, 0), now())
    on conflict (round, user_id) do update set points = p.points + excluded.points, at = now();
  return new;
end;
$$;
revoke all on function public.fco_bilac_race_track() from public, anon, authenticated;

-- Chốt các đợt đã hết giờ (mỗi đợt 1 lần): Top 10, gửi quà hạng (nếu có) vào Quà từ Admin, tin LIVE cho hạng có quà.
create or replace function public.fco_bilac_race_tick() returns void
language plpgsql volatile security definer set search_path = '' as $$
declare r public.fco_bilac_races; t record; who text; rw jsonb; list jsonb; gifted boolean;
begin
  if not exists (select 1 from public.fco_bilac_races where settled_at is null and now() >= ends_at) then return; end if;
  for r in select * from public.fco_bilac_races where settled_at is null and now() >= ends_at order by round for update skip locked loop
    list := '[]';
    for t in select p.user_id, p.points, row_number() over (order by p.points desc, p.at, p.user_id)::integer as rn
             from public.fco_bilac_race_round_points p join auth.users u on u.id = p.user_id
             where p.round = r.round and p.points > 0 and coalesce(u.banned_until, '-infinity') < now() and not public.fco_is_sub(p.user_id)
             order by p.points desc, p.at, p.user_id limit 10 loop
      who := public.fco_public_name(t.user_id);
      rw := null;
      select rewards into rw from public.fco_bilac_race_rewards where rank = t.rn;
      gifted := rw is not null and jsonb_array_length(rw) > 0;
      if gifted then
        insert into public.fco_admin_gifts(user_id, rewards, note) values (t.user_id, rw, 'Quà Top ' || t.rn || ' Đua top Bi Lắc đợt ' || r.round);
        perform public.fco_live_post(t.user_id, 'rank_prize', '🏆 Chúc mừng HLV ' || who || ' đạt Top ' || t.rn || ' Đua top Bi Lắc đợt ' || r.round || '!', null);
      end if;
      list := list || jsonb_build_object('rank', t.rn, 'uid', t.user_id, 'name', who, 'points', t.points, 'gifted', gifted);
    end loop;
    update public.fco_bilac_races set settled_at = now(), winners = list where round = r.round;
  end loop;
end;
$$;
revoke all on function public.fco_bilac_race_tick() from public, anon, authenticated;

-- Bảng cho trang Bi Lắc: { rounds: [{ round, startsAt, endsAt, ended, top, me, rewards }] } (cả 2 đợt).
create or replace function public.fco_bilac_race_top() returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare uid uuid := public.fco_require_user(); r public.fco_bilac_races; my public.fco_bilac_race_round_points; top jsonb; my_rank integer; gifts jsonb; out jsonb := '[]';
begin
  perform public.fco_bilac_race_tick();
  gifts := coalesce((select jsonb_agg(jsonb_build_object('rank', rank, 'rewards', x.rewards, 'note', note) order by rank) from public.fco_bilac_race_rewards x), '[]'::jsonb);
  for r in select * from public.fco_bilac_races order by round loop
    my := null;
    select * into my from public.fco_bilac_race_round_points where round = r.round and user_id = uid;
    if r.settled_at is not null then
      top := coalesce((select jsonb_agg(jsonb_build_object('rank', (x->>'rank')::integer, 'name', x->>'name', 'points', (x->>'points')::bigint,
               'mine', (x->>'uid')::uuid = uid, 'effect', public.fco_name_effect((x->>'uid')::uuid), 'club', public.fco_club_logo((x->>'uid')::uuid))
               order by (x->>'rank')::integer) from jsonb_array_elements(r.winners) x), '[]'::jsonb);
      my_rank := (select (x->>'rank')::integer from jsonb_array_elements(r.winners) x where (x->>'uid')::uuid = uid);
    else
      top := coalesce((select jsonb_agg(jsonb_build_object('rank', t.rn, 'name', public.fco_public_name(t.user_id), 'points', t.points,
               'mine', t.user_id = uid, 'effect', public.fco_name_effect(t.user_id), 'club', public.fco_club_logo(t.user_id)) order by t.rn)
             from (select p.user_id, p.points, row_number() over (order by p.points desc, p.at, p.user_id) as rn
                   from public.fco_bilac_race_round_points p join auth.users u on u.id = p.user_id
                   where p.round = r.round and p.points > 0 and coalesce(u.banned_until, '-infinity') < now() and not public.fco_is_sub(p.user_id)
                   order by p.points desc, p.at, p.user_id limit 10) t), '[]'::jsonb);
      my_rank := case when coalesce(my.points, 0) > 0 then 1 + (select count(*) from public.fco_bilac_race_round_points o join auth.users u on u.id = o.user_id
                   where o.round = r.round and o.points > 0 and coalesce(u.banned_until, '-infinity') < now() and not public.fco_is_sub(o.user_id) and o.user_id <> uid
                     and (o.points > my.points or (o.points = my.points and (o.at < my.at or (o.at = my.at and o.user_id < uid))))) end;
    end if;
    out := out || jsonb_build_object('round', r.round, 'startsAt', (extract(epoch from r.starts_at) * 1000)::bigint, 'endsAt', (extract(epoch from r.ends_at) * 1000)::bigint,
      'ended', r.settled_at is not null, 'top', top, 'me', jsonb_build_object('points', coalesce(my.points, 0), 'rank', my_rank), 'rewards', gifts);
  end loop;
  return jsonb_build_object('rounds', out);
end;
$$;
revoke all on function public.fco_bilac_race_top() from public, anon;
grant execute on function public.fco_bilac_race_top() to authenticated;

commit;