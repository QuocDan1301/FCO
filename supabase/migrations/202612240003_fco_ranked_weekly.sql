-- GLXH Cấm mùa. Chạy sau 202612240002_fco_ranked_tier_prizes.sql.
-- Giữ một trận đang đá / HLV. Điểm, lịch sử, quà lên bậc và Top 3 tách theo bảng.
-- Cả hai bảng dùng chung lịch chốt, nhiệm vụ và giới hạn lượt quay GLXH mỗi ngày.
begin;

alter table public.fco_ranked add column if not exists board text not null default 'ranked' check (board in ('ranked','weekly'));
alter table public.fco_ranked_pending add column if not exists board text not null default 'ranked' check (board in ('ranked','weekly'));
alter table public.fco_ranked_matches add column if not exists board text not null default 'ranked' check (board in ('ranked','weekly'));
alter table public.fco_ranked_tier_claims add column if not exists board text not null default 'ranked' check (board in ('ranked','weekly'));
do $$
begin
  if not exists (select 1 from pg_constraint where conrelid = 'public.fco_ranked'::regclass and contype = 'p' and cardinality(conkey) = 2) then
    alter table public.fco_ranked drop constraint fco_ranked_pkey, add primary key (user_id, board);
  end if;
  if not exists (select 1 from pg_constraint where conrelid = 'public.fco_ranked_tier_claims'::regclass and contype = 'p' and cardinality(conkey) = 4) then
    alter table public.fco_ranked_tier_claims drop constraint fco_ranked_tier_claims_pkey, add primary key (round, user_id, board, tier);
  end if;
end $$;
create index if not exists fco_ranked_board_points on public.fco_ranked(board, points desc, updated_at, user_id);
alter table public.fco_rank_winners drop constraint if exists fco_rank_winners_board_check;
alter table public.fco_rank_winners add constraint fco_rank_winners_board_check check (board in ('ranked','weekly','penalty','plus8'));

-- Lần mở đầu tuần bốc 5 tên mùa khác nhau, mỗi mùa có xác suất như nhau.
-- Khoá theo ngày thứ Hai để các yêu cầu đồng thời cùng đọc một kết quả.
create table if not exists public.fco_ranked_bans (
  week_start date primary key,
  seasons text[] not null check (cardinality(seasons) = 5)
);
alter table public.fco_ranked_bans enable row level security;
revoke all on public.fco_ranked_bans from public, anon, authenticated;

create or replace function public.fco_ranked_week() returns date
language sql stable set search_path = '' as $$
  select date_trunc('week', now() at time zone 'Asia/Ho_Chi_Minh')::date
$$;

create or replace function public.fco_ranked_bans_now() returns text[]
language plpgsql volatile security definer set search_path = '' as $$
declare d date := public.fco_ranked_week(); bans text[];
begin
  select seasons into bans from public.fco_ranked_bans where week_start = d;
  if found then return bans; end if;
  perform pg_advisory_xact_lock(241203, d - date '2000-01-01');
  select seasons into bans from public.fco_ranked_bans where week_start = d;
  if found then return bans; end if;
  select array_agg(season order by season) into bans from (
    select season from public.fco_cat_players where btrim(season) <> '' group by season order by random() limit 5
  ) pool;
  if cardinality(bans) is distinct from 5 then raise exception 'FCO_RANKED_BANS_UNAVAILABLE'; end if;
  insert into public.fco_ranked_bans(week_start, seasons) values (d, bans);
  return bans;
end;
$$;

-- Chỉ kiểm tra pid do máy chủ lấy từ fco_inv_card / fco_ranked_opp_eval.
create or replace function public.fco_ranked_eligible(p_slots jsonb, p_bans text[]) returns boolean
language sql stable security definer set search_path = '' as $$
  select count(*) = 11 from jsonb_array_elements(p_slots) s
    join public.fco_cat_players c on c.id = (s->>'pid')::integer
    where btrim(c.season) <> '' and not (c.season = any(p_bans))
$$;
revoke all on function public.fco_ranked_week(), public.fco_ranked_bans_now(), public.fco_ranked_eligible(jsonb, text[]) from public, anon, authenticated;

