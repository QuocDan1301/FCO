-- GLXH cân bằng lại (2026-12-20, người dùng). Chạy SAU 202612200002_fco_tcss_draft_uncapped.sql. Chạy lại được.
--   1) Gặp người thật: tỉ lệ theo chênh OVR đội (nội suy tuyến tính giữa các mốc), tính cho đội OVR cao hơn:
--        chênh 1 → thắng 45 / hoà 25 / thua 30 · 3 → 55 / 22 / 23 · 5 → 65 / 18 / 17 · 10 → 80 / 10 / 10 · ≥ 15 → 90 / 5 / 5.
--      Cùng OVR: giữ Poisson tự nhiên. Chỉ số công / thủ / đúng vị trí (edge, ±8) dời chênh hiệu dụng ±2 OVR (edge / 4), chênh hiệu dụng
--      không dưới 1 (đội OVR cao hơn vẫn được lợi). fco_ranked_odds trả tỉ lệ, fco_ranked_score quay tỉ số đúng kết quả.
--   2) Gặp đội máy: theo bậc của mình — Đồng / Bạc / Vàng 60 / 20 / 20 · Bạch kim / Kim cương 55 / 20 / 25 · Tinh anh 50 / 20 / 30 ·
--      Huyền thoại 45 / 20 / 35. OVR đội máy hiển thị theo bậc: kém mình 3–5 · 2–4 · 1–3 · 0–2 OVR.
--   3) Ghép trận: ưu tiên điểm gần + OVR gần (lượt 1: ±150 điểm, chênh OVR ≤ 10; lượt 2: ±400 điểm), không gặp lại đối thủ vừa gặp
--      (fco_ranked.last_opp), đối thủ phải còn đủ 11 thẻ; OVR đối thủ máy chủ TÍNH LẠI từ kho hiện tại (cấp thẻ, vị trí, team color —
--      fco_ranked_final_ovrs) thay cho số lưu lúc họ đá, và đội đối thủ vượt lương 400 thì bỏ qua (fco_ranked_opp_eval).
--   4) Chốt vòng thống nhất: mọi đường tính trận (fco_ranked_play / finish / resolve / abandon, fco_ranked_state) gọi fco_rank_round_tick
--      trước, rồi khoá theo cùng một thứ tự (vòng → fco_ranked → fco_ranked_pending) để không kẹt khoá chéo. Lúc chốt vòng, các trận
--      bắt đầu TRƯỚC giờ chốt được tính điểm ngay vào vòng đó rồi mới trao quà Top (fco_ranked_settle_due, bỏ qua dòng đang bị khoá).
--      Trận đang đá ghi số vòng (fco_ranked_pending.round); trận của vòng đã chốt chỉ ghi lịch sử, không cộng / trừ điểm vòng mới.
--   5) Quà mốc bậc lần đầu mỗi vòng (fco_ranked_tier_prizes, admin sửa bằng SQL): Vàng 30 · Bạch kim 60 · Kim cương 120 · Tinh anh 250 ·
--      Huyền thoại 500 FC (tối đa 960 FC / vòng, dưới giải Top 3 = 3.000 FC). Mỗi bậc nhận 1 lần / vòng (fco_ranked_tier_claims, giữ cả khi
--      reset tài khoản trong vòng); acc phụ không nhận. Sổ FC ghi lý do 'ranked_tier'.
--   Giữ nguyên: giải Top 7.000 / 5.000 / 3.000 FC, 2 vòng / tuần, vòng quay 30 lượt / ngày, IP +8 1 %, Auto, Elo / điểm thua, lương 400.
begin;

alter table public.fco_ranked add column if not exists last_opp uuid;
alter table public.fco_ranked_pending add column if not exists round integer;

create table if not exists public.fco_ranked_tier_prizes (
  tier text primary key,
  min_points integer not null,
  fc integer not null check (fc >= 0)
);
insert into public.fco_ranked_tier_prizes(tier, min_points, fc) values
  ('gold', 1100, 30), ('platinum', 1300, 60), ('diamond', 1500, 120), ('elite', 1700, 250), ('legend', 1900, 500)
on conflict (tier) do nothing;
alter table public.fco_ranked_tier_prizes enable row level security;
revoke all on public.fco_ranked_tier_prizes from public, anon, authenticated;

