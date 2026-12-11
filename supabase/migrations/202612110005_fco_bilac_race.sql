begin;

-- Đua top Bi Lắc (người dùng 2026-12-11: "Thêm bxh đua top vào dưới sk, quà tôi sẽ thêm vào sau"). Chạy SAU 202612110002–0004. Chạy lại được.
-- Làm như Đua top Vòng Quanh Thế Giới (202611150002_fco_vqtg_race_settle.sql):
--   · Xếp theo ĐIỂM BI LẮC KIẾM ĐƯỢC TRONG ĐỢT (bảng fco_bilac_race_points), không theo tổng bilac_points (còn điểm đợt tháng 11).
--     Trigger trên fco_wallets cộng phần điểm tăng thêm khi cuộc đua đang mở — không phải sửa fco_bilac_play. Điểm kiếm được trước khi
--     chạy migration này không tính.
--   · Bằng điểm thì ai đạt số điểm đó trước xếp trên. Bỏ tài khoản đang khoá và acc phụ (trigger a_fco_sub_skip như các BXH khác).
--   · Hết giờ (mặc định 0h 18/12/2026 giờ VN = hết ngày 17/12, khớp dải "11.12 - 17.12" trên logo): lần gọi fco_bilac_race_top đầu tiên
--     chốt Top 10, gửi quà hạng (fco_bilac_race_rewards) vào "Quà từ Admin" và đăng tin LIVE. Chỉ chốt một lần.
--   · Quà: người dùng gửi sau → bảng fco_bilac_race_rewards để trống; thêm quà bằng migration riêng TRƯỚC giờ chốt, ví dụ
--       insert into public.fco_bilac_race_rewards (rank, rewards) values (1, '[{"pack":"...","count":1}]')
--         on conflict (rank) do update set rewards = excluded.rewards, note = excluded.note;
--     Hạng chưa có quà lúc chốt thì không gửi gì.
-- Đổi giờ kết thúc: update public.fco_bilac_race set ends_at = '...' where id = 1 and settled_at is null;

create table if not exists public.fco_bilac_race (
  id integer primary key default 1 check (id = 1),
  ends_at timestamptz not null,
  settled_at timestamptz,
  winners jsonb not null default '[]'
);
alter table public.fco_bilac_race enable row level security;
revoke all on public.fco_bilac_race from anon, authenticated;
insert into public.fco_bilac_race (id, ends_at) values (1, '2026-12-18 00:00+07') on conflict (id) do nothing;

create table if not exists public.fco_bilac_race_points (
  user_id uuid primary key references auth.users(id) on delete cascade,
  points bigint not null default 0 check (points >= 0),
  at timestamptz not null default now()     -- lúc điểm đua tăng gần nhất (bằng điểm thì ai tới trước xếp trên)
);
create index if not exists fco_bilac_race_points_top on public.fco_bilac_race_points (points desc, at);
alter table public.fco_bilac_race_points enable row level security;
revoke all on public.fco_bilac_race_points from anon, authenticated;
drop trigger if exists a_fco_sub_skip on public.fco_bilac_race_points;
create trigger a_fco_sub_skip before insert or update on public.fco_bilac_race_points for each row execute function public.fco_sub_skip();

create table if not exists public.fco_bilac_race_rewards (
  rank smallint primary key check (rank between 1 and 10),
  rewards jsonb not null check (jsonb_typeof(rewards) = 'array'),
  note text not null default ''             -- ghi chú hiện khi quà hạng chưa có
);
alter table public.fco_bilac_race_rewards enable row level security;
revoke all on public.fco_bilac_race_rewards from anon, authenticated;

-- Cộng điểm đua mỗi khi bilac_points tăng trong lúc đua đang mở (chưa chốt, chưa tới giờ kết thúc).
create or replace function public.fco_bilac_race_track() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if coalesce(new.bilac_points, 0) > coalesce(old.bilac_points, 0)
     and exists (select 1 from public.fco_bilac_race where id = 1 and settled_at is null and now() < ends_at) then
    insert into public.fco_bilac_race_points as p (user_id, points, at) values (new.user_id, new.bilac_points - coalesce(old.bilac_points, 0), now())
      on conflict (user_id) do update set points = p.points + excluded.points, at = now();
  end if;
  return new;
end;
$$;
revoke all on function public.fco_bilac_race_track() from public, anon, authenticated;
drop trigger if exists fco_wallets_bilac_race on public.fco_wallets;
create trigger fco_wallets_bilac_race after update of bilac_points on public.fco_wallets
  for each row execute function public.fco_bilac_race_track();

