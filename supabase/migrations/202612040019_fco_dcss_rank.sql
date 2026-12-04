begin;

-- Đường chuyền siêu sao · BXH NGÀY + BXH TỔNG có máy chủ (người dùng 2026-12-04: "làm BXH ngày và BXH tổng có máy chủ"). Chạy SAU 202612040018_fco_dcss_draft_safe_delete.sql. Chạy lại được.
--   · Điểm xếp hạng = điểm tích lũy kiếm được (mọi nguồn cộng điểm vào fco_dcss_players.points: lượt chơi, chọn bộ Thẻ Cơ Hội…), ghi bằng trigger nên không phải sửa hàm chơi.
--   · BXH ngày: theo ngày giờ Việt Nam (fco_today) lúc điểm được cộng. BXH tổng: cả sự kiện, tới fco_dcss_rank_cfg.ends_at
--     (mặc định 0h 11/12/2026 = hết ngày 10/12 theo lịch "03.12 – 10.12" của trang; tôi tự đặt — đổi: update public.fco_dcss_rank_cfg set ends_at = ... where id = 1).
--   · Chỉ tính khi sự kiện đang mở (fco_dcss_state.open) — admin chơi thử lúc đóng không lên bảng. Acc phụ không ghi (a_fco_sub_skip), tài khoản đang khoá không xếp hạng.
--   · Bằng điểm: ai đạt số điểm đó trước xếp trên (như đua top Cờ tỷ phú / VQTG).
--   · Chốt + trao quà: hết ngày thì lần gọi đầu sau đó (xem BXH / lượt chơi cộng điểm) chốt Top 10 ngày đó; hết giờ sự kiện thì chốt Top 10 BXH tổng.
--     Quà theo src/dcss-rank-prizes.ts (bảng fco_dcss_rank_rewards, 4 quà / hạng, gói dcsst-*) gửi vào "Quà từ Admin" (fco_admin_gifts) + tin LIVE. Mỗi bảng chốt 1 lần.
--   · Reset tài khoản (xoá fco_dcss_players) thì xoá luôn điểm xếp hạng chưa chốt của tài khoản đó.

do $$
declare need integer := 54; have integer;
begin
  select count(*) into have from public.fco_cat_packs where id in ('dcsst-el-all', 'dcsst-el-c1', 'dcsst-el-c10', 'dcsst-el-c2', 'dcsst-el-c3', 'dcsst-el-c4', 'dcsst-el-c5', 'dcsst-el-c6', 'dcsst-el-c7', 'dcsst-el-c8', 'dcsst-el-c9', 'dcsst-el130', 'dcsst-el131', 'dcsst-el132', 'dcsst-el133', 'dcsst-el134', 'dcsst-el135', 'dcsst-ip134-7', 'dcsst-ip135-7', 'dcsst-naruto-c1-8', 'dcsst-naruto-c10-8', 'dcsst-naruto-c2-8', 'dcsst-naruto-c3-8', 'dcsst-naruto-c4-8', 'dcsst-naruto-c5-8', 'dcsst-naruto-c6-8', 'dcsst-naruto-c7-8', 'dcsst-naruto-c8-8', 'dcsst-naruto-c9-8', 'dcsst-tkl-all-13', 'dcsst-tkl-c1-13', 'dcsst-tkl-c2-13', 'dcsst-tkl-c3-13', 'dcsst-tkl-c4-13', 'dcsst-tsu-c1-11', 'dcsst-tsu-c10-11', 'dcsst-tsu-c2-11', 'dcsst-tsu-c3-11', 'dcsst-tsu-c4-11', 'dcsst-tsu-c5-11', 'dcsst-tsu-c6-11', 'dcsst-tsu-c7-11', 'dcsst-tsu-c8-11', 'dcsst-tsu-c9-11', 'dcsst-ty26-c10-11', 'dcsst-ty26-c10-12', 'dcsst-ty26-c15-11', 'dcsst-ty26-c15-12', 'dcsst-ty26-c20-11', 'dcsst-ty26-c20-12', 'dcsst-ty26-c25-12', 'dcsst-ty26-c30-12', 'dcsst-ty26-c5-11', 'dcsst-ty26-c5-12');
  if have < need then
    raise exception 'Máy chủ mới có %/% gói quà BXH dcsst-*: đưa bản game mới lên → Quản trị FC → Đồng bộ dữ liệu, rồi chạy lại migration này.', have, need;
  end if;
