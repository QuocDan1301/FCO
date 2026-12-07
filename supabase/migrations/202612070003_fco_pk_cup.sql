-- GIẢI ĐẤU PENALTY loại trực tiếp (người dùng 2026-12-07: "Thêm giải đấu đá pen gồm nhiều đội, có thể mời người chơi khác vào, sau đó các đội
-- đá pen với nhau loại trực tiếp để vào chung kết, người vô địch sẽ nhận 500fc"; chọn: ai cũng tạo, chỗ trống ghép với máy, 4/8/16/32 đội,
-- vắng mặt thì ghép với máy).
--   · Tạo giải: chọn 4 / 8 / 16 / 32 đội (mỗi đội = 1 người chơi), nhận mã 6 ký tự gửi bạn bè nhập để vào. Chủ giải bấm Bắt đầu lúc nào cũng được:
--     người chơi xếp ngẫu nhiên vào nhánh, ô trống là MÁY. Giải chưa bắt đầu sau 60 phút tự huỷ.
--   · Mỗi trận dùng luật Penalty đối kháng (fco_pvp_matches, mode 'cup'): 5 quả mỗi bên luân phiên, hoà thì luân lưu, quá 30 quả vẫn hoà thì
--     bốc thăm. Người gặp MÁY: máy chủ sút / bắt thay máy (người sút máy fco_pk_ai_shot, thủ môn máy đoán đúng phía 50%). Máy gặp máy: mô phỏng
--     ngay khi tạo trận. Trận giải không tính BXH đối kháng.
--   · Vắng mặt (không hỏi trạng thái quá 45 giây, kể cả chưa vào trận) thì MÁY ĐÁ THAY bên đó tới hết trận, thắng vẫn đi tiếp. Bấm "Rời trận" = thua.
--   · Xong mọi trận một vòng thì tự tạo vòng sau; chung kết xong: vô địch là người chơi thì +500 FC (sổ cái 'pk_cup'), trừ khi: acc phụ, máy đá
--     thay trong trận chung kết, đã nhận quà giải hôm nay (1 lần / ngày theo giờ VN) hoặc thiết bị đã nhận cho tài khoản khác (fco_device_claim).
--     Các giới hạn này do Claude đặt để chặn cày FC bằng giải toàn máy / acc clone — sửa ở fco_pk_cup_rules().
--   · Đang ở giải (chưa bị loại) thì không ghép ngẫu nhiên / tạo / vào phòng đối kháng khác (FCO_CUP_BUSY).
--   · Không có tiến trình chạy nền: vòng sau / trận vắng mặt được xử lý khi người trong giải hỏi trạng thái (chỉ ghi khi có việc cần làm).
--   Khớp src/pkcup.ts — tests/pkcup.test.ts, supabase/tests/fco-pk-cup.pglite.mjs. Chạy SAU 202612070002_fco_penalty_fewer_deflects.sql. Chạy lại được.
begin;

do $$
begin
  if to_regprocedure('public.fco_pk_resolve(double precision, double precision, double precision, double precision[], text)') is null then
    raise exception 'Chạy 202612070001_fco_penalty_fco.sql và 202612070002_fco_penalty_fewer_deflects.sql trước file này.';
  end if;
end $$;

-- ===================== Bảng =====================
alter table public.fco_pvp_matches drop constraint if exists fco_pvp_matches_mode_check;
alter table public.fco_pvp_matches add constraint fco_pvp_matches_mode_check check (mode in ('random', 'room', 'cup'));
alter table public.fco_pvp_matches add column if not exists cup_id bigint;
alter table public.fco_pvp_matches add column if not exists bot1 boolean not null default false;  -- máy đá thay người 1
alter table public.fco_pvp_matches add column if not exists bot2 boolean not null default false;  -- người 2 là máy / máy đá thay
alter table public.fco_pvp_matches add column if not exists win_side smallint;                   -- bên thắng (1 / 2), null = hoà
create index if not exists fco_pvp_matches_cup on public.fco_pvp_matches (cup_id) where cup_id is not null;

create table if not exists public.fco_pk_cups (
  id bigint generated always as identity primary key,
  code text unique,
  host uuid not null references auth.users(id) on delete cascade,
  size integer not null check (size in (4, 8, 16, 32)),
  status text not null default 'open' check (status in ('open', 'playing', 'done', 'cancelled')),
  round integer not null default 0,
  champion_slot integer,
  champion uuid references auth.users(id) on delete set null,
  prize bigint not null default 0,
  prize_note text,
  created_at timestamptz not null default now(),
  started_at timestamptz,
  finished_at timestamptz
);
create index if not exists fco_pk_cups_status on public.fco_pk_cups (status, created_at);
alter table public.fco_pk_cups enable row level security;
revoke all on public.fco_pk_cups from public, anon, authenticated;

-- Ô trong nhánh: trước khi bắt đầu slot = thứ tự vào giải; bắt đầu thì xếp lại ngẫu nhiên, user_id null = máy (bot_no = số thứ tự máy).
create table if not exists public.fco_pk_cup_players (
  cup_id bigint not null references public.fco_pk_cups(id) on delete cascade,
  slot integer not null,
  user_id uuid references auth.users(id) on delete set null,
  bot_no integer,
  out_round integer,                 -- bị loại ở vòng này
  joined_at timestamptz not null default now(),
  primary key (cup_id, slot)
);
create unique index if not exists fco_pk_cup_players_user on public.fco_pk_cup_players (cup_id, user_id) where user_id is not null;
create index if not exists fco_pk_cup_players_uid on public.fco_pk_cup_players (user_id) where user_id is not null;
alter table public.fco_pk_cup_players enable row level security;
revoke all on public.fco_pk_cup_players from public, anon, authenticated;