create table if not exists public.fco_ranked_tier_claims (
  round integer not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  tier text not null,
  fc integer not null,
  at timestamptz not null default now(),
  primary key (round, user_id, tier)
);
alter table public.fco_ranked_tier_claims enable row level security;
revoke all on public.fco_ranked_tier_claims from public, anon, authenticated;

-- Tỉ lệ thắng / hoà / thua tính theo MÌNH (p_d = OVR mình − OVR đối thủ). Người thật cùng OVR: trả null (Poisson tự nhiên).
create or replace function public.fco_ranked_odds(p_d double precision, p_edge double precision, p_bot boolean, p_tier text default 'bronze',
  out win double precision, out draw double precision, out loss double precision)
language plpgsql immutable set search_path = '' as $$
declare
  gx constant double precision[] := array[1, 3, 5, 10, 15];
  hw constant double precision[] := array[.45, .55, .65, .80, .90];
  hd constant double precision[] := array[.25, .22, .18, .10, .05];
  g double precision; t double precision; w double precision; d double precision;
begin
  if coalesce(p_bot, false) then
    case coalesce(p_tier, 'bronze')
      when 'legend' then win := .45;
      when 'elite' then win := .50;
      when 'platinum', 'diamond' then win := .55;
      else win := .60;
    end case;
    draw := .20; loss := 1 - win - draw;
    return;
  end if;
  if coalesce(p_d, 0) = 0 then return; end if;
  g := least(15, greatest(1, abs(p_d) + .25 * least(8, greatest(-8, coalesce(p_edge, 0))) * sign(p_d)));
  w := hw[5]; d := hd[5];
  for i in 1 .. 4 loop
    if g <= gx[i + 1] then
      t := (g - gx[i]) / (gx[i + 1] - gx[i]);
      w := hw[i] + t * (hw[i + 1] - hw[i]); d := hd[i] + t * (hd[i + 1] - hd[i]);
      exit;
    end if;
  end loop;
  draw := d;
  if p_d > 0 then win := w; loss := 1 - w - d; else win := 1 - w - d; loss := w; end if;
end;
$$;
revoke all on function public.fco_ranked_odds(double precision, double precision, boolean, text) from public, anon, authenticated;

-- Tỉ số: số bàn kỳ vọng theo chênh OVR + chỉ số (như cũ), kết quả bốc theo fco_ranked_odds rồi quay lại Poisson tới khi khớp (tối đa 40 lần,
-- không được thì ép tỉ số).
create or replace function public.fco_ranked_score(p_d double precision, p_edge double precision, p_bot boolean, p_tier text, out gm integer, out go integer)
language plpgsql volatile set search_path = '' as $$
declare
  lm constant double precision := least(4.2, greatest(.35, 1.35 * exp(p_d / 25) * exp(.03 * p_edge)));
  lo constant double precision := least(4.2, greatest(.35, 1.35 * exp(-p_d / 25) * exp(-.03 * p_edge)));
  o record; r double precision; want integer; hi integer; low integer;
begin
  gm := public.fco_ranked_poisson(lm); go := public.fco_ranked_poisson(lo);
  select * into o from public.fco_ranked_odds(p_d, p_edge, p_bot, p_tier);
  if o.win is null then return; end if;
  r := random();
  want := case when r < o.win then 1 when r < o.win + o.draw then 0 else -1 end;
  for i in 1 .. 40 loop
    exit when sign(gm - go)::integer = want;
    gm := public.fco_ranked_poisson(lm); go := public.fco_ranked_poisson(lo);
  end loop;
  if sign(gm - go)::integer <> want then
    hi := greatest(gm, go); low := least(gm, go);
    if want = 0 then gm := low; go := low;
    else
      if hi = low then hi := hi + 1; end if;
      if want = 1 then gm := hi; go := low; else gm := low; go := hi; end if;
    end if;
  end if;
end;
$$;
revoke all on function public.fco_ranked_score(double precision, double precision, boolean, text) from public, anon, authenticated;
-- Bản 3 tham số cũ: chuyển sang bản mới (bậc Đồng).
create or replace function public.fco_ranked_score(p_d double precision, p_edge double precision, p_bot boolean, out gm integer, out go integer)
language sql volatile set search_path = '' as $$
  select s.gm, s.go from public.fco_ranked_score(p_d, p_edge, p_bot, 'bronze') s