-- Hết giờ: chốt Top 10 một lần, gửi quà hạng (nếu có) vào Quà từ Admin, đăng tin LIVE cho hạng có quà.
create or replace function public.fco_bilac_race_tick() returns void
language plpgsql volatile security definer set search_path = '' as $$
declare r public.fco_bilac_race; t record; who text; rw jsonb; list jsonb := '[]';
begin
  if now() < coalesce((select ends_at from public.fco_bilac_race where id = 1 and settled_at is null), 'infinity') then return; end if;
  select * into r from public.fco_bilac_race where id = 1 for update;
  if not found or r.settled_at is not null or now() < r.ends_at then return; end if;
  for t in select p.user_id, p.points, row_number() over (order by p.points desc, p.at, p.user_id)::integer as rn
           from public.fco_bilac_race_points p join auth.users u on u.id = p.user_id
           where p.points > 0 and coalesce(u.banned_until, '-infinity') < now() and not public.fco_is_sub(p.user_id)
           order by p.points desc, p.at, p.user_id limit 10 loop
    who := public.fco_public_name(t.user_id);
    select rewards into rw from public.fco_bilac_race_rewards where rank = t.rn;
    if rw is not null and jsonb_array_length(rw) > 0 then
      insert into public.fco_admin_gifts(user_id, rewards, note) values (t.user_id, rw, 'Quà Top ' || t.rn || ' Đua top Bi Lắc');
      perform public.fco_live_post(t.user_id, 'rank_prize', '🏆 Chúc mừng HLV ' || who || ' đạt Top ' || t.rn || ' Đua top Bi Lắc!', null);
    end if;
    list := list || jsonb_build_object('rank', t.rn, 'uid', t.user_id, 'name', who, 'points', t.points);
  end loop;
  update public.fco_bilac_race set settled_at = now(), winners = list where id = 1;
end;
$$;
revoke all on function public.fco_bilac_race_tick() from public, anon, authenticated;

-- Bảng cho trang Bi Lắc: giờ kết thúc, Top 10, hạng của mình, quà từng hạng. Đã chốt thì trả bảng đã chốt (ended = true).
create or replace function public.fco_bilac_race_top() returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare uid uuid := public.fco_require_user(); r public.fco_bilac_race; my public.fco_bilac_race_points; gifts jsonb;
begin
  perform public.fco_bilac_race_tick();
  select * into r from public.fco_bilac_race where id = 1;
  select * into my from public.fco_bilac_race_points where user_id = uid;
  gifts := coalesce((select jsonb_agg(jsonb_build_object('rank', rank, 'rewards', x.rewards, 'note', note) order by rank) from public.fco_bilac_race_rewards x), '[]'::jsonb);
  if r.settled_at is not null then
    return jsonb_build_object('ended', true, 'endsAt', (extract(epoch from r.ends_at) * 1000)::bigint,
      'top', coalesce((select jsonb_agg(jsonb_build_object('rank', (x->>'rank')::integer, 'name', x->>'name', 'points', (x->>'points')::bigint,
                       'mine', (x->>'uid')::uuid = uid, 'effect', public.fco_name_effect((x->>'uid')::uuid), 'club', public.fco_club_logo((x->>'uid')::uuid))
                       order by (x->>'rank')::integer) from jsonb_array_elements(r.winners) x), '[]'::jsonb),
      'me', jsonb_build_object('points', coalesce(my.points, 0),
        'rank', (select (x->>'rank')::integer from jsonb_array_elements(r.winners) x where (x->>'uid')::uuid = uid)),
      'rewards', gifts);
  end if;
  return jsonb_build_object('ended', false, 'endsAt', (extract(epoch from r.ends_at) * 1000)::bigint,
    'top', coalesce((select jsonb_agg(jsonb_build_object('rank', t.rn, 'name', public.fco_public_name(t.user_id), 'points', t.points,
                     'mine', t.user_id = uid, 'effect', public.fco_name_effect(t.user_id), 'club', public.fco_club_logo(t.user_id)) order by t.rn)
                   from (select p.user_id, p.points, row_number() over (order by p.points desc, p.at, p.user_id) as rn
                         from public.fco_bilac_race_points p join auth.users u on u.id = p.user_id
                         where p.points > 0 and coalesce(u.banned_until, '-infinity') < now() and not public.fco_is_sub(p.user_id)
                         order by p.points desc, p.at, p.user_id limit 10) t), '[]'::jsonb),
    'me', jsonb_build_object('points', coalesce(my.points, 0),
      'rank', case when coalesce(my.points, 0) > 0 then 1 + (select count(*) from public.fco_bilac_race_points o join auth.users u on u.id = o.user_id
              where o.points > 0 and coalesce(u.banned_until, '-infinity') < now() and not public.fco_is_sub(o.user_id) and o.user_id <> uid
                and (o.points > my.points or (o.points = my.points and (o.at < my.at or (o.at = my.at and o.user_id < uid))))) end),
    'rewards', gifts);
end;
$$;
revoke all on function public.fco_bilac_race_top() from public, anon;
grant execute on function public.fco_bilac_race_top() to authenticated;

commit;