-- Trận trong nhánh: vòng 1 có size/2 trận, trận idx của vòng r gặp nhau giữa người thắng trận 2·idx và 2·idx+1 vòng r−1.
create table if not exists public.fco_pk_cup_games (
  cup_id bigint not null references public.fco_pk_cups(id) on delete cascade,
  round integer not null,
  idx integer not null,
  slot_a integer not null,
  slot_b integer not null,
  match_id bigint,                   -- trận fco_pvp_matches (null = máy gặp máy, đã mô phỏng)
  a_side smallint,                   -- slot_a là người 1 hay 2 của trận
  score_a integer,
  score_b integer,
  winner_slot integer,
  primary key (cup_id, round, idx)
);
alter table public.fco_pk_cup_games enable row level security;
revoke all on public.fco_pk_cup_games from public, anon, authenticated;

-- ===================== Luật =====================
create or replace function public.fco_pk_cup_rules() returns jsonb language sql immutable set search_path = '' as $$
  select '{"sizes": [4, 8, 16, 32], "prize": 500, "prizePerDay": 1, "openMinutes": 60, "botGuess": 0.5, "firstKickSeconds": 30}'::jsonb
$$;
create or replace function public.fco_pk_cup_rounds(p_size integer) returns integer language sql immutable set search_path = '' as $$
  select round(ln(p_size) / ln(2))::integer
$$;

-- Giải tôi đang tham gia (chờ bắt đầu, hoặc đang đá mà chưa bị loại).
create or replace function public.fco_pk_cup_of(p_uid uuid) returns bigint language sql stable security definer set search_path = '' as $$
  select c.id from public.fco_pk_cup_players p join public.fco_pk_cups c on c.id = p.cup_id
   where p.user_id = p_uid and (c.status = 'open' or (c.status = 'playing' and p.out_round is null))
   order by c.id desc limit 1
$$;

-- Lựa chọn của máy cho quả hiện tại: sút (fco_pk_ai_shot) hoặc bắt (đổ người tính lúc phân xử, theo điểm rơi thật).
create or replace function public.fco_pk_cup_bot_pick(p_shooting boolean) returns jsonb language sql volatile set search_path = '' as $$
  select case when p_shooting then jsonb_build_object('shot', public.fco_pk_ai_shot(), 'auto', true, 'bot', true)
    else jsonb_build_object('dive', null, 'auto', true, 'bot', true) end
$$;

-- Máy gặp máy: mô phỏng cả trận theo luật đối kháng. Trả {bên thắng, bàn bên 1, bàn bên 2}.
create or replace function public.fco_pk_cup_sim() returns integer[] language plpgsql volatile set search_path = '' as $$
declare s1 integer := 0; s2 integer := 0; n integer := 0; k integer := (public.fco_pvp_rules()->>'kicks')::integer; t1 integer; t2 integer;
  shot jsonb; res text; guess double precision := (public.fco_pk_cup_rules()->>'botGuess')::double precision;
  most integer := (public.fco_pvp_rules()->>'maxKicks')::integer;
begin
  loop
    n := n + 1;
    shot := public.fco_pk_shoot(public.fco_pk_ai_shot(), (n + 1) / 2 >= 4);
    res := public.fco_pk_judge(shot, public.fco_pk_ai_dive((shot->>'fx')::double precision, (shot->>'fy')::double precision, guess));
    if res in ('goal', 'deflected') then
      if n % 2 = 1 then s1 := s1 + 1; else s2 := s2 + 1; end if;
    end if;
    t1 := (n + 1) / 2; t2 := n / 2;
    if n <= 2 * k then
      exit when s1 > s2 + (k - t2) or s2 > s1 + (k - t1);
    elsif n % 2 = 0 and s1 <> s2 then exit;
    end if;
    exit when n >= most;
  end loop;
  return array[case when s1 > s2 then 1 when s2 > s1 then 2 else 1 + floor(random() * 2)::integer end, s1, s2];
end $$;

-- ===================== Đối kháng: thêm máy + giải =====================
-- Như 202612070001: thêm lựa chọn của máy (bot1 / bot2) và thủ môn máy đổ người theo điểm rơi thật.
create or replace function public.fco_pvp_resolve(p_id bigint)
returns public.fco_pvp_matches language plpgsql security definer set search_path = '' as $$
declare m public.fco_pvp_matches; rules jsonb := public.fco_pvp_rules(); k integer := (rules->>'kicks')::integer; s integer; o text; res text;
  sp jsonb; kp jsonb; p1x jsonb; p2x jsonb; shot jsonb; dive jsonb; t1 integer; t2 integer; nth integer;
  guess double precision := (public.fco_pk_cup_rules()->>'botGuess')::double precision;