$$;
revoke all on function public.fco_ranked_score(double precision, double precision, boolean) from public, anon, authenticated;

-- Đội đối thủ người thật: còn đủ 11 thẻ thì tính lại OVR từng ô từ kho hiện tại (cấp thẻ + vị trí + team color), lương, thông tin hiển thị.
-- Thiếu thẻ thì null. Chưa đồng bộ luật OVR (fco_ranked_final_ovrs = null) thì dùng số OVR đã lưu.
create or replace function public.fco_ranked_opp_eval(p_uid uuid, p_team jsonb) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare od jsonb; items jsonb; finals integer[]; total integer := 0; v_wage integer := 0; out_slots jsonb := '[]'; s jsonb; c jsonb; i integer := 0; v integer;
begin
  if not coalesce(public.fco_ranked_team_ok(p_uid, p_team), false) then return null; end if;
  select data into od from public.fco_game_saves where user_id = p_uid;
  select jsonb_agg(jsonb_build_object('pid', (k.c->>'playerId')::integer, 'lv', (k.c->>'level')::integer, 'label', t.x->>'role') order by t.o) into items
    from jsonb_array_elements(p_team) with ordinality t(x, o) cross join lateral (select public.fco_inv_card(od, t.x->>'uid') as c) k;
  finals := public.fco_ranked_final_ovrs(items);
  for s in select t.x from jsonb_array_elements(p_team) with ordinality t(x, o) order by t.o loop
    i := i + 1;
    c := public.fco_inv_card(od, s->>'uid');
    v := coalesce(finals[i], case when jsonb_typeof(s->'ovr') = 'number' then round((s->>'ovr')::numeric)::integer end, 0);
    total := total + v;
    v_wage := v_wage + coalesce((select cp.wage from public.fco_cat_players cp where cp.id = (c->>'playerId')::integer), 0);
    out_slots := out_slots || jsonb_build_array(jsonb_build_object('role', s->>'role', 'ovr', v, 'x', s->'x', 'y', s->'y',
      'pid', (c->>'playerId')::integer, 'lv', (c->>'level')::integer, 'pos', (select cp.pos from public.fco_cat_players cp where cp.id = (c->>'playerId')::integer),
      'gx', coalesce((select jsonb_agg(e.value order by e.key) from jsonb_each_text(case when jsonb_typeof(c->'gold') = 'object' then c->'gold' else '{}'::jsonb end) e), '[]'::jsonb)));
  end loop;
  return jsonb_build_object('ovr', round(total / 11.0)::integer, 'wage', v_wage, 'slots', out_slots);
end;
$$;
revoke all on function public.fco_ranked_opp_eval(uuid, jsonb) from public, anon, authenticated;

-- Quà mốc bậc lần đầu trong vòng hiện tại. Trả danh sách bậc vừa nhận [{tier, fc}].
create or replace function public.fco_ranked_tier_award(p_uid uuid, p_points integer) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare rnd integer := (select r.round from public.fco_rank_round r where r.id = 1); t record; res jsonb := '[]';
begin
  if rnd is null or p_uid is null or public.fco_is_sub(p_uid) then return res; end if;
  for t in select z.tier, z.fc from public.fco_ranked_tier_prizes z where z.min_points <= p_points and z.fc > 0 order by z.min_points loop
    insert into public.fco_ranked_tier_claims(round, user_id, tier, fc) values (rnd, p_uid, t.tier, t.fc) on conflict do nothing;
    if found then
      perform public.fco_wallet_lock(p_uid);
      perform public.fco_apply_fc(p_uid, t.fc, 'ranked_tier', jsonb_build_object('round', rnd, 'tier', t.tier));
      res := res || jsonb_build_array(jsonb_build_object('tier', t.tier, 'fc', t.fc));
    end if;
  end loop;
  return res;
end;
$$;
revoke all on function public.fco_ranked_tier_award(uuid, integer) from public, anon, authenticated;