end $$;

create table if not exists public.fco_dcss_rank_cfg (
  id integer primary key default 1 check (id = 1),
  ends_at timestamptz not null,
  all_settled_at timestamptz,
  all_winners jsonb not null default '[]'
);
insert into public.fco_dcss_rank_cfg (id, ends_at) values (1, '2026-12-11 00:00+07') on conflict (id) do nothing;
create table if not exists public.fco_dcss_rank_days (
  day date primary key,
  settled_at timestamptz,
  winners jsonb not null default '[]'
);
create table if not exists public.fco_dcss_day_points (
  day date not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  points integer not null default 0 check (points >= 0),
  reached_at timestamptz not null default now(),
  primary key (day, user_id)
);
create index if not exists fco_dcss_day_points_rank on public.fco_dcss_day_points(day, points desc, reached_at);
create table if not exists public.fco_dcss_all_points (
  user_id uuid primary key references auth.users(id) on delete cascade,
  points integer not null default 0 check (points >= 0),
  reached_at timestamptz not null default now()
);
create index if not exists fco_dcss_all_points_rank on public.fco_dcss_all_points(points desc, reached_at);
create table if not exists public.fco_dcss_rank_rewards (
  board text not null check (board in ('day', 'all')),
  rank smallint not null check (rank between 1 and 10),
  rewards jsonb not null default '[]' check (jsonb_typeof(rewards) = 'array'),
  primary key (board, rank)
);
alter table public.fco_dcss_rank_cfg enable row level security;
alter table public.fco_dcss_rank_days enable row level security;
alter table public.fco_dcss_day_points enable row level security;
alter table public.fco_dcss_all_points enable row level security;
alter table public.fco_dcss_rank_rewards enable row level security;
revoke all on public.fco_dcss_rank_cfg, public.fco_dcss_rank_days, public.fco_dcss_day_points, public.fco_dcss_all_points, public.fco_dcss_rank_rewards from anon, authenticated;