begin
  select * into m from public.fco_pvp_matches where id = p_id;
  if m.status <> 'playing' then return m; end if;
  s := public.fco_pvp_shooter(m.id, m.round);
  p1x := coalesce(m.pick1, case when m.bot1 then public.fco_pk_cup_bot_pick(s = 1) end);
  p2x := coalesce(m.pick2, case when m.bot2 then public.fco_pk_cup_bot_pick(s = 2) end);
  if p1x is null or p2x is null then return m; end if;
  sp := case when s = 1 then p1x else p2x end;  -- người sút
  kp := case when s = 1 then p2x else p1x end;  -- thủ môn
  shot := sp->'shot'; dive := kp->'dive';
  -- Lựa chọn kiểu cũ còn treo lúc chạy migration: quy đổi sang kiểu mới.
  if not public.fco_pk_valid_shot(shot) then
    shot := jsonb_build_object('kind', 'normal', 'power', .7, 'x', greatest(-1, least(1, coalesce((shot->>'x')::double precision, 0))));
  end if;
  -- Quả thứ mấy của người sút này (áp lực từ quả thứ 4: lượt 4, 5 và luân lưu).
  nth := (select count(*) from generate_series(1, m.round) g where public.fco_pvp_shooter(m.id, g) = s);
  shot := public.fco_pk_shoot(shot, nth >= 4);
  if coalesce((kp->>'bot')::boolean, false) then
    dive := public.fco_pk_ai_dive((shot->>'fx')::double precision, (shot->>'fy')::double precision, guess);
  else
    if not public.fco_pk_valid_dive(dive) then
      dive := jsonb_build_object('pos', 0, 'dive', public.fco_pk_best_dive(coalesce((dive->>'x')::double precision, 0), coalesce((dive->>'y')::double precision, .3)), 'dt', 0);
    end if;
    dive := public.fco_pk_dive_json(dive);
  end if;
  res := public.fco_pk_judge(shot, dive);
  o := case when res in ('goal', 'deflected') then 'goal' when res = 'saved' then 'save' else 'miss' end;
  update public.fco_pvp_matches set
    rounds = rounds || jsonb_build_array(jsonb_build_object('r', m.round, 'shooter', s, 'shot', shot || jsonb_build_object('res', res, 'pressure', nth >= 4), 'dive', dive, 'o', o,
      'auto', jsonb_build_object('shot', coalesce((sp->>'auto')::boolean, false), 'dive', coalesce((kp->>'auto')::boolean, false)),
      'bot', jsonb_build_object('shot', coalesce((sp->>'bot')::boolean, false), 'dive', coalesce((kp->>'bot')::boolean, false)))),
    score1 = score1 + (s = 1 and o = 'goal')::integer, score2 = score2 + (s = 2 and o = 'goal')::integer, pick1 = null, pick2 = null
   where id = p_id returning * into m;
  t1 := (select count(*) from generate_series(1, m.round) g where public.fco_pvp_shooter(m.id, g) = 1); t2 := m.round - t1;
  if m.round <= 2 * k then
    if m.score1 > m.score2 + (k - t2) or m.score2 > m.score1 + (k - t1) then
      return public.fco_pvp_finish(p_id, case when m.score1 > m.score2 then m.p1 else m.p2 end, 'score');
    end if;
  elsif m.round % 2 = 0 and m.score1 <> m.score2 then
    return public.fco_pvp_finish(p_id, case when m.score1 > m.score2 then m.p1 else m.p2 end, 'score');
  end if;
  if m.round >= (rules->>'maxKicks')::integer then return public.fco_pvp_finish(p_id, null, 'draw'); end if;
  update public.fco_pvp_matches set round = round + 1, deadline = now() + make_interval(secs => (rules->>'roundSeconds')::integer)
   where id = p_id returning * into m;
  return m;
end $$;

-- Như 202611240006: thêm bên thắng (win_side) — trận giải hoà quá 30 quả thì bốc thăm; trận giải xong thì đẩy nhánh đấu.
create or replace function public.fco_pvp_finish(p_id bigint, p_winner uuid, p_reason text) returns public.fco_pvp_matches
language plpgsql volatile security definer set search_path = '' as $$
declare m public.fco_pvp_matches; rules jsonb := public.fco_pvp_rules(); r1 integer; r2 integer; e1 double precision; s1 double precision; d1 integer; d2 integer;
  ws integer;
begin
  select * into m from public.fco_pvp_matches where id = p_id;
  if m.status <> 'playing' then return m; end if;
  if m.mode = 'random' and not public.fco_is_sub(m.p1) and not public.fco_is_sub(m.p2) then
    insert into public.fco_pvp_ranks(user_id) values (m.p1), (m.p2) on conflict (user_id) do nothing;
    select points into r1 from public.fco_pvp_ranks where user_id = m.p1 for update;
    select points into r2 from public.fco_pvp_ranks where user_id = m.p2 for update;
    e1 := 1 / (1 + power(10, (r2 - r1) / 400.0));
    s1 := case when p_winner = m.p1 then 1 when p_winner = m.p2 then 0 else .5 end;
    d1 := round((rules->>'k')::integer * (s1 - e1));
    if s1 = 1 then d1 := greatest(d1, 5); elsif s1 = 0 then d1 := least(d1, -5); end if;
    d2 := -d1;
    update public.fco_pvp_ranks set points = greatest(0, points + d1), wins = wins + (s1 = 1)::integer, losses = losses + (s1 = 0)::integer,
      draws = draws + (s1 = .5)::integer, updated_at = now() where user_id = m.p1;
    update public.fco_pvp_ranks set points = greatest(0, points + d2), wins = wins + (s1 = 0)::integer, losses = losses + (s1 = 1)::integer,
      draws = draws + (s1 = .5)::integer, updated_at = now() where user_id = m.p2;
  end if;
  ws := coalesce(m.win_side, case when p_winner is not null and p_winner = m.p1 then 1 when p_winner is not null and p_winner = m.p2 then 2
    when p_reason = 'score' and m.score1 <> m.score2 then case when m.score1 > m.score2 then 1 else 2 end end);
  if m.mode = 'cup' and ws is null then ws := 1 + floor(random() * 2)::integer; end if;
  update public.fco_pvp_matches set status = 'done', winner = case when m.mode = 'cup' then case ws when 1 then m.p1 when 2 then m.p2 end else p_winner end,
    win_side = ws, reason = p_reason, delta1 = d1, delta2 = d2, finished_at = now(), deadline = null
   where id = p_id returning * into m;
  if m.cup_id is not null then perform public.fco_pk_cup_advance(m.cup_id); end if;
  return m;
end;
$$;