-- Tính điểm Elo một trận (giữ luật cũ: K 32, thắng ≥ +5, thua = nửa Elo ≤ −3 rồi −5, hoà ±5) + quà mốc bậc.
create or replace function public.fco_ranked_settle(p_uid uuid, p_for integer, p_against integer, p_opponent text, p_opp_points integer,
  p_team jsonb, p_team_ovr integer, p_formation text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare me public.fco_ranked; expected double precision; result double precision; delta integer; pts integer; rew jsonb;
begin
  select * into me from public.fco_ranked where user_id = p_uid for update;
  expected := 1 / (1 + power(10, (p_opp_points - me.points) / 400.0));
  result := case when p_for > p_against then 1 when p_for = p_against then .5 else 0 end;
  delta := round(32 * (result - expected));
  if result = 1 then delta := greatest(delta, 5);
  elsif result = 0 then delta := least(round(16 * (result - expected))::integer, -3) - 5;
  else delta := greatest(-5, least(5, round(16 * (result - expected))::integer)); end if;
  pts := greatest(0, me.points + delta); delta := pts - me.points;
  update public.fco_ranked set points = pts, wins = wins + (result = 1)::integer, draws = draws + (result = .5)::integer, losses = losses + (result = 0)::integer,
    team = coalesce(p_team, team), team_ovr = coalesce(p_team_ovr, team_ovr), formation = coalesce(p_formation, formation), updated_at = now() where user_id = p_uid;
  insert into public.fco_ranked_matches(user_id, opponent, goals_for, goals_against, delta, points) values (p_uid, p_opponent, p_for, p_against, delta, pts);
  delete from public.fco_ranked_matches where user_id = p_uid and id not in (select id from public.fco_ranked_matches where user_id = p_uid order by at desc, id desc limit 30);
  rew := public.fco_ranked_tier_award(p_uid, pts);
  return jsonb_build_object('delta', delta, 'points', pts, 'tier', public.fco_ranked_tier(pts), 'score', jsonb_build_array(p_for, p_against), 'tierReward', rew);
end;
$$;
revoke all on function public.fco_ranked_settle(uuid, integer, integer, text, integer, jsonb, integer, text) from public, anon, authenticated;

-- Tính một trận đang đá (đã xoá khỏi fco_ranked_pending). Trận của vòng đã chốt: chỉ ghi lịch sử, không đổi điểm vòng mới.
create or replace function public.fco_ranked_settle_pending(p public.fco_ranked_pending, p_abandon boolean default false) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare cur integer := (select r.round from public.fco_rank_round r where r.id = 1); pts integer;
  gf integer := case when p_abandon then 0 else p.goals_for end; ga integer := case when p_abandon then 3 else p.goals_against end;
  opp text := p.opponent || case when p_abandon then ' (bỏ trận)' else '' end;
begin
  if p.round is not null and cur is not null and p.round <> cur then
    select coalesce(max(x.points), 1000) into pts from public.fco_ranked x where x.user_id = p.user_id;
    insert into public.fco_ranked_matches(user_id, opponent, goals_for, goals_against, delta, points)
      values (p.user_id, opp || ' · vòng ' || p.round || ' đã chốt', gf, ga, 0, pts);
    return jsonb_build_object('delta', 0, 'points', pts, 'tier', public.fco_ranked_tier(pts), 'score', jsonb_build_array(gf, ga), 'tierReward', '[]'::jsonb, 'stale', true);
  end if;
  if p_abandon then return public.fco_ranked_settle(p.user_id, gf, ga, opp, p.opp_points, null, null, null); end if;
  return public.fco_ranked_settle(p.user_id, gf, ga, opp, p.opp_points, p.team, p.team_ovr, p.formation);
end;
$$;
revoke all on function public.fco_ranked_settle_pending(public.fco_ranked_pending, boolean) from public, anon, authenticated;

-- Lúc chốt vòng (gọi trong fco_rank_round_tick khi đang giữ khoá vòng): tính ngay mọi trận bắt đầu trước giờ chốt để điểm vào đúng vòng.
-- Dòng đang bị giao dịch khác khoá thì bỏ qua (không chờ → không kẹt khoá); trận đó tự tính sau, rơi vào nhánh "vòng đã chốt".
create or replace function public.fco_ranked_settle_due(p_round integer, p_ends timestamptz) returns integer
language plpgsql volatile security definer set search_path = '' as $$
declare p public.fco_ranked_pending; n integer := 0;
begin
  for p in select pp.* from public.fco_ranked_pending pp join public.fco_ranked x on x.user_id = pp.user_id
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

-- Vá thân fco_rank_round_tick ĐANG CHẠY: đầu mỗi lượt chốt vòng, tính các trận còn treo của vòng đó trước khi trao quà Top.
do $patch$
declare def text; fixed text;
begin
  def := pg_get_functiondef('public.fco_rank_round_tick()'::regprocedure);
  if position('fco_ranked_settle_due' in def) > 0 then return; end if;
  fixed := regexp_replace(def, '(while\s+now\(\)\s*>=\s*r\.ends_at\s+loop)',
    E'\\1\n    perform public.fco_ranked_settle_due(r.round, r.ends_at);  -- 202612200003: trận bắt đầu trước giờ chốt tính vào vòng này');
  if fixed = def then raise exception 'fco_rank_round_tick đang chạy khác bản mong đợi (không thấy vòng lặp while), không vá được'; end if;
  execute fixed;
end $patch$;

-- Tìm trận.
create or replace function public.fco_ranked_play(p_team jsonb) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  uid uuid := public.fco_require_user(); d jsonb; me public.fco_ranked; s jsonb; card jsonb; base integer; claimed integer;
  slots jsonb := '[]'; uids text[] := '{}'; total integer := 0; wage_total integer := 0; my_ovr integer; v_formation text := left(coalesce(p_team->>'formation', ''), 12);
  opp_uid uuid; opp_formation text; opp_name text; me_r jsonb; opp_r jsonb; edge double precision; opp_ovr integer; opp_slots jsonb; opp_points integer; bot boolean := false;
  bot_roles constant text[] := array['LW', 'ST', 'RW', 'LCM', 'CM', 'RCM', 'LB', 'LCB', 'RCB', 'RB', 'GK'];
  bot_names constant text[] := array['FC Sấm Sét', 'Hoàng Kim United', 'Rồng Xanh FC', 'Thép Đỏ', 'Bão Tố Athletic', 'Sao Bắc Đẩu', 'Lốc Xoáy FC', 'Đại Bàng Vàng',
    'Mũi Tên Bạc', 'Hổ Mang City', 'Ngựa Ô FC', 'Phượng Lửa'];
  d_ovr double precision; gm integer; go integer; goals jsonb := '[]'; scorer integer; assist integer; seed integer := floor(random() * 2147483647)::integer;
  finals integer[]; idx integer := 0; items jsonb; my_tier text; bot_gap integer; cand record; ev jsonb; rnd integer;
begin
  if jsonb_typeof(p_team->'slots') <> 'array' or jsonb_array_length(p_team->'slots') <> 11 then raise exception 'FCO_RANKED_TEAM' using errcode = '22023'; end if;
  perform public.fco_rank_round_tick();  -- 202612200003: chốt vòng trước khi khoá dòng của mình (thứ tự khoá: vòng → fco_ranked → pending)
  insert into public.fco_ranked(user_id) values (uid) on conflict (user_id) do nothing;
  select * into me from public.fco_ranked where user_id = uid for update;
  -- Trận trước: đang diễn thì không cho đá trận mới (game mở lại xem tiếp); đã hết giờ thì tính kết quả thật trước.
  if public.fco_ranked_resolve(uid) then raise exception 'FCO_RANKED_IN_PROGRESS' using errcode = 'P0001'; end if;
  select * into me from public.fco_ranked where user_id = uid;
  if me.last_match_at is not null and now() - me.last_match_at < interval '3 seconds' then raise exception 'FCO_RANKED_TOO_FAST' using errcode = 'P0001'; end if;
  select data into d from public.fco_game_saves where user_id = uid;
  if d is null then raise exception 'FCO_NO_SAVE' using errcode = 'P0001'; end if;
  -- OVR từng ô do máy chủ tự tính (vị trí + team color CLB / quốc gia / mùa + màu cấp thẻ + 5 đội hình), đúng như game.
  select jsonb_agg(jsonb_build_object('pid', (k.c->>'playerId')::integer, 'lv', (k.c->>'level')::integer, 'label', t.s->>'role') order by t.o) into items
    from jsonb_array_elements(p_team->'slots') with ordinality t(s, o) cross join lateral (select public.fco_inv_card(d, t.s->>'uid') as c) k;
  finals := public.fco_ranked_final_ovrs(items);
  for s in select value from jsonb_array_elements(p_team->'slots') loop
    idx := idx + 1;
    if s->>'uid' is null or s->>'uid' = any(uids) then raise exception 'FCO_RANKED_TEAM' using errcode = '22023'; end if;
    uids := uids || (s->>'uid');
    card := public.fco_inv_card(d, s->>'uid');
    if card is null then raise exception 'FCO_RANKED_CARD' using errcode = 'P0001'; end if;
    base := public.fco_inv_ovr((card->>'playerId')::integer, (card->>'level')::integer);
    if base is null then raise exception 'FCO_CATALOG_MISSING' using errcode = 'P0001'; end if;
    wage_total := wage_total + coalesce((select c.wage from public.fco_cat_players c where c.id = (card->>'playerId')::integer), 0);
    if jsonb_typeof(s->'ovr') <> 'number' or jsonb_typeof(s->'x') <> 'number' or jsonb_typeof(s->'y') <> 'number' then raise exception 'FCO_RANKED_TEAM' using errcode = '22023'; end if;
    claimed := coalesce(finals[idx], least(greatest(round((s->>'ovr')::numeric)::integer, 1), base + 17));
    if finals is not null and round((s->>'ovr')::numeric) > claimed + 2 then
      perform public.fco_flag(uid, 'ranked_ovr', jsonb_build_object('player', (card->>'playerId')::integer, 'claimed', round((s->>'ovr')::numeric), 'max', claimed));
    end if;
    slots := slots || jsonb_build_array(jsonb_build_object('uid', s->>'uid', 'role', left(coalesce(s->>'role', 'CM'), 4), 'ovr', claimed,
      'x', least(greatest((s->>'x')::numeric, 0), 100), 'y', least(greatest((s->>'y')::numeric, 0), 100),
      'pid', (card->>'playerId')::integer, 'pos', (select c.pos from public.fco_cat_players c where c.id = (card->>'playerId')::integer)));
    total := total + claimed;
  end loop;
  if wage_total > 400 then raise exception 'FCO_RANKED_WAGE' using errcode = 'P0001'; end if;
  my_ovr := round(total / 11.0);
  my_tier := public.fco_ranked_tier(me.points);
  me_r := public.fco_team_rating(slots);
  slots := public.fco_rate_slots(slots);

  -- Đối thủ người thật (202612200003): điểm gần + OVR gần (có chút ngẫu nhiên), hoạt động 30 ngày, không bị khoá, không phải người vừa gặp.
  -- Lượt 1: ±150 điểm và OVR (tính lại) chênh ≤ 10; lượt 2: ±400 điểm. Đội phải đủ 11 thẻ, lương ≤ 400. Không ai hợp thì gặp đội máy.
  <<pick>>
  for pass in 1 .. 2 loop
    for cand in select r.user_id, r.team, r.formation, r.points from public.fco_ranked r join auth.users u on u.id = r.user_id
        where r.user_id <> uid and r.user_id is distinct from me.last_opp and jsonb_typeof(r.team) = 'array' and jsonb_array_length(r.team) = 11
          and r.updated_at > now() - interval '30 days' and coalesce(u.banned_until, '-infinity') < now()
          and abs(r.points - me.points) <= case when pass = 1 then 150 else 400 end
        order by abs(r.points - me.points) + 10 * abs(coalesce(r.team_ovr, my_ovr) - my_ovr) + 60 * random() limit 8 loop
      ev := public.fco_ranked_opp_eval(cand.user_id, cand.team);
      continue when ev is null or (ev->>'wage')::integer > 400;
      continue when pass = 1 and abs((ev->>'ovr')::integer - my_ovr) > 10;
      opp_uid := cand.user_id; opp_formation := cand.formation; opp_points := cand.points;
      opp_ovr := (ev->>'ovr')::integer; opp_slots := ev->'slots';
      exit pick;
    end loop;
  end loop;

  if opp_uid is not null then
    opp_name := public.fco_public_name(opp_uid);
  else
    bot := true;
    opp_name := bot_names[1 + floor(random() * array_length(bot_names, 1))::integer];
    -- OVR đội máy theo bậc (khớp độ khó): Đồng–Vàng kém 3–5, Bạch kim–Kim cương 2–4, Tinh anh 1–3, Huyền thoại 0–2.
    bot_gap := case my_tier when 'legend' then 0 when 'elite' then 1 when 'diamond' then 2 when 'platinum' then 2 else 3 end;
    opp_ovr := least(180, greatest(60, my_ovr - bot_gap - floor(random() * 3)::integer));
    opp_points := greatest(0, me.points + floor(random() * 101)::integer - 50);
    select jsonb_agg(jsonb_build_object('role', r, 'ovr', opp_ovr) order by o) into opp_slots from unnest(bot_roles) with ordinality t(r, o);
  end if;

  opp_r := public.fco_team_rating(opp_slots);
  opp_slots := public.fco_rate_slots(opp_slots);
  -- Chênh chỉ số (dư công + dư thủ so với OVR đội của hai bên), chặn ±8.
  edge := least(8, greatest(-8, ((me_r->>'attack')::double precision - my_ovr + (me_r->>'defense')::double precision - my_ovr)
    - ((opp_r->>'attack')::double precision - opp_ovr + (opp_r->>'defense')::double precision - opp_ovr)));
  d_ovr := my_ovr - opp_ovr;
  select sc.gm, sc.go into gm, go from public.fco_ranked_score(d_ovr, edge, bot, my_tier) sc;

  for i in 1 .. gm loop
    scorer := public.fco_ranked_pick(slots, false);
    assist := case when random() < .2 then null else public.fco_ranked_pick(slots, true, scorer) end;
    goals := goals || jsonb_build_array(jsonb_build_object('minute', 1 + floor(random() * 90)::integer, 'side', 'me', 'scorer', scorer, 'assist', assist));
  end loop;
  for i in 1 .. go loop
    scorer := public.fco_ranked_pick(opp_slots, false);
    assist := case when random() < .2 then null else public.fco_ranked_pick(opp_slots, true, scorer) end;
    goals := goals || jsonb_build_array(jsonb_build_object('minute', 1 + floor(random() * 90)::integer, 'side', 'opp', 'scorer', scorer, 'assist', assist));
  end loop;
  select coalesce(jsonb_agg(g order by (g->>'minute')::integer, o), '[]') into goals from jsonb_array_elements(goals) with ordinality t(g, o);

  rnd := (select r.round from public.fco_rank_round r where r.id = 1);
  insert into public.fco_ranked_pending(user_id, goals_for, goals_against, opponent, opp_points, team, team_ovr, formation, round, match)
  values (uid, gm, go, opp_name, opp_points, slots, my_ovr, v_formation, rnd, jsonb_build_object('seed', seed, 'score', jsonb_build_array(gm, go), 'goals', goals,
    'me', jsonb_build_object('ovr', my_ovr, 'formation', v_formation, 'slots', slots, 'attack', round((me_r->>'attack')::numeric, 1), 'defense', round((me_r->>'defense')::numeric, 1), 'club', public.fco_club_logo(uid), 'effect', public.fco_name_effect(uid)),
    'opp', jsonb_build_object('name', opp_name, 'ovr', opp_ovr, 'bot', bot, 'attack', round((opp_r->>'attack')::numeric, 1), 'defense', round((opp_r->>'defense')::numeric, 1), 'club', case when bot then null else public.fco_club_logo(opp_uid) end, 'effect', case when bot then null else public.fco_name_effect(opp_uid) end,
      'formation', case when bot then '4-3-3' else opp_formation end, 'slots', opp_slots,
      'faces', case when bot then null else public.fco_public_faces(opp_uid, (select array_agg((x->>'pid')::integer) from jsonb_array_elements(opp_slots) x where x ? 'pid')) end)));
  update public.fco_ranked set last_match_at = now(), updated_at = now(), last_opp = case when bot then last_opp else opp_uid end where user_id = uid;

  return (select match from public.fco_ranked_pending where user_id = uid) || jsonb_build_object('minSeconds', 140, 'elapsed', 0);
end;
$$;

-- Trận đã hết giờ thì tính (gọi từ fco_ranked_play / fco_ranked_state). Trả true nếu trận còn đang diễn.
create or replace function public.fco_ranked_resolve(p_uid uuid) returns boolean
language plpgsql volatile security definer set search_path = '' as $$
declare p public.fco_ranked_pending;
begin
  perform public.fco_rank_round_tick();
  perform 1 from public.fco_ranked where user_id = p_uid for update;
  select * into p from public.fco_ranked_pending where user_id = p_uid for update;
  if not found then return false; end if;
  if now() - p.started_at < interval '200 seconds' then return true; end if;
  delete from public.fco_ranked_pending where user_id = p_uid;
  perform public.fco_ranked_settle_pending(p);
  return false;
end;
$$;
revoke all on function public.fco_ranked_resolve(uuid) from public, anon, authenticated;

-- Hết trận: game gọi sau đủ thời gian thật. Trận đã được tính (chốt vòng / tải lại) thì trả kết quả trận gần nhất.
create or replace function public.fco_ranked_finish() returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare uid uuid := public.fco_require_user(); p public.fco_ranked_pending; m public.fco_ranked_matches; result jsonb;
begin
  perform public.fco_rank_round_tick();
  perform 1 from public.fco_ranked where user_id = uid for update;
  select * into p from public.fco_ranked_pending where user_id = uid for update;
  if found then
    if now() - p.started_at < interval '200 seconds' then raise exception 'FCO_RANKED_EARLY' using errcode = 'P0001'; end if;
    delete from public.fco_ranked_pending where user_id = uid;
    result := public.fco_ranked_settle_pending(p);
  else
    select * into m from public.fco_ranked_matches where user_id = uid order by at desc, id desc limit 1;
    if not found then raise exception 'FCO_RANKED_NO_MATCH' using errcode = 'P0001'; end if;
    result := jsonb_build_object('delta', m.delta, 'points', m.points, 'tier', public.fco_ranked_tier(m.points), 'score', jsonb_build_array(m.goals_for, m.goals_against), 'tierReward', '[]'::jsonb);
  end if;
  return result || jsonb_build_object('state', public.fco_ranked_me(uid));
end;
$$;

-- Bỏ trận: xử thua 0 – 3.
create or replace function public.fco_ranked_abandon() returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare uid uuid := public.fco_require_user(); p public.fco_ranked_pending; result jsonb;
begin
  perform public.fco_rank_round_tick();
  perform 1 from public.fco_ranked where user_id = uid for update;
  delete from public.fco_ranked_pending where user_id = uid returning * into p;
  if p.user_id is null then raise exception 'FCO_RANKED_NO_MATCH' using errcode = 'P0001'; end if;
  result := public.fco_ranked_settle_pending(p, true);
  return result || jsonb_build_object('state', public.fco_ranked_me(uid));
end;
$$;

-- Trạng thái GLXH: thêm quà mốc bậc của vòng hiện tại (tierRewards: tier, min, fc, done).
create or replace function public.fco_ranked_state() returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare uid uuid := public.fco_require_user(); rnd integer;
begin
  perform public.fco_ranked_resolve(uid);
  rnd := (select r.round from public.fco_rank_round r where r.id = 1);
  return jsonb_build_object('me', public.fco_ranked_me(uid), 'live', (select p.match || jsonb_build_object('minSeconds', 140,
      'elapsed', extract(epoch from now() - p.started_at)) from public.fco_ranked_pending p where p.user_id = uid),
    'top', coalesce((select jsonb_agg(jsonb_build_object('name', public.fco_public_name(t.user_id), 'points', t.points, 'tier', public.fco_ranked_tier(t.points),
        'wins', t.wins, 'draws', t.draws, 'losses', t.losses, 'mine', t.user_id = uid, 'effect', public.fco_name_effect(t.user_id), 'club', public.fco_club_logo(t.user_id)) order by t.points desc, t.updated_at)
      from (select * from public.fco_ranked where wins + draws + losses > 0 order by points desc, updated_at limit 30) t), '[]'::jsonb),
    'history', coalesce((select jsonb_agg(jsonb_build_object('time', (extract(epoch from m.at) * 1000)::bigint, 'opponent', m.opponent,
        'for', m.goals_for, 'against', m.goals_against, 'delta', m.delta, 'points', m.points) order by m.at desc)
      from (select * from public.fco_ranked_matches where user_id = uid order by at desc limit 10) m), '[]'::jsonb),
    'tierRewards', coalesce((select jsonb_agg(jsonb_build_object('tier', z.tier, 'min', z.min_points, 'fc', z.fc, 'done', c.tier is not null) order by z.min_points)
      from public.fco_ranked_tier_prizes z left join public.fco_ranked_tier_claims c on c.round = rnd and c.user_id = uid and c.tier = z.tier where z.fc > 0), '[]'::jsonb));
end;
$$;

commit;