-- Quà từng hạng (src/dcss-rank-prizes.ts → scripts sinh migration): mỗi hạng 4 quà.
insert into public.fco_dcss_rank_rewards (board, rank, rewards) values
  ('day', 1, '[{"pack":"dcsst-el135","count":1},{"pack":"dcsst-tkl-c1-13","count":1},{"pack":"dcsst-ty26-c5-12","count":1},{"bp":1000000000000}]'),
  ('day', 2, '[{"pack":"dcsst-el134","count":1},{"pack":"dcsst-tkl-c2-13","count":1},{"pack":"dcsst-ty26-c10-12","count":1},{"bp":900000000000}]'),
  ('day', 3, '[{"pack":"dcsst-el133","count":1},{"pack":"dcsst-tkl-c3-13","count":1},{"pack":"dcsst-ty26-c15-12","count":1},{"bp":800000000000}]'),
  ('day', 4, '[{"pack":"dcsst-el132","count":1},{"pack":"dcsst-tkl-c4-13","count":1},{"pack":"dcsst-ty26-c20-12","count":1},{"bp":700000000000}]'),
  ('day', 5, '[{"pack":"dcsst-el131","count":1},{"pack":"dcsst-tkl-c1-13","count":1},{"pack":"dcsst-ty26-c25-12","count":1},{"bp":600000000000}]'),
  ('day', 6, '[{"pack":"dcsst-el130","count":1},{"pack":"dcsst-tkl-all-13","count":1},{"pack":"dcsst-ty26-c30-12","count":1},{"bp":500000000000}]'),
  ('day', 7, '[{"pack":"dcsst-el-all","count":1},{"pack":"dcsst-tkl-all-13","count":1},{"pack":"dcsst-ty26-c5-11","count":1},{"bp":400000000000}]'),
  ('day', 8, '[{"pack":"dcsst-ip135-7","count":1},{"pack":"dcsst-tkl-all-13","count":1},{"pack":"dcsst-ty26-c10-11","count":1},{"bp":300000000000}]'),
  ('day', 9, '[{"pack":"dcsst-ip134-7","count":1},{"pack":"dcsst-tkl-all-13","count":1},{"pack":"dcsst-ty26-c15-11","count":1},{"bp":200000000000}]'),
  ('day', 10, '[{"pack":"dcsst-ip134-7","count":1},{"pack":"dcsst-tkl-all-13","count":1},{"pack":"dcsst-ty26-c20-11","count":1},{"bp":100000000000}]'),
  ('all', 1, '[{"pack":"dcsst-el-c1","count":1},{"pack":"dcsst-naruto-c1-8","count":1},{"pack":"dcsst-tsu-c1-11","count":1},{"bp":10000000000000}]'),
  ('all', 2, '[{"pack":"dcsst-el-c2","count":1},{"pack":"dcsst-naruto-c2-8","count":1},{"pack":"dcsst-tsu-c2-11","count":1},{"bp":9000000000000}]'),
  ('all', 3, '[{"pack":"dcsst-el-c3","count":1},{"pack":"dcsst-naruto-c3-8","count":1},{"pack":"dcsst-tsu-c3-11","count":1},{"bp":8000000000000}]'),
  ('all', 4, '[{"pack":"dcsst-el-c4","count":1},{"pack":"dcsst-naruto-c4-8","count":1},{"pack":"dcsst-tsu-c4-11","count":1},{"bp":7000000000000}]'),
  ('all', 5, '[{"pack":"dcsst-el-c5","count":1},{"pack":"dcsst-naruto-c5-8","count":1},{"pack":"dcsst-tsu-c5-11","count":1},{"bp":6000000000000}]'),
  ('all', 6, '[{"pack":"dcsst-el-c6","count":1},{"pack":"dcsst-naruto-c6-8","count":1},{"pack":"dcsst-tsu-c6-11","count":1},{"bp":5000000000000}]'),
  ('all', 7, '[{"pack":"dcsst-el-c7","count":1},{"pack":"dcsst-naruto-c7-8","count":1},{"pack":"dcsst-tsu-c7-11","count":1},{"bp":4000000000000}]'),
  ('all', 8, '[{"pack":"dcsst-el-c8","count":1},{"pack":"dcsst-naruto-c8-8","count":1},{"pack":"dcsst-tsu-c8-11","count":1},{"bp":3000000000000}]'),
  ('all', 9, '[{"pack":"dcsst-el-c9","count":1},{"pack":"dcsst-naruto-c9-8","count":1},{"pack":"dcsst-tsu-c9-11","count":1},{"bp":2000000000000}]'),
  ('all', 10, '[{"pack":"dcsst-el-c10","count":1},{"pack":"dcsst-naruto-c10-8","count":1},{"pack":"dcsst-tsu-c10-11","count":1},{"bp":1000000000000}]')
on conflict (board, rank) do update set rewards = excluded.rewards;

-- Acc phụ: không ghi điểm xếp hạng (như fco_ctp_race_points).
drop trigger if exists a_fco_sub_skip on public.fco_dcss_day_points;
create trigger a_fco_sub_skip before insert or update on public.fco_dcss_day_points for each row execute function public.fco_sub_skip();
drop trigger if exists a_fco_sub_skip on public.fco_dcss_all_points;
create trigger a_fco_sub_skip before insert or update on public.fco_dcss_all_points for each row execute function public.fco_sub_skip();

-- Top p_limit của một bảng ('day' + ngày, hoặc 'all'): [{rank, uid, points}], bỏ tài khoản đang khoá.
create or replace function public.fco_dcss_rank_list(p_board text, p_day date, p_limit integer) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('rank', t.rn, 'uid', t.user_id, 'points', t.points) order by t.rn), '[]'::jsonb)
  from (select p.user_id, p.points, row_number() over (order by p.points desc, p.reached_at, p.user_id)::integer as rn
        from (select d.user_id, d.points, d.reached_at from public.fco_dcss_day_points d where p_board = 'day' and d.day = p_day
              union all
              select a.user_id, a.points, a.reached_at from public.fco_dcss_all_points a where p_board = 'all') p
        join auth.users u on u.id = p.user_id
        where p.points > 0 and coalesce(u.banned_until, '-infinity') < now()
        order by p.points desc, p.reached_at, p.user_id
        limit p_limit) t
$$;