-- Như 202611240006, thêm nhánh trận giải: vắng mặt quá 45 giây thì máy đá thay (không xử thua); cả hai bên là máy thì đá nốt ngay.
create or replace function public.fco_pvp_tick(p_id bigint) returns public.fco_pvp_matches
language plpgsql volatile security definer set search_path = '' as $$
declare m public.fco_pvp_matches; rules jsonb := public.fco_pvp_rules(); away interval := make_interval(secs => (rules->>'awaySeconds')::integer);
begin
  select * into m from public.fco_pvp_matches where id = p_id for update;
  if m.status <> 'playing' then return m; end if;
  if m.mode = 'cup' then
    if not m.bot1 and m.p1_seen < now() - away then
      update public.fco_pvp_matches set bot1 = true, p1_seen = 'infinity' where id = p_id returning * into m;
    end if;
    if not m.bot2 and coalesce(m.p2_seen, m.started_at) < now() - away then
      update public.fco_pvp_matches set bot2 = true, p2_seen = 'infinity' where id = p_id returning * into m;
    end if;
    if m.deadline is not null and now() > m.deadline + make_interval(secs => (rules->>'graceSeconds')::integer) then
      update public.fco_pvp_matches set pick1 = coalesce(pick1, case when not bot1 then public.fco_pvp_random_pick() end),
        pick2 = coalesce(pick2, case when not bot2 then public.fco_pvp_random_pick() end) where id = p_id returning * into m;
    end if;
    return public.fco_pk_cup_play(p_id);
  end if;
  if m.p1_seen < now() - away and coalesce(m.p2_seen, now()) >= now() - away then return public.fco_pvp_finish(p_id, m.p2, 'away'); end if;
  if coalesce(m.p2_seen, m.started_at) < now() - away and m.p1_seen >= now() - away then return public.fco_pvp_finish(p_id, m.p1, 'away'); end if;
  if m.deadline is not null and now() > m.deadline + make_interval(secs => (rules->>'graceSeconds')::integer) then
    update public.fco_pvp_matches set pick1 = coalesce(pick1, public.fco_pvp_random_pick()), pick2 = coalesce(pick2, public.fco_pvp_random_pick())
     where id = p_id returning * into m;
    return public.fco_pvp_resolve(p_id);
  end if;
  return m;
end;
$$;

-- Trận giải: tính quả hiện tại nếu đủ lựa chọn (máy tự chọn); hai bên đều là máy thì đá liền tới hết trận.
create or replace function public.fco_pk_cup_play(p_id bigint) returns public.fco_pvp_matches
language plpgsql volatile security definer set search_path = '' as $$
declare m public.fco_pvp_matches; i integer := 0;
begin
  m := public.fco_pvp_resolve(p_id);
  while m.status = 'playing' and m.bot1 and m.bot2 and i < 80 loop
    m := public.fco_pvp_resolve(p_id); i := i + 1;
  end loop;
  return m;
end $$;