create or replace function public.fco_ranked_me_for(p_uid uuid, p_board text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('points', coalesce(r.points, 1000), 'tier', public.fco_ranked_tier(coalesce(r.points, 1000)),
    'wins', coalesce(r.wins, 0), 'draws', coalesce(r.draws, 0), 'losses', coalesce(r.losses, 0),
    'rank', case when r.wins + r.draws + r.losses > 0 then 1 + (select count(*) from public.fco_ranked o
      where o.board = p_board and o.wins + o.draws + o.losses > 0 and o.points > r.points) end)
  from (select 1) one left join public.fco_ranked r on r.user_id = p_uid and r.board = p_board
$$;

create or replace function public.fco_ranked_me(p_uid uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select public.fco_ranked_me_for(p_uid, 'ranked')
$$;
revoke all on function public.fco_ranked_me_for(uuid,text), public.fco_ranked_me(uuid) from public, anon, authenticated;

create or replace function public.fco_ranked_tier_award_for(p_board text, p_uid uuid, p_points integer) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare rnd integer := (select r.round from public.fco_rank_round r where r.id = 1); t record; res jsonb := '[]';
begin
  if rnd is null or p_uid is null or public.fco_is_sub(p_uid) then return res; end if;
  for t in select z.tier, z.fc from public.fco_ranked_tier_prizes z where z.min_points <= p_points and z.fc > 0 order by z.min_points loop
    insert into public.fco_ranked_tier_claims(round, user_id, board, tier, fc) values (rnd, p_uid, p_board, t.tier, t.fc) on conflict do nothing;
    if found then
      perform public.fco_wallet_lock(p_uid);
      perform public.fco_apply_fc(p_uid, t.fc, 'ranked_tier', jsonb_build_object('round', rnd, 'board', p_board, 'tier', t.tier));
      res := res || jsonb_build_array(jsonb_build_object('tier', t.tier, 'fc', t.fc));
    end if;
  end loop;
  return res;
end;
$$;
revoke all on function public.fco_ranked_tier_award_for(text, uuid, integer) from public, anon, authenticated;

-- Tính điểm Elo một trận (giữ luật cũ: K 32, thắng ≥ +5, thua = nửa Elo ≤ −3 rồi −5, hoà ±5) + quà mốc bậc.
create or replace function public.fco_ranked_settle_for(p_board text, p_uid uuid, p_for integer, p_against integer, p_opponent text, p_opp_points integer,
  p_team jsonb, p_team_ovr integer, p_formation text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare me public.fco_ranked; expected double precision; result double precision; delta integer; pts integer; rew jsonb;
begin
  select * into me from public.fco_ranked where user_id = p_uid and board = p_board for update;
  expected := 1 / (1 + power(10, (p_opp_points - me.points) / 400.0));
  result := case when p_for > p_against then 1 when p_for = p_against then .5 else 0 end;
  delta := round(32 * (result - expected));
  if result = 1 then delta := greatest(delta, 5);
  elsif result = 0 then delta := least(round(16 * (result - expected))::integer, -3) - 5;
  else delta := greatest(-5, least(5, round(16 * (result - expected))::integer)); end if;
  pts := greatest(0, me.points + delta); delta := pts - me.points;
  update public.fco_ranked set points = pts, wins = wins + (result = 1)::integer, draws = draws + (result = .5)::integer, losses = losses + (result = 0)::integer,
    team = coalesce(p_team, team), team_ovr = coalesce(p_team_ovr, team_ovr), formation = coalesce(p_formation, formation), updated_at = now() where user_id = p_uid and board = p_board;
  insert into public.fco_ranked_matches(user_id, board, opponent, goals_for, goals_against, delta, points) values (p_uid, p_board, p_opponent, p_for, p_against, delta, pts);
  delete from public.fco_ranked_matches where user_id = p_uid and board = p_board and id not in (select id from public.fco_ranked_matches where user_id = p_uid and board = p_board order by at desc, id desc limit 30);
  rew := public.fco_ranked_tier_award_for(p_board, p_uid, pts);
  return jsonb_build_object('delta', delta, 'points', pts, 'tier', public.fco_ranked_tier(pts), 'score', jsonb_build_array(p_for, p_against), 'tierReward', rew);
end;
$$;
revoke all on function public.fco_ranked_settle_for(text, uuid, integer, integer, text, integer, jsonb, integer, text) from public, anon, authenticated;

-- Tính một trận đang đá (đã xoá khỏi fco_ranked_pending). Trận của vòng đã chốt: chỉ ghi lịch sử, không đổi điểm vòng mới.
create or replace function public.fco_ranked_settle_pending(p public.fco_ranked_pending, p_abandon boolean default false) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare cur integer := (select r.round from public.fco_rank_round r where r.id = 1); pts integer;
  gf integer := case when p_abandon then 0 else p.goals_for end; ga integer := case when p_abandon then 3 else p.goals_against end;
  opp text := p.opponent || case when p_abandon then ' (bỏ trận)' else '' end;
begin
  if p.round is not null and cur is not null and p.round <> cur then
    select coalesce(max(x.points), 1000) into pts from public.fco_ranked x where x.user_id = p.user_id and x.board = p.board;
    insert into public.fco_ranked_matches(user_id, board, opponent, goals_for, goals_against, delta, points)
      values (p.user_id, p.board, opp || ' · vòng ' || p.round || ' đã chốt', gf, ga, 0, pts);
    return jsonb_build_object('delta', 0, 'points', pts, 'tier', public.fco_ranked_tier(pts), 'score', jsonb_build_array(gf, ga), 'tierReward', '[]'::jsonb, 'stale', true);
  end if;
  if p_abandon then return public.fco_ranked_settle_for(p.board, p.user_id, gf, ga, opp, p.opp_points, null, null, null); end if;
  return public.fco_ranked_settle_for(p.board, p.user_id, gf, ga, opp, p.opp_points, p.team, p.team_ovr, p.formation);
end;
$$;
revoke all on function public.fco_ranked_settle_pending(public.fco_ranked_pending, boolean) from public, anon, authenticated;

-- Lúc chốt vòng (gọi trong fco_rank_round_tick khi đang giữ khoá vòng): tính ngay mọi trận bắt đầu trước giờ chốt để điểm vào đúng vòng.
-- Dòng đang bị giao dịch khác khoá thì bỏ qua (không chờ → không kẹt khoá); trận đó tự tính sau, rơi vào nhánh "vòng đã chốt".
create or replace function public.fco_ranked_settle_due(p_round integer, p_ends timestamptz) returns integer
language plpgsql volatile security definer set search_path = '' as $$
declare p public.fco_ranked_pending; n integer := 0;
begin
  for p in select pp.* from public.fco_ranked_pending pp join public.fco_ranked x on x.user_id = pp.user_id and x.board = pp.board
            where pp.started_at < p_ends and (pp.round is null or pp.round = p_round)
            order by pp.user_id for update of pp, x skip locked loop
    delete from public.fco_ranked_pending where user_id = p.user_id;
    perform public.fco_ranked_settle_pending(p);
    n := n + 1;
  end loop;
  return n;
end;
$$;
revoke all on function public.fco_ranked_settle_due(integer, timestamptz) from public, anon, authenticated;

-- Giữ chữ ký nội bộ cũ cho các lời gọi của bảng thường.
create or replace function public.fco_ranked_tier_award(p_uid uuid, p_points integer) returns jsonb
language sql volatile security definer set search_path = '' as $$
  select public.fco_ranked_tier_award_for('ranked', p_uid, p_points)
$$;
create or replace function public.fco_ranked_settle(p_uid uuid, p_for integer, p_against integer, p_opponent text, p_opp_points integer,
  p_team jsonb, p_team_ovr integer, p_formation text) returns jsonb
language sql volatile security definer set search_path = '' as $$
  select public.fco_ranked_settle_for('ranked', p_uid, p_for, p_against, p_opponent, p_opp_points, p_team, p_team_ovr, p_formation)
$$;
revoke all on function public.fco_ranked_tier_award(uuid,integer), public.fco_ranked_settle(uuid,integer,integer,text,integer,jsonb,integer,text) from public, anon, authenticated;

-- Giữ nguyên mô phỏng, OVR, CSA vàng và giới hạn lương của máy chủ.
-- Mỗi điểm chèn phải khớp đúng một lần. Nếu bản gốc khác, huỷ toàn bộ giao dịch.
do $patch$
declare def text := pg_get_functiondef('public.fco_ranked_play(jsonb)'::regprocedure);
  pair text[];
  changes constant text[][] := array[
    ['uid uuid := public.fco_require_user();', $v$uid uuid := public.fco_require_user();
  v_board text := coalesce(p_team->>'board', 'ranked'); bans text[];$v$],
    [$v$if jsonb_typeof(p_team->'slots') <> 'array'$v$, $v$if v_board not in ('ranked','weekly') then raise exception 'FCO_BAD_BOARD'; end if;
  if jsonb_typeof(p_team->'slots') is distinct from 'array'$v$],
    ['insert into public.fco_ranked(user_id) values (uid) on conflict (user_id) do nothing;',
     $v$perform pg_advisory_xact_lock(241204, hashtext(uid::text));
  if v_board = 'weekly' then
    bans := public.fco_ranked_bans_now();
    if p_team->>'week' is distinct from to_char(public.fco_ranked_week(), 'YYYY-MM-DD') then raise exception 'FCO_RANKED_WEEK_CHANGED'; end if;
  end if;
  insert into public.fco_ranked(user_id, board) values (uid, v_board) on conflict (user_id, board) do nothing;$v$],
    ['from public.fco_ranked where user_id = uid for update;', 'from public.fco_ranked where user_id = uid and board = v_board for update;'],
    ['from public.fco_ranked where user_id = uid;', 'from public.fco_ranked where user_id = uid and board = v_board;'],
    ['finals := public.fco_ranked_final_ovrs(items);', $v$if v_board = 'weekly' and not public.fco_ranked_eligible(items, bans) then
    raise exception 'FCO_RANKED_BANNED';
  end if;
  finals := public.fco_ranked_final_ovrs(items);$v$],
    [$v$'pid', (card->>'playerId')::integer, 'pos'$v$, $v$'pid', (card->>'playerId')::integer, 'lv', (card->>'level')::integer, 'pos'$v$],
    ['where r.user_id <> uid', 'where r.board = v_board and r.user_id <> uid'],
    ['continue when ev is null', $v$continue when v_board = 'weekly' and not public.fco_ranked_eligible(ev->'slots', bans);
      continue when ev is null$v$],
    ['fco_ranked_pending(user_id, goals_for,', 'fco_ranked_pending(user_id, board, goals_for,'],
    ['values (uid, gm, go, opp_name,', 'values (uid, v_board, gm, go, opp_name,'],
    ['else opp_uid end where user_id = uid;', 'else opp_uid end where user_id = uid and board = v_board;']
  ];
begin
  if strpos(def, 'fco_ranked_bans_now') > 0 then return; end if;
  foreach pair slice 1 in array changes loop
    if (length(def) - length(replace(def, pair[1], ''))) <> length(pair[1]) then
      raise exception 'Không thể cập nhật fco_ranked_play tại %', pair[1];
    end if;
    def := replace(def, pair[1], pair[2]);
  end loop;
  execute def;
end $patch$;

-- Một trận cho mỗi tài khoản, kể cả khi mở hai tab ở hai chế độ.
create or replace function public.fco_ranked_resolve(p_uid uuid) returns boolean
language plpgsql volatile security definer set search_path = '' as $$
declare p public.fco_ranked_pending;
begin
  perform public.fco_rank_round_tick();
  perform pg_advisory_xact_lock(241204, hashtext(p_uid::text));
  perform 1 from public.fco_ranked where user_id = p_uid order by board for update;
  select * into p from public.fco_ranked_pending where user_id = p_uid for update;
  if not found then return false; end if;
  if now() - p.started_at < interval '200 seconds' then return true; end if;
  delete from public.fco_ranked_pending where user_id = p_uid;
  perform public.fco_ranked_settle_pending(p);
  return false;
end;
$$;

create or replace function public.fco_ranked_end_for(p_board text, p_abandon boolean) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare uid uuid := public.fco_require_user(); p public.fco_ranked_pending; m public.fco_ranked_matches; result jsonb;
begin
  perform public.fco_rank_round_tick();
  perform pg_advisory_xact_lock(241204, hashtext(uid::text));
  perform 1 from public.fco_ranked where user_id = uid and board = p_board for update;
  select * into p from public.fco_ranked_pending where user_id = uid and board = p_board for update;
  if found then
    if not p_abandon and now() - p.started_at < interval '200 seconds' then raise exception 'FCO_RANKED_EARLY'; end if;
    delete from public.fco_ranked_pending where user_id = uid;
    result := public.fco_ranked_settle_pending(p, p_abandon);
  else
    if p_abandon then raise exception 'FCO_RANKED_NO_MATCH'; end if;
    select * into m from public.fco_ranked_matches where user_id = uid and board = p_board order by at desc, id desc limit 1;
    if not found then raise exception 'FCO_RANKED_NO_MATCH'; end if;
    result := jsonb_build_object('delta', m.delta, 'points', m.points, 'tier', public.fco_ranked_tier(m.points),
      'score', jsonb_build_array(m.goals_for, m.goals_against), 'tierReward', '[]'::jsonb);
  end if;
  return result || jsonb_build_object('state', public.fco_ranked_me_for(uid, p_board));
end;
$$;

create or replace function public.fco_ranked_state_for(p_board text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare uid uuid := public.fco_require_user(); rnd integer; p public.fco_ranked_pending; weekly jsonb;
begin
  perform public.fco_ranked_resolve(uid);
  select * into p from public.fco_ranked_pending where user_id = uid;
  rnd := (select r.round from public.fco_rank_round r where r.id = 1);
  if p_board = 'weekly' then
    weekly := jsonb_build_object('week', to_char(public.fco_ranked_week(), 'YYYY-MM-DD'), 'bans', public.fco_ranked_bans_now(),
      'endsAt', (extract(epoch from ((public.fco_ranked_week() + 7)::timestamp at time zone 'Asia/Ho_Chi_Minh')) * 1000)::bigint);
  end if;
  return jsonb_build_object('me', public.fco_ranked_me_for(uid, p_board), 'weekly', weekly, 'activeBoard', p.board,
    'live', case when p.board = p_board then p.match || jsonb_build_object('minSeconds', 140, 'elapsed', extract(epoch from now() - p.started_at)) end,
    'top', coalesce((select jsonb_agg(jsonb_build_object('name', public.fco_public_name(t.user_id), 'points', t.points, 'tier', public.fco_ranked_tier(t.points),
        'wins', t.wins, 'draws', t.draws, 'losses', t.losses, 'mine', t.user_id = uid, 'effect', public.fco_name_effect(t.user_id), 'club', public.fco_club_logo(t.user_id)) order by t.points desc, t.updated_at, t.user_id)
      from (select * from public.fco_ranked where board = p_board and wins + draws + losses > 0 order by points desc, updated_at, user_id limit 30) t), '[]'::jsonb),
    'history', coalesce((select jsonb_agg(jsonb_build_object('time', (extract(epoch from m.at) * 1000)::bigint, 'opponent', m.opponent,
        'for', m.goals_for, 'against', m.goals_against, 'delta', m.delta, 'points', m.points) order by m.at desc, m.id desc)
      from (select * from public.fco_ranked_matches where user_id = uid and board = p_board order by at desc, id desc limit 10) m), '[]'::jsonb),
    'tierRewards', coalesce((select jsonb_agg(jsonb_build_object('tier', z.tier, 'min', z.min_points, 'fc', z.fc, 'done', c.tier is not null) order by z.min_points)
      from public.fco_ranked_tier_prizes z left join public.fco_ranked_tier_claims c on c.round = rnd and c.board = p_board and c.user_id = uid and c.tier = z.tier where z.fc > 0), '[]'::jsonb));
end;
$$;

revoke all on function public.fco_ranked_resolve(uuid), public.fco_ranked_end_for(text,boolean), public.fco_ranked_state_for(text) from public, anon, authenticated;

create or replace function public.fco_ranked_state() returns jsonb
language sql volatile security definer set search_path = '' as $$
  select public.fco_ranked_state_for('ranked')
$$;
create or replace function public.fco_ranked_finish() returns jsonb
language sql volatile security definer set search_path = '' as $$
  select public.fco_ranked_end_for('ranked', false)
$$;
create or replace function public.fco_ranked_abandon() returns jsonb
language sql volatile security definer set search_path = '' as $$
  select public.fco_ranked_end_for('ranked', true)
$$;
create or replace function public.fco_weekly_state() returns jsonb
language sql volatile security definer set search_path = '' as $$
  select public.fco_ranked_state_for('weekly')
$$;
create or replace function public.fco_weekly_finish() returns jsonb
language sql volatile security definer set search_path = '' as $$
  select public.fco_ranked_end_for('weekly', false)
$$;
create or replace function public.fco_weekly_abandon() returns jsonb
language sql volatile security definer set search_path = '' as $$
  select public.fco_ranked_end_for('weekly', true)
$$;
revoke all on function public.fco_weekly_state(), public.fco_weekly_finish(), public.fco_weekly_abandon() from public, anon, authenticated;
grant execute on function public.fco_weekly_state(), public.fco_weekly_finish(), public.fco_weekly_abandon() to authenticated;

-- Dùng đội hình của trận Cấm mùa gần nhất, không lộ uid hay đội hình thường.
create or replace function public.fco_weekly_lineup(p_uid uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('formation', r.formation,
    'custom', jsonb_agg(jsonb_build_object('label', s->>'role', 'x', s->'x', 'y', s->'y') order by i),
    'slots', jsonb_agg(jsonb_build_object('playerId', s->'pid', 'level', s->'lv') order by i))
  from public.fco_ranked r cross join lateral jsonb_array_elements(r.team) with ordinality t(s,i)
  where r.user_id = p_uid and r.board = 'weekly' group by r.formation
$$;
revoke all on function public.fco_weekly_lineup(uuid) from public, anon, authenticated;

do $patch$
declare def text;
begin
  def := pg_get_functiondef('public.fco_view_lineup(text,integer)'::regprocedure);
  if strpos(def, 'fco_weekly_lineup') = 0 then
    def := replace(def, $v$elsif p_board = 'ranked' then$v$, $v$elsif p_board in ('ranked','weekly') then$v$);
    def := replace(def, 'from public.fco_ranked t where t.wins', 'from public.fco_ranked t where t.board = p_board and t.wins');
    def := replace(def, 'order by t.points desc, t.updated_at offset', 'order by t.points desc, t.updated_at, t.user_id offset');
    def := replace(def, 'lineup := public.fco_lineup_public(target);',
      $v$lineup := case when p_board = 'weekly' then public.fco_weekly_lineup(target) else public.fco_lineup_public(target) end;$v$);
    if strpos(def, 'fco_weekly_lineup') = 0 or strpos(def, 't.board = p_board') = 0 or strpos(def, $v$in ('ranked','weekly')$v$) = 0
      then raise exception 'Không thể cập nhật fco_view_lineup'; end if;
    execute def;
  end if;

  def := pg_get_functiondef('public.fco_rank_prize(integer,text,integer,uuid,integer,integer)'::regprocedure);
  if strpos(def, 'GLXH Cấm mùa') = 0 then
    def := replace(def, $v$when 'ranked' then 'GLXH'$v$, $v$when 'ranked' then 'GLXH' when 'weekly' then 'GLXH Cấm mùa'$v$);
    if strpos(def, 'GLXH Cấm mùa') = 0 then raise exception 'Không thể cập nhật fco_rank_prize'; end if;
    execute def;
  end if;

  -- Chốt trận treo trước khi phát quà. Lệnh reset điểm hiện có áp dụng cho cả hai bảng.
  def := pg_get_functiondef('public.fco_rank_round_tick()'::regprocedure);
  if strpos(def, 'x.board = v_board') = 0 then
    def := replace(def, 'declare r public.fco_rank_round;', 'declare v_board text; r public.fco_rank_round;');
    def := replace(def, 'for t in select x.user_id, x.points as score',
      $v$foreach v_board in array array['ranked','weekly'] loop
      i := 0;
      for t in select x.user_id, x.points as score$v$);
    def := replace(def, 'where x.wins + x.draws', 'where x.board = v_board and x.wins + x.draws');
    def := replace(def, 'order by x.points desc, x.updated_at limit', 'order by x.points desc, x.updated_at, x.user_id limit');
    def := replace(def, $v$perform public.fco_rank_prize(r.round, 'ranked', i, t.user_id, t.score, r.prizes[i]);$v$,
      $v$perform public.fco_rank_prize(r.round, v_board, i, t.user_id, t.score, r.prizes[i]);
      end loop;$v$);
    if strpos(def, 'x.board = v_board') = 0 or strpos(def, 'fco_ranked_settle_due') = 0
      or strpos(def, 'foreach v_board') = 0 or strpos(def, 'fco_rank_prize(r.round, v_board') = 0
      then raise exception 'Không thể cập nhật fco_rank_round_tick'; end if;
    execute def;
  end if;
end $patch$;

create or replace function public.fco_live_ranked_top() returns trigger
language plpgsql security definer set search_path = '' as $$
declare others integer;
begin
  if tg_op = 'UPDATE' and new.points <= old.points then return new; end if;
  select max(points) into others from public.fco_ranked where board = new.board and user_id <> new.user_id;
  if new.points > others and (tg_op = 'INSERT' or old.points <= others) then
    perform public.fco_live_post(new.user_id, 'top:' || new.board, '👑 HLV ' || public.fco_public_name(new.user_id) || ' lên Top 1 BXH GLXH'
      || case when new.board = 'weekly' then ' Cấm mùa' else '' end || ' (' || new.points || ' điểm)!', interval '6 hours');
  end if;
  return new;
end;
$$;

commit;