-- Điểm + hạng của một người trên một bảng (hạng null = chưa có điểm).
create or replace function public.fco_dcss_rank_me(p_board text, p_day date, p_uid uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare pts integer; at timestamptz; rk integer;
begin
  if p_board = 'day' then select points, reached_at into pts, at from public.fco_dcss_day_points where day = p_day and user_id = p_uid;
  else select points, reached_at into pts, at from public.fco_dcss_all_points where user_id = p_uid; end if;
  if coalesce(pts, 0) > 0 then
    select 1 + count(*) into rk
    from (select d.user_id, d.points, d.reached_at from public.fco_dcss_day_points d where p_board = 'day' and d.day = p_day
          union all
          select a.user_id, a.points, a.reached_at from public.fco_dcss_all_points a where p_board = 'all') o
    join auth.users u on u.id = o.user_id
    where o.user_id <> p_uid and coalesce(u.banned_until, '-infinity') < now()
      and (o.points > pts or (o.points = pts and (o.reached_at < at or (o.reached_at = at and o.user_id < p_uid))));
  end if;
  return jsonb_build_object('points', coalesce(pts, 0), 'rank', rk);
end;
$$;

-- Trao quà + tin LIVE cho danh sách vừa chốt, trả danh sách kèm tên / đã gửi quà.
create or replace function public.fco_dcss_rank_award(p_board text, p_list jsonb, p_label text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare x jsonb; rw jsonb; who text; out jsonb := '[]';
begin
  for x in select value from jsonb_array_elements(p_list) loop
    who := public.fco_public_name((x->>'uid')::uuid);
    select rewards into rw from public.fco_dcss_rank_rewards where board = p_board and rank = (x->>'rank')::integer;
    if rw is not null and jsonb_array_length(rw) > 0 then
      insert into public.fco_admin_gifts (user_id, rewards, note) values ((x->>'uid')::uuid, rw, 'Quà Top ' || (x->>'rank') || ' ' || p_label || ' Đường chuyền siêu sao');
    end if;
    if (x->>'rank')::integer <= 3 then
      perform public.fco_live_post((x->>'uid')::uuid, 'rank_prize', '🏆 Chúc mừng HLV ' || who || ' đạt Top ' || (x->>'rank') || ' ' || p_label || ' Đường chuyền siêu sao!', null);
    end if;
    out := out || (x || jsonb_build_object('name', who, 'gifted', rw is not null and jsonb_array_length(rw) > 0));
  end loop;
  return out;
end;
$$;

-- Chốt các ngày đã qua + BXH tổng khi hết giờ (mỗi bảng 1 lần). Đường nhanh chỉ đọc.
create or replace function public.fco_dcss_rank_tick() returns void
language plpgsql volatile security definer set search_path = '' as $$
declare d public.fco_dcss_rank_days; c public.fco_dcss_rank_cfg;
begin
  if not exists (select 1 from public.fco_dcss_rank_days where settled_at is null and day < public.fco_today())
     and not exists (select 1 from public.fco_dcss_rank_cfg where id = 1 and all_settled_at is null and now() >= ends_at) then return; end if;
  for d in select * from public.fco_dcss_rank_days where settled_at is null and day < public.fco_today() order by day for update skip locked loop
    update public.fco_dcss_rank_days set settled_at = now(),
      winners = public.fco_dcss_rank_award('day', public.fco_dcss_rank_list('day', d.day, 10), 'BXH ngày ' || to_char(d.day, 'DD/MM'))
      where day = d.day;
  end loop;
  select * into c from public.fco_dcss_rank_cfg where id = 1 and all_settled_at is null and now() >= ends_at for update skip locked;
  if found then
    update public.fco_dcss_rank_cfg set all_settled_at = now(), all_winners = public.fco_dcss_rank_award('all', public.fco_dcss_rank_list('all', null, 10), 'BXH tổng')
      where id = 1;
  end if;
end;
$$;

-- Trigger trên fco_dcss_players: cộng phần điểm tăng thêm vào BXH ngày hôm nay + BXH tổng; xoá dòng người chơi (reset) thì xoá điểm xếp hạng.
create or replace function public.fco_dcss_rank_on_points() returns trigger
language plpgsql security definer set search_path = '' as $$
declare gain integer; today date := public.fco_today();
begin
  if tg_op = 'DELETE' then
    delete from public.fco_dcss_day_points where user_id = old.user_id;
    delete from public.fco_dcss_all_points where user_id = old.user_id;
    return old;
  end if;
  gain := new.points - case when tg_op = 'UPDATE' then old.points else 0 end;
  if gain <= 0 then return new; end if;
  if not coalesce((select open from public.fco_dcss_state where id = 1), false) then return new; end if;
  if now() >= coalesce((select ends_at from public.fco_dcss_rank_cfg where id = 1), '-infinity') then return new; end if;
  perform public.fco_dcss_rank_tick();
  insert into public.fco_dcss_rank_days (day) values (today) on conflict (day) do nothing;
  insert into public.fco_dcss_day_points (day, user_id, points, reached_at) values (today, new.user_id, gain, now())
    on conflict (day, user_id) do update set points = public.fco_dcss_day_points.points + excluded.points, reached_at = now();
  insert into public.fco_dcss_all_points (user_id, points, reached_at) values (new.user_id, gain, now())
    on conflict (user_id) do update set points = public.fco_dcss_all_points.points + excluded.points, reached_at = now();
  return new;
end;
$$;
drop trigger if exists fco_dcss_rank on public.fco_dcss_players;
create trigger fco_dcss_rank after insert or update of points or delete on public.fco_dcss_players
  for each row execute function public.fco_dcss_rank_on_points();

-- Bảng cho trang sự kiện: BXH ngày hôm nay + BXH tổng (Top 10, điểm / hạng của người xem). BXH tổng đã chốt thì trả danh sách đã chốt.
create or replace function public.fco_dcss_top() returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare uid uuid := public.fco_require_user(); today date := public.fco_today(); c public.fco_dcss_rank_cfg; all_list jsonb; me_all jsonb;
begin
  perform public.fco_dcss_rank_tick();
  select * into c from public.fco_dcss_rank_cfg where id = 1;
  if c.all_settled_at is not null then
    all_list := c.all_winners;
    me_all := jsonb_build_object('points', coalesce((select points from public.fco_dcss_all_points where user_id = uid), 0),
      'rank', (select (x->>'rank')::integer from jsonb_array_elements(c.all_winners) x where (x->>'uid')::uuid = uid));
  else
    all_list := public.fco_dcss_rank_list('all', null, 10);
    me_all := public.fco_dcss_rank_me('all', null, uid);
  end if;
  return jsonb_build_object(
    'day', jsonb_build_object('date', to_char(today, 'YYYY-MM-DD'), 'top', public.fco_dcss_rank_rows(public.fco_dcss_rank_list('day', today, 10), uid),
      'me', public.fco_dcss_rank_me('day', today, uid)),
    'all', jsonb_build_object('endsAt', (extract(epoch from c.ends_at) * 1000)::bigint, 'ended', c.all_settled_at is not null,
      'top', public.fco_dcss_rank_rows(all_list, uid), 'me', me_all));
end;
$$;

-- Dòng hiển thị: tên công khai, hiệu ứng tên, logo CLB, đánh dấu "của tôi" (không trả uid người khác).
create or replace function public.fco_dcss_rank_rows(p_list jsonb, p_uid uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('rank', (x->>'rank')::integer, 'name', coalesce(x->>'name', public.fco_public_name((x->>'uid')::uuid)),
    'points', (x->>'points')::integer, 'mine', (x->>'uid')::uuid = p_uid, 'effect', public.fco_name_effect((x->>'uid')::uuid),
    'club', public.fco_club_logo((x->>'uid')::uuid)) order by (x->>'rank')::integer), '[]'::jsonb)
  from jsonb_array_elements(p_list) x
$$;

revoke all on function public.fco_dcss_rank_list(text, date, integer), public.fco_dcss_rank_me(text, date, uuid), public.fco_dcss_rank_award(text, jsonb, text),
  public.fco_dcss_rank_tick(), public.fco_dcss_rank_on_points(), public.fco_dcss_rank_rows(jsonb, uuid) from public, anon, authenticated;
revoke all on function public.fco_dcss_top() from public, anon;
grant execute on function public.fco_dcss_top() to authenticated;

commit;