-- Như 202611240009: thêm giải (cup), bên đối thủ là máy, ai thắng theo win_side.
create or replace function public.fco_pvp_json(m public.fco_pvp_matches, p_uid uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select case when m.id is null then null else jsonb_build_object(
    'id', m.id, 'mode', m.mode, 'status', m.status, 'code', case when m.mode = 'room' and m.p1 = p_uid then m.code end, 'cup', m.cup_id,
    'round', m.round, 'now', (extract(epoch from now()) * 1000)::bigint,
    'deadline', (extract(epoch from m.deadline) * 1000)::bigint,
    'iShoot', m.round > 0 and public.fco_pvp_shooter(m.id, m.round) = case when m.p1 = p_uid then 1 else 2 end,
    'score', case when m.p1 = p_uid then jsonb_build_array(m.score1, m.score2) else jsonb_build_array(m.score2, m.score1) end,
    'picked', case when m.p1 = p_uid then m.pick1 is not null else m.pick2 is not null end,
    'oppPicked', case when m.p1 = p_uid then m.pick2 is not null or m.bot2 else m.pick1 is not null or m.bot1 end,
    'meBot', case when m.p1 = p_uid then m.bot1 else m.bot2 end,
    'rounds', coalesce((select jsonb_agg(jsonb_build_object('r', x->'r',
        'shooter', case when (x->>'shooter')::integer = case when m.p1 = p_uid then 1 else 2 end then 'me' else 'opp' end,
        'shot', x->'shot', 'dive', x->'dive', 'o', x->>'o') order by n)
      from jsonb_array_elements(m.rounds) with ordinality t(x, n) where x ? 'shooter'), '[]'::jsonb),
    'opponent', case when (case when m.p1 = p_uid then m.p2 else m.p1 end) is null
      then case when m.mode = 'cup' then jsonb_build_object('name', 'Máy', 'club', null, 'points', (public.fco_pvp_rules()->>'start')::integer, 'bot', true) end
      else jsonb_build_object(
      'name', public.fco_public_name(case when m.p1 = p_uid then m.p2 else m.p1 end),
      'club', public.fco_club_logo(case when m.p1 = p_uid then m.p2 else m.p1 end),
      'points', coalesce((select k.points from public.fco_pvp_ranks k where k.user_id = case when m.p1 = p_uid then m.p2 else m.p1 end), (public.fco_pvp_rules()->>'start')::integer),
      'bot', case when m.p1 = p_uid then m.bot2 else m.bot1 end) end,
    'winner', case when m.status <> 'done' then null
      when m.win_side is not null then case when m.win_side = case when m.p1 = p_uid then 1 else 2 end then 'me' else 'opp' end
      when m.winner is null then 'draw' when m.winner = p_uid then 'me' else 'opp' end,
    'reason', m.reason, 'delta', case when m.p1 = p_uid then m.delta1 else m.delta2 end) end
$$;

-- Như 202611240006: rời trận giải = thua (kể cả gặp máy).
create or replace function public.fco_pvp_leave(p_id bigint) returns jsonb language plpgsql security definer set search_path = '' as $$
declare uid uuid := public.fco_require_user(); m public.fco_pvp_matches;
begin
  select * into m from public.fco_pvp_matches where id = p_id and (p1 = uid or p2 = uid) for update;
  if not found then raise exception 'FCO_PVP_NOT_FOUND' using errcode = 'P0001'; end if;
  if m.status = 'waiting' then
    update public.fco_pvp_matches set status = 'cancelled', finished_at = now() where id = p_id returning * into m;
  elsif m.status = 'playing' then
    if m.mode = 'cup' then update public.fco_pvp_matches set win_side = case when m.p1 = uid then 2 else 1 end where id = p_id; end if;
    m := public.fco_pvp_finish(p_id, case when m.p1 = uid then m.p2 else m.p1 end, 'leave');
  end if;
  return public.fco_pvp_json(m, uid);
end;
$$;

-- Như 202611240008, thêm: đang ở giải đấu thì không vào trận đối kháng khác.
create or replace function public.fco_pvp_find() returns jsonb language plpgsql security definer set search_path = '' as $$
declare uid uuid := public.fco_require_user(); m public.fco_pvp_matches := public.fco_pvp_mine(uid); rules jsonb := public.fco_pvp_rules();
begin
  perform public.fco_pvp_require_access(uid);
  if m.id is not null then return public.fco_pvp_json(m, uid); end if;
  if public.fco_pk_cup_of(uid) is not null then raise exception 'FCO_CUP_BUSY' using errcode = 'P0001'; end if;
  perform pg_advisory_xact_lock(hashtext('fco_pvp_queue'));
  update public.fco_pvp_matches set status = 'cancelled', finished_at = now()
   where mode = 'random' and status = 'waiting' and p1_seen < now() - make_interval(secs => (rules->>'queueSeconds')::integer);
  select * into m from public.fco_pvp_matches
   where mode = 'random' and status = 'waiting' and p1 <> uid
   order by created_at limit 1 for update skip locked;
  if m.id is not null then
    update public.fco_pvp_matches set p2 = uid, p2_seen = now(), status = 'playing', round = 1, started_at = now(),
      deadline = now() + make_interval(secs => (rules->>'roundSeconds')::integer) where id = m.id returning * into m;
  else
    insert into public.fco_pvp_matches(mode, p1) values ('random', uid) returning * into m;
  end if;
  return public.fco_pvp_json(m, uid);
end;
$$;

create or replace function public.fco_pvp_room_create() returns jsonb language plpgsql security definer set search_path = '' as $$
declare uid uuid := public.fco_require_user(); m public.fco_pvp_matches := public.fco_pvp_mine(uid);
  alphabet text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; c text;
begin
  perform public.fco_pvp_require_access(uid);
  if m.id is not null then raise exception 'FCO_PVP_BUSY' using errcode = 'P0001'; end if;
  if public.fco_pk_cup_of(uid) is not null then raise exception 'FCO_CUP_BUSY' using errcode = 'P0001'; end if;
  for attempt in 1..20 loop
    c := ''; for i in 1..6 loop c := c || substr(alphabet, 1 + floor(random() * length(alphabet))::integer, 1); end loop;
    exit when not exists (select 1 from public.fco_pvp_matches where code = c);
  end loop;
  insert into public.fco_pvp_matches(mode, p1, code) values ('room', uid, c) returning * into m;
  return public.fco_pvp_json(m, uid);
end;
$$;

create or replace function public.fco_pvp_room_join(p_code text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare uid uuid := public.fco_require_user(); m public.fco_pvp_matches := public.fco_pvp_mine(uid); rules jsonb := public.fco_pvp_rules();
begin
  perform public.fco_pvp_require_access(uid);
  if m.id is not null then raise exception 'FCO_PVP_BUSY' using errcode = 'P0001'; end if;
  if public.fco_pk_cup_of(uid) is not null then raise exception 'FCO_CUP_BUSY' using errcode = 'P0001'; end if;
  select * into m from public.fco_pvp_matches where code = upper(trim(coalesce(p_code, ''))) and mode = 'room' for update;
  if not found or m.status <> 'waiting' then raise exception 'FCO_PVP_NO_ROOM' using errcode = 'P0001'; end if;
  if m.p1 = uid then raise exception 'FCO_PVP_OWN_ROOM' using errcode = 'P0001'; end if;
  update public.fco_pvp_matches set p2 = uid, p2_seen = now(), status = 'playing', round = 1, started_at = now(), code = null,
    deadline = now() + make_interval(secs => (rules->>'roundSeconds')::integer) where id = m.id returning * into m;
  return public.fco_pvp_json(m, uid);
end;
$$;

-- ===================== Nhánh đấu =====================
-- Tạo một trận của nhánh: máy gặp máy thì mô phỏng luôn; có người thì mở trận đối kháng mode 'cup' (chỉ một người thì người đó là người 1).
create or replace function public.fco_pk_cup_make_game(p_cup bigint, p_round integer, p_idx integer, p_a integer, p_b integer) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare ua uuid; ub uuid; sim integer[]; m public.fco_pvp_matches; w integer;
begin
  select user_id into ua from public.fco_pk_cup_players where cup_id = p_cup and slot = p_a;
  select user_id into ub from public.fco_pk_cup_players where cup_id = p_cup and slot = p_b;
  if ua is null and ub is null then
    sim := public.fco_pk_cup_sim();
    w := case when sim[1] = 1 then p_a else p_b end;
    insert into public.fco_pk_cup_games(cup_id, round, idx, slot_a, slot_b, score_a, score_b, winner_slot)
    values (p_cup, p_round, p_idx, p_a, p_b, sim[2], sim[3], w);
    update public.fco_pk_cup_players set out_round = p_round where cup_id = p_cup and slot = case when w = p_a then p_b else p_a end;
    return;
  end if;
  insert into public.fco_pvp_matches(mode, status, p1, p2, p1_seen, p2_seen, round, started_at, deadline, cup_id, bot2)
  values ('cup', 'playing', coalesce(ua, ub), case when ua is null then null else ub end, now(),
    case when ua is not null and ub is not null then now() else 'infinity'::timestamptz end, 1, now(),
    now() + make_interval(secs => (public.fco_pk_cup_rules()->>'firstKickSeconds')::integer), p_cup, ua is null or ub is null)
  returning * into m;
  insert into public.fco_pk_cup_games(cup_id, round, idx, slot_a, slot_b, match_id, a_side)
  values (p_cup, p_round, p_idx, p_a, p_b, m.id, case when ua is not null then 1 else 2 end);
end $$;

-- Trả quà vô địch (một lần cho mỗi giải). Không trả: máy vô địch / acc phụ / máy đá thay ở chung kết / đã nhận hôm nay / thiết bị đã nhận cho acc khác.
create or replace function public.fco_pk_cup_pay(p_cup bigint) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare c public.fco_pk_cups; g public.fco_pk_cup_games; f public.fco_pvp_matches; rules jsonb := public.fco_pk_cup_rules();
  amount bigint := (rules->>'prize')::bigint; side integer; note text;
begin
  select * into c from public.fco_pk_cups where id = p_cup;
  if c.champion is null then note := 'bot';
  elsif public.fco_is_sub(c.champion) then note := 'sub';
  else
    select * into g from public.fco_pk_cup_games where cup_id = c.id and round = c.round and idx = 0;
    if g.match_id is not null then
      select * into f from public.fco_pvp_matches where id = g.match_id;
      side := case when g.winner_slot = g.slot_a then g.a_side else 3 - g.a_side end;
      if (side = 1 and f.bot1) or (side = 2 and f.bot2) then note := 'away'; end if;
    end if;
    if note is null and (select count(*) from public.fco_pk_cups x where x.champion = c.champion and x.prize > 0 and x.id <> c.id
        and (x.finished_at at time zone 'Asia/Ho_Chi_Minh')::date = public.fco_today()) >= (rules->>'prizePerDay')::integer then
      note := 'daily';
    end if;
    if note is null then
      begin
        perform public.fco_device_claim(c.champion, 'pkcup:' || public.fco_today());
        perform public.fco_wallet_lock(c.champion, 0);
        perform public.fco_apply_fc(c.champion, amount, 'pk_cup', jsonb_build_object('cup', c.id, 'size', c.size));
      exception when others then
        note := case when sqlerrm like '%FCO_DEVICE_LIMIT%' then 'device' else 'error' end;
      end;
    end if;
  end if;
  update public.fco_pk_cups set prize = case when note is null then amount else 0 end, prize_note = note where id = c.id;
end $$;

-- Chép kết quả trận đã xong; đủ cả vòng thì tạo vòng sau (máy gặp máy mô phỏng luôn, có thể dồn nhiều vòng); xong chung kết thì trao giải.
create or replace function public.fco_pk_cup_advance(p_cup bigint) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare c public.fco_pk_cups; g public.fco_pk_cup_games; m public.fco_pvp_matches; total integer; ws integer; a integer; b integer;
begin
  select * into c from public.fco_pk_cups where id = p_cup for update;
  if not found or c.status <> 'playing' then return; end if;
  total := public.fco_pk_cup_rounds(c.size);
  loop
    for g in select * from public.fco_pk_cup_games where cup_id = c.id and round = c.round and winner_slot is null and match_id is not null loop
      select * into m from public.fco_pvp_matches where id = g.match_id;
      if m.status = 'done' and m.win_side is not null then
        ws := case when m.win_side = g.a_side then g.slot_a else g.slot_b end;
        update public.fco_pk_cup_games set winner_slot = ws,
          score_a = case when g.a_side = 1 then m.score1 else m.score2 end, score_b = case when g.a_side = 1 then m.score2 else m.score1 end
         where cup_id = g.cup_id and round = g.round and idx = g.idx;
        update public.fco_pk_cup_players set out_round = c.round where cup_id = c.id and slot = case when ws = g.slot_a then g.slot_b else g.slot_a end;
      end if;
    end loop;
    if exists (select 1 from public.fco_pk_cup_games where cup_id = c.id and round = c.round and winner_slot is null) then return; end if;
    if c.round >= total then
      select winner_slot into ws from public.fco_pk_cup_games where cup_id = c.id and round = c.round and idx = 0;
      update public.fco_pk_cups set status = 'done', champion_slot = ws, finished_at = now(),
        champion = (select user_id from public.fco_pk_cup_players where cup_id = c.id and slot = ws)
       where id = c.id returning * into c;
      perform public.fco_pk_cup_pay(c.id);
      return;
    end if;
    for i in 0 .. (c.size >> (c.round + 1)) - 1 loop
      select winner_slot into a from public.fco_pk_cup_games where cup_id = c.id and round = c.round and idx = 2 * i;
      select winner_slot into b from public.fco_pk_cup_games where cup_id = c.id and round = c.round and idx = 2 * i + 1;
      perform public.fco_pk_cup_make_game(c.id, c.round + 1, i, a, b);
    end loop;
    update public.fco_pk_cups set round = round + 1 where id = c.id returning * into c;
  end loop;
end $$;

-- Xử lý trận của vòng hiện tại cần chốt (hết giờ / có người vắng mặt chưa chuyển sang máy). Chỉ ghi khi có việc.
create or replace function public.fco_pk_cup_drive(p_cup bigint) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare rules jsonb := public.fco_pvp_rules(); away interval := make_interval(secs => (rules->>'awaySeconds')::integer);
  grace interval := make_interval(secs => (rules->>'graceSeconds')::integer); mid bigint;
begin
  for mid in select m.id from public.fco_pk_cup_games g join public.fco_pk_cups c on c.id = g.cup_id and c.round = g.round
      join public.fco_pvp_matches m on m.id = g.match_id
     where g.cup_id = p_cup and c.status = 'playing' and m.status = 'playing'
       and ((m.deadline is not null and now() > m.deadline + grace) or (not m.bot1 and m.p1_seen < now() - away)
         or (not m.bot2 and coalesce(m.p2_seen, m.started_at) < now() - away)) loop
    perform public.fco_pvp_tick(mid);
  end loop;
end $$;

-- Giải nhìn từ phía p_uid.
create or replace function public.fco_pk_cup_json(p_cup bigint, p_uid uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('id', c.id, 'code', case when c.status = 'open' then c.code end, 'size', c.size, 'status', c.status,
    'round', c.round, 'rounds', public.fco_pk_cup_rounds(c.size), 'isHost', c.host = p_uid, 'host', public.fco_public_name(c.host),
    'now', (extract(epoch from now()) * 1000)::bigint, 'createdAt', (extract(epoch from c.created_at) * 1000)::bigint,
    'active', c.status = 'open' or (c.status = 'playing' and exists (select 1 from public.fco_pk_cup_players p where p.cup_id = c.id and p.user_id = p_uid and p.out_round is null)),
    'players', coalesce((select jsonb_agg(jsonb_build_object('slot', p.slot,
        'name', case when p.user_id is null then 'Máy ' || coalesce(p.bot_no, p.slot + 1) else public.fco_public_name(p.user_id) end,
        'club', case when p.user_id is null then null else public.fco_club_logo(p.user_id) end,
        'bot', p.user_id is null, 'me', coalesce(p.user_id = p_uid, false), 'out', p.out_round) order by p.slot)
      from public.fco_pk_cup_players p where p.cup_id = c.id), '[]'::jsonb),
    'games', coalesce((select jsonb_agg(jsonb_build_object('round', g.round, 'idx', g.idx, 'a', g.slot_a, 'b', g.slot_b,
        'score', case when g.winner_slot is not null then jsonb_build_array(g.score_a, g.score_b)
          when m.id is not null then case when g.a_side = 1 then jsonb_build_array(m.score1, m.score2) else jsonb_build_array(m.score2, m.score1) end end,
        'winner', g.winner_slot, 'match', g.match_id, 'live', coalesce(m.status = 'playing', false)) order by g.round, g.idx)
      from public.fco_pk_cup_games g left join public.fco_pvp_matches m on m.id = g.match_id where g.cup_id = c.id), '[]'::jsonb),
    'myMatch', (select m.id from public.fco_pk_cup_games g join public.fco_pvp_matches m on m.id = g.match_id
      where g.cup_id = c.id and m.status = 'playing' and (m.p1 = p_uid or m.p2 = p_uid) limit 1),
    'champion', c.champion_slot, 'prize', c.prize, 'prizeNote', c.prize_note)
  from public.fco_pk_cups c where c.id = p_cup
$$;

-- Huỷ giải chưa bắt đầu quá hạn (không ai bấm Bắt đầu).
create or replace function public.fco_pk_cup_expire() returns void language sql volatile security definer set search_path = '' as $$
  update public.fco_pk_cups set status = 'cancelled', code = null, finished_at = now()
   where status = 'open' and created_at < now() - make_interval(mins => (public.fco_pk_cup_rules()->>'openMinutes')::integer)
$$;

-- ===================== Người chơi =====================
-- Giải gần nhất của tôi: đang chờ / đang đá, hoặc vừa xong trong 30 phút (để xem kết quả).
create or replace function public.fco_pk_cup_current() returns jsonb language plpgsql security definer set search_path = '' as $$
declare uid uuid := public.fco_require_user(); cid bigint;
begin
  perform public.fco_pvp_require_access(uid);
  perform public.fco_pk_cup_expire();
  select c.id into cid from public.fco_pk_cup_players p join public.fco_pk_cups c on c.id = p.cup_id
   where p.user_id = uid and (c.status in ('open', 'playing') or (c.status = 'done' and c.finished_at > now() - interval '30 minutes'))
   order by c.id desc limit 1;
  if cid is null then return null; end if;
  perform public.fco_pk_cup_drive(cid);
  return public.fco_pk_cup_json(cid, uid);
end $$;

create or replace function public.fco_pk_cup_create(p_size integer) returns jsonb language plpgsql security definer set search_path = '' as $$
declare uid uuid := public.fco_require_user(); alphabet text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; v_code text; cid bigint;
begin
  perform public.fco_pvp_require_access(uid);
  if p_size is null or p_size not in (4, 8, 16, 32) then raise exception 'FCO_CUP_BAD_SIZE' using errcode = '22023'; end if;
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

create or replace function public.fco_pk_cup_join(p_code text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare uid uuid := public.fco_require_user(); c public.fco_pk_cups; n integer;
begin
  perform public.fco_pvp_require_access(uid);
  perform pg_advisory_xact_lock(hashtext('fco_pk_cup_user:' || uid::text));
  perform public.fco_pk_cup_expire();
  select * into c from public.fco_pk_cups x where x.code = upper(trim(coalesce(p_code, ''))) for update;
  if not found or c.status <> 'open' then raise exception 'FCO_CUP_NOT_FOUND' using errcode = 'P0001'; end if;
  if exists (select 1 from public.fco_pk_cup_players p where p.cup_id = c.id and p.user_id = uid) then return public.fco_pk_cup_json(c.id, uid); end if;
  if public.fco_pk_cup_of(uid) is not null then raise exception 'FCO_CUP_BUSY' using errcode = 'P0001'; end if;
  if (public.fco_pvp_mine(uid)).id is not null then raise exception 'FCO_PVP_BUSY' using errcode = 'P0001'; end if;
  select count(*) into n from public.fco_pk_cup_players p where p.cup_id = c.id;
  if n >= c.size then raise exception 'FCO_CUP_FULL' using errcode = 'P0001'; end if;
  insert into public.fco_pk_cup_players(cup_id, slot, user_id)
  values (c.id, (select coalesce(max(p.slot), -1) + 1 from public.fco_pk_cup_players p where p.cup_id = c.id), uid);
  return public.fco_pk_cup_json(c.id, uid);
end $$;

-- Rời giải trước khi bắt đầu (chủ giải rời = huỷ giải). Đã bắt đầu thì không rời được: vắng mặt thì máy đá thay.
create or replace function public.fco_pk_cup_leave(p_id bigint) returns jsonb language plpgsql security definer set search_path = '' as $$
declare uid uuid := public.fco_require_user(); c public.fco_pk_cups;
begin
  select * into c from public.fco_pk_cups where id = p_id for update;
  if not found or not exists (select 1 from public.fco_pk_cup_players p where p.cup_id = c.id and p.user_id = uid) then
    raise exception 'FCO_CUP_NOT_FOUND' using errcode = 'P0001';
  end if;
  if c.status <> 'open' then raise exception 'FCO_CUP_STARTED' using errcode = 'P0001'; end if;
  if c.host = uid then
    update public.fco_pk_cups set status = 'cancelled', code = null, finished_at = now() where id = c.id;
  else
    delete from public.fco_pk_cup_players p where p.cup_id = c.id and p.user_id = uid;
  end if;
  return public.fco_pk_cup_json(c.id, uid);
end $$;

-- Chủ giải bắt đầu: xếp người chơi ngẫu nhiên vào nhánh, ô trống là máy, tạo vòng 1.
create or replace function public.fco_pk_cup_start(p_id bigint) returns jsonb language plpgsql security definer set search_path = '' as $$
declare uid uuid := public.fco_require_user(); c public.fco_pk_cups; humans uuid[]; slots integer[]; nh integer;
begin
  select * into c from public.fco_pk_cups where id = p_id for update;
  if not found or c.host <> uid then raise exception 'FCO_CUP_NOT_FOUND' using errcode = 'P0001'; end if;
  if c.status <> 'open' then return public.fco_pk_cup_json(c.id, uid); end if;
  humans := array(select p.user_id from public.fco_pk_cup_players p where p.cup_id = c.id and p.user_id is not null order by random());
  nh := coalesce(cardinality(humans), 0);
  slots := array(select g from generate_series(0, c.size - 1) g order by random());
  delete from public.fco_pk_cup_players p where p.cup_id = c.id;
  for i in 1 .. c.size loop
    insert into public.fco_pk_cup_players(cup_id, slot, user_id, bot_no)
    values (c.id, slots[i], case when i <= nh then humans[i] end, case when i > nh then i - nh end);
  end loop;
  update public.fco_pk_cups set status = 'playing', round = 1, started_at = now(), code = null where id = c.id;
  for i in 0 .. c.size / 2 - 1 loop
    perform public.fco_pk_cup_make_game(c.id, 1, i, 2 * i, 2 * i + 1);
  end loop;
  perform public.fco_pk_cup_advance(c.id);
  return public.fco_pk_cup_json(c.id, uid);
end $$;

-- Trạng thái giải (người trong giải hỏi định kỳ): chỉ đọc, trừ khi có trận cần chốt.
create or replace function public.fco_pk_cup_state(p_id bigint) returns jsonb language plpgsql security definer set search_path = '' as $$
declare uid uuid := public.fco_require_user();
begin
  if not exists (select 1 from public.fco_pk_cup_players p where p.cup_id = p_id and p.user_id = uid) then
    raise exception 'FCO_CUP_NOT_FOUND' using errcode = 'P0001';
  end if;
  perform public.fco_pk_cup_drive(p_id);
  return public.fco_pk_cup_json(p_id, uid);
end $$;

-- ===================== Quyền =====================
revoke all on function public.fco_pk_cup_rules(), public.fco_pk_cup_rounds(integer), public.fco_pk_cup_of(uuid), public.fco_pk_cup_bot_pick(boolean),
  public.fco_pk_cup_sim(), public.fco_pk_cup_play(bigint), public.fco_pk_cup_make_game(bigint, integer, integer, integer, integer),
  public.fco_pk_cup_pay(bigint), public.fco_pk_cup_advance(bigint), public.fco_pk_cup_drive(bigint), public.fco_pk_cup_json(bigint, uuid),
  public.fco_pk_cup_expire(), public.fco_pvp_resolve(bigint), public.fco_pvp_finish(bigint, uuid, text), public.fco_pvp_tick(bigint),
  public.fco_pvp_json(public.fco_pvp_matches, uuid) from public, anon, authenticated;
revoke all on function public.fco_pk_cup_current(), public.fco_pk_cup_create(integer), public.fco_pk_cup_join(text), public.fco_pk_cup_leave(bigint),
  public.fco_pk_cup_start(bigint), public.fco_pk_cup_state(bigint), public.fco_pvp_leave(bigint), public.fco_pvp_find(), public.fco_pvp_room_create(),
  public.fco_pvp_room_join(text) from public, anon;
grant execute on function public.fco_pk_cup_current(), public.fco_pk_cup_create(integer), public.fco_pk_cup_join(text), public.fco_pk_cup_leave(bigint),
  public.fco_pk_cup_start(bigint), public.fco_pk_cup_state(bigint), public.fco_pvp_leave(bigint), public.fco_pvp_find(), public.fco_pvp_room_create(),
  public.fco_pvp_room_join(text) to authenticated;

commit;
