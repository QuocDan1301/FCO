-- BXH Đấu trí chỉ số (người dùng 2027-01-02: "Thêm bxh mỗi tuần 2 lần, phần thưởng như bxh glxh").
--   · Đợt đua chung lịch với GLXH: chốt 23:59 Thứ 4 và 23:59 Chủ nhật (giờ VN), Top 1–5 nhận FC theo fco_rank_round.prizes
--     (7.000 / 6.000 / 5.000 / 4.000 / 3.000), tự vào ví, có tin LIVE, rồi bảng về 0.
--   · Máy chủ ra đề và chấm, trình duyệt không gửi điểm lên được:
--       fco_duel_start()  tạo ván 10 lượt, chỉ trả hai thẻ của lượt đầu;
--       fco_duel_ask()    trả chỉ số được hỏi và bắt đầu tính 10 giây (game gọi khi ảnh thẻ đã tải xong; gọi lại không được thêm giờ);
--       fco_duel_answer() chấm, cộng điểm, trả hai chỉ số và hai thẻ lượt kế (gọi lại cùng lượt thì trả kết quả cũ);
--       fco_duel_board()  Top 30, hạng của mình, đợt đua, người thắng đợt trước.
--   · Điểm như trong game (src/stat-duel.ts): đúng 100, mỗi lượt đúng liền trước +20 (tối đa 200), nhân đôi một lần mỗi ván.
--     Bằng điểm thì ai tổng giờ trả lời ít hơn xếp trên. Mỗi đợt lấy ván cao nhất của từng HLV, chơi bao nhiêu ván cũng được.
--   · Acc phụ chơi được nhưng không vào BXH; tài khoản đang khoá không nhận quà (hạng dưới lên thay); admin reset tài khoản thì xoá điểm.
-- Chạy SAU 202612240008_fco_rank_top5_prizes.sql và 202612180003_fco_account_reset_boards.sql. Chạy lại được.
-- Sau khi chạy + đưa bản web mới lên: admin bấm Đồng bộ dữ liệu một lần (gửi bảng chỉ số chi tiết). Chưa đồng bộ thì chưa vào ván tính BXH được.
-- Test: supabase/tests/fco-stat-duel.pglite.mjs, tests/stat-duel.test.ts.
begin;

-- ---------- 1) Bảng ----------
-- Độ lệch chỉ số chi tiết so với OVR của từng thẻ, theo thứ tự fco_duel_names(). Tên, OVR từng cấp lấy từ fco_cat_players.
create table if not exists public.fco_duel_cards (
  player_id integer primary key,
  tier text not null,
  gk boolean not null,
  deltas integer[] not null,
  check (cardinality(deltas) = case when gk then 5 else 22 end)
);
-- Ván đang chơi (hoặc ván vừa xong) của mỗi HLV.
create table if not exists public.fco_duel_runs (
  user_id uuid primary key references auth.users(id) on delete cascade,
  run uuid not null,
  rounds jsonb not null,
  n integer not null default 0,
  asked_at timestamptz,
  score integer not null default 0,
  streak integer not null default 0,
  ms integer not null default 0,
  boosted boolean not null default false,
  record boolean not null default false,
  started_at timestamptz not null default now()
);
-- score / ms: ván cao nhất của đợt đang chạy. best: kỷ lục từ trước tới nay.
create table if not exists public.fco_duel_scores (
  user_id uuid primary key references auth.users(id) on delete cascade,
  score integer not null default 0,
  ms integer not null default 0,
  best integer not null default 0,
  at timestamptz not null default now()
);
create index if not exists fco_duel_scores_top on public.fco_duel_scores(score desc, ms, at) where score > 0;
alter table public.fco_duel_cards enable row level security;
alter table public.fco_duel_runs enable row level security;
alter table public.fco_duel_scores enable row level security;
revoke all on public.fco_duel_cards, public.fco_duel_runs, public.fco_duel_scores from public, anon, authenticated;
drop trigger if exists a_fco_sub_skip on public.fco_duel_scores;
create trigger a_fco_sub_skip before insert or update on public.fco_duel_scores for each row execute function public.fco_sub_skip();

-- ---------- 2) Dữ liệu chỉ số (admin bấm Đồng bộ dữ liệu) ----------
create or replace function public.fco_duel_names(p_gk boolean) returns text[] language sql immutable set search_path = '' as $$
  select case when p_gk then array['Đổ người','Bắt bóng','Phát bóng','Phản xạ','Chọn vị trí TM']
    else array['Tốc độ','Tăng tốc','Dứt điểm','Sút xa','Lực sút','Chọn vị trí','Đánh đầu','Rê bóng','Giữ bóng','Đá phạt','Chuyền dài','Tầm nhìn',
      'Chuyền ngắn','Tạt bóng','Thể lực','Sức mạnh','Nhảy','Phản ứng','Thăng bằng','Khéo léo','Bình tĩnh','Sút xoáy'] end
$$;
revoke all on function public.fco_duel_names(boolean) from public, anon, authenticated;

-- p_rows: [[mã thẻ, mùa, [độ lệch…]], …]; 5 số = thủ môn, 22 số = cầu thủ sân.
create or replace function public.fco_admin_duel_cards(p_rows jsonb) returns integer
language plpgsql security definer set search_path = '' as $$
declare n integer;
begin
  perform public.fco_require_catalog_writer();
  insert into public.fco_duel_cards(player_id, tier, gk, deltas)
  select distinct on ((r->>0)::integer) (r->>0)::integer, r->>1, jsonb_array_length(r->2) = 5,
    array(select v::integer from jsonb_array_elements_text(r->2) with ordinality x(v, o) order by o)
  from jsonb_array_elements(p_rows) r
  on conflict (player_id) do update set tier = excluded.tier, gk = excluded.gk, deltas = excluded.deltas
    where (fco_duel_cards.tier, fco_duel_cards.gk, fco_duel_cards.deltas) is distinct from (excluded.tier, excluded.gk, excluded.deltas);
  get diagnostics n = row_count;
  return n;
end;
$$;
revoke all on function public.fco_admin_duel_cards(jsonb) from public, anon;
grant execute on function public.fco_admin_duel_cards(jsonb) to authenticated, service_role;

-- ---------- 3) Ra đề ----------
-- 10 lượt, 20 cầu thủ / 20 mùa khác nhau, mỗi lượt một chỉ số khác, hai cấp khác nhau, một lượt thủ môn ở lượt 5–7.
-- Chênh chỉ số: lượt 1–3: 6–17, lượt 4–7: 3–8, lượt 8–10: 1–3, lượt thủ môn: 1–12 (như src/stat-duel.ts).
create or replace function public.fco_duel_rounds() returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  sample jsonb; res jsonb; deck integer[]; gk_at integer; keeper boolean; lo integer; hi integer; la integer; lb integer; top integer;
  names text[]; tiers text[]; used integer[]; q record;
begin
  for attempt in 1 .. 6 loop
    -- Mỗi mùa một cầu thủ sân và một thủ môn bất kỳ.
    select jsonb_agg(jsonb_build_object('id', t.player_id, 'n', t.name, 't', t.tier, 'g', t.gk, 'o', t.ovrs, 'd', t.deltas)), min(cardinality(t.ovrs))
      into sample, top
      from (select distinct on (d.tier, d.gk) d.player_id, p.name, d.tier, d.gk, p.ovrs, d.deltas
              from public.fco_duel_cards d join public.fco_cat_players p on p.id = d.player_id order by d.tier, d.gk, random()) t;
    if sample is null or top < 2 then raise exception 'FCO_DUEL_NO_CARDS' using errcode = 'P0001'; end if;
    res := '[]'; deck := '{}'; names := '{}'; tiers := '{}'; used := '{}'; gk_at := 4 + floor(random() * 3)::integer;
    for i in 0 .. 9 loop
      keeper := i = gk_at;
      if keeper then lo := 1; hi := 12; elsif i < 3 then lo := 6; hi := 17; elsif i < 7 then lo := 3; hi := 8; else lo := 1; hi := 3; end if;
      if cardinality(deck) < 2 then deck := deck || array(select l from generate_series(1, top) l order by random()); end if;
      la := deck[1]; lb := deck[2]; deck := deck[3:];
      if la = lb then la := 1 + la % top; end if;
      q := null;
      for pass in 1 .. 2 loop   -- lần 1: OVR lệch tối đa 8 để OVR không lộ đáp án; lần 2: bỏ điều kiện đó
        with c as materialized (
          select x.id, x.n, x.t, x.o, x.d, row_number() over (order by random()) as k
            from jsonb_to_recordset(sample) x(id integer, n text, t text, g boolean, o integer[], d integer[])
           where x.g = keeper and x.n <> all(names) and x.t <> all(tiers))
        select a.id as ida, b.id as idb, a.n as na, b.n as nb, a.t as ta, b.t as tb, s.i as stat, v.va, v.vb into q
          from c a join c b on b.t <> a.t and b.n <> a.n cross join generate_subscripts(a.d, 1) s(i)
          cross join lateral (select greatest(1, a.o[la] + a.d[s.i]) as va, greatest(1, b.o[lb] + b.d[s.i]) as vb) v
         where (pass = 2 or (a.k <= 12 and abs(a.o[la] - b.o[lb]) <= 8)) and (keeper or s.i <> all(used)) and abs(v.va - v.vb) between lo and hi
         order by random() limit 1;
        exit when q.ida is not null;
      end loop;
      exit when q.ida is null;
      names := names || q.na || q.nb; tiers := tiers || q.ta || q.tb;
      if not keeper then used := used || q.stat; end if;
      res := res || jsonb_build_object('a', q.ida, 'la', la, 'b', q.idb, 'lb', lb, 's', (public.fco_duel_names(keeper))[q.stat], 'va', q.va, 'vb', q.vb);
    end loop;
    if jsonb_array_length(res) = 10 then return res; end if;
  end loop;
  raise exception 'FCO_DUEL_NO_CARDS' using errcode = 'P0001';
end;
$$;
revoke all on function public.fco_duel_rounds() from public, anon, authenticated;

-- Hai thẻ của lượt k (0–9): [[mã, cấp], [mã, cấp]]; hết lượt → null.
create or replace function public.fco_duel_pair(p_rounds jsonb, k integer) returns jsonb language sql immutable set search_path = '' as $$
  select case when p_rounds->k is null then null else jsonb_build_array(jsonb_build_array(p_rounds->k->'a', p_rounds->k->'la'), jsonb_build_array(p_rounds->k->'b', p_rounds->k->'lb')) end
$$;
revoke all on function public.fco_duel_pair(jsonb, integer) from public, anon, authenticated;

-- ---------- 4) Chơi ----------
create or replace function public.fco_duel_start() returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare uid uuid := public.fco_require_user(); r public.fco_duel_runs;
begin
  if exists (select 1 from public.fco_duel_runs x where x.user_id = uid and x.started_at > now() - interval '2 seconds') then
    raise exception 'FCO_DUEL_TOO_FAST' using errcode = 'P0001';
  end if;
  insert into public.fco_duel_runs as x (user_id, run, rounds) values (uid, gen_random_uuid(), public.fco_duel_rounds())
  on conflict (user_id) do update set run = excluded.run, rounds = excluded.rounds, n = 0, asked_at = null, score = 0, streak = 0, ms = 0,
    boosted = false, record = false, started_at = now()
  returning * into r;
  return jsonb_build_object('run', r.run, 'pair', public.fco_duel_pair(r.rounds, 0),
    'best', coalesce((select s.best from public.fco_duel_scores s where s.user_id = uid), 0));
end;
$$;

create or replace function public.fco_duel_ask(p_run uuid, p_n integer) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare uid uuid := public.fco_require_user(); r public.fco_duel_runs;
begin
  select * into r from public.fco_duel_runs where user_id = uid for update;
  if not found or r.run is distinct from p_run or r.n is distinct from p_n or r.n > 9 then raise exception 'FCO_DUEL_RUN' using errcode = 'P0001'; end if;
  if r.asked_at is null then
    update public.fco_duel_runs set asked_at = clock_timestamp() where user_id = uid returning * into r;
  end if;
  return jsonb_build_object('stat', r.rounds->r.n->>'s',
    'left', greatest(0, 10000 - floor(extract(epoch from clock_timestamp() - r.asked_at) * 1000)::integer));
end;
$$;

-- p_choice: 0 = thẻ trái, 1 = thẻ phải, null = hết giờ. Trả lời tới sau 10 giây + 2 giây dự phòng đường truyền thì tính hết giờ.
create or replace function public.fco_duel_answer(p_run uuid, p_n integer, p_choice integer, p_boost boolean) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  uid uuid := public.fco_require_user(); r public.fco_duel_runs; q jsonb; took integer; pick integer; win integer; gain integer := 0; twice boolean; better boolean;
begin
  select * into r from public.fco_duel_runs where user_id = uid for update;
  if not found or r.run is distinct from p_run or p_n is null or p_n < 0 or p_n > r.n or p_n > 9 then raise exception 'FCO_DUEL_RUN' using errcode = 'P0001'; end if;
  if p_n = r.n then
    if r.asked_at is null then raise exception 'FCO_DUEL_RUN' using errcode = 'P0001'; end if;
    q := r.rounds->p_n;
    took := floor(extract(epoch from clock_timestamp() - r.asked_at) * 1000)::integer;
    pick := case when p_choice in (0, 1) and took <= 12000 then p_choice end;
    took := case when pick is null then 10000 else least(10000, greatest(0, took)) end;
    win := case when (q->>'va')::integer > (q->>'vb')::integer then 0 else 1 end;
    twice := coalesce(p_boost, false) and not r.boosted;
    if pick = win then
      gain := (100 + least(r.streak, 5) * 20) * case when twice then 2 else 1 end;
      r.streak := r.streak + 1;
    else
      r.streak := 0;
    end if;
    r.score := r.score + gain; r.ms := r.ms + took; r.n := r.n + 1; r.boosted := r.boosted or twice; r.asked_at := null;
    r.rounds := jsonb_set(r.rounds, array[p_n::text], q || jsonb_build_object('pick', pick, 'gain', gain, 'sum', r.score));
    if r.n = 10 and r.score > 0 then
      perform public.fco_rank_round_tick();   -- hết đợt thì chốt quà trước, ván này tính cho đợt mới
      better := not exists (select 1 from public.fco_duel_scores s where s.user_id = uid and s.best >= r.score);
      insert into public.fco_duel_scores as s (user_id, score, ms, best, at) values (uid, r.score, r.ms, r.score, now())
      on conflict (user_id) do update set best = greatest(s.best, excluded.score),
        ms = case when excluded.score > s.score or excluded.score = s.score and excluded.ms < s.ms then excluded.ms else s.ms end,
        at = case when excluded.score > s.score or excluded.score = s.score and excluded.ms < s.ms then excluded.at else s.at end,
        score = greatest(s.score, excluded.score);
      r.record := better;
    end if;
    update public.fco_duel_runs set rounds = r.rounds, n = r.n, asked_at = null, score = r.score, streak = r.streak, ms = r.ms, boosted = r.boosted, record = r.record
     where user_id = uid;
  end if;
  q := r.rounds->p_n;
  return jsonb_build_object('values', jsonb_build_array(q->'va', q->'vb'), 'pick', q->'pick', 'gain', q->'gain', 'score', q->'sum',
    'next', public.fco_duel_pair(r.rounds, p_n + 1),
    'end', case when p_n = 9 then jsonb_build_object('ms', r.ms, 'record', r.record,
      'best', coalesce((select s.best from public.fco_duel_scores s where s.user_id = uid), 0), 'me', public.fco_duel_me(uid)) end);
end;
$$;

-- Điểm và hạng trong đợt đang chạy; chưa có → null.
create or replace function public.fco_duel_me(p_uid uuid) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('score', m.score, 'ms', m.ms, 'rank', 1 + (select count(*) from public.fco_duel_scores s where s.score > 0
      and (s.score > m.score or s.score = m.score and (s.ms, s.at, s.user_id) < (m.ms, m.at, m.user_id))))
    from public.fco_duel_scores m where m.user_id = p_uid and m.score > 0
$$;
revoke all on function public.fco_duel_me(uuid) from public, anon, authenticated;

create or replace function public.fco_duel_board() returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare uid uuid := public.fco_require_user(); rnd jsonb := public.fco_rank_round_state();   -- hết giờ thì chốt đợt trước khi đọc bảng
begin
  return jsonb_build_object('round', rnd, 'me', public.fco_duel_me(uid),
    'best', coalesce((select s.best from public.fco_duel_scores s where s.user_id = uid), 0),
    'top', coalesce((select jsonb_agg(jsonb_build_object('name', public.fco_public_name(t.user_id), 'score', t.score, 'ms', t.ms, 'mine', t.user_id = uid,
        'effect', public.fco_name_effect(t.user_id), 'club', public.fco_club_logo(t.user_id)) order by t.score desc, t.ms, t.at, t.user_id)
      from (select * from public.fco_duel_scores where score > 0 order by score desc, ms, at, user_id limit 30) t), '[]'::jsonb));
end;
$$;
revoke all on function public.fco_duel_start(), public.fco_duel_ask(uuid, integer), public.fco_duel_answer(uuid, integer, integer, boolean), public.fco_duel_board() from public, anon;
grant execute on function public.fco_duel_start(), public.fco_duel_ask(uuid, integer), public.fco_duel_answer(uuid, integer, integer, boolean), public.fco_duel_board() to authenticated;

-- ---------- 5) Chốt đợt chung với GLXH ----------
alter table public.fco_rank_winners drop constraint if exists fco_rank_winners_board_check;
alter table public.fco_rank_winners add constraint fco_rank_winners_board_check check (board in ('ranked', 'weekly', 'penalty', 'plus8', 'duel'));

create or replace function public.fco_duel_close(p_round integer, p_prizes integer[]) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare t record; i integer := 0;
begin
  for t in select x.user_id, x.score from public.fco_duel_scores x join auth.users u on u.id = x.user_id
            where x.score > 0 and coalesce(u.banned_until, '-infinity') < now()
            order by x.score desc, x.ms, x.at, x.user_id limit cardinality(p_prizes) loop
    i := i + 1;
    perform public.fco_rank_prize(p_round, 'duel', i, t.user_id, t.score, p_prizes[i]);
  end loop;
  update public.fco_duel_scores set score = 0, ms = 0 where score > 0;
end;
$$;
revoke all on function public.fco_duel_close(integer, integer[]) from public, anon, authenticated;

do $patch$
declare def text; fixed text;
begin
  def := pg_get_functiondef('public.fco_rank_round_tick()'::regprocedure);
  if strpos(def, 'fco_duel_close') = 0 then
    fixed := regexp_replace(def, '(r\.round\s*:=\s*r\.round\s*\+\s*1\s*;)', 'perform public.fco_duel_close(r.round, r.prizes);  /* 202701020005 */ \1');
    if fixed = def then raise exception 'fco_rank_round_tick đang chạy khác bản mong đợi, không vá được'; end if;
    execute fixed;
  end if;

  def := pg_get_functiondef('public.fco_rank_prize(integer,text,integer,uuid,integer,integer)'::regprocedure);
  if strpos(def, 'Đấu trí chỉ số') = 0 then
    fixed := replace(def, $v$when 'ranked' then 'GLXH'$v$, $v$when 'ranked' then 'GLXH' when 'duel' then 'Đấu trí chỉ số'$v$);
    if fixed = def then raise exception 'fco_rank_prize đang chạy khác bản mong đợi, không vá được'; end if;
    execute fixed;
  end if;

  def := pg_get_functiondef('public.fco_reset_boards(uuid, timestamptz)'::regprocedure);
  if strpos(def, 'fco_duel_scores') = 0 then
    fixed := replace(def, $v$['fco_ranks', '', ''],$v$, $v$['fco_ranks', '', ''], ['fco_duel_scores', 'at', ''],$v$);
    if fixed = def then raise exception 'fco_reset_boards đang chạy khác bản mong đợi, không vá được'; end if;
    execute fixed;
  end if;
end $patch$;

commit;

-- Kết quả (chỉ đọc): 3 cột đầu phải là true.
select strpos(pg_get_functiondef('public.fco_rank_round_tick()'::regprocedure), 'fco_duel_close') > 0 as chot_dot_chung_glxh,
  strpos(pg_get_functiondef('public.fco_rank_prize(integer,text,integer,uuid,integer,integer)'::regprocedure), 'Đấu trí chỉ số') > 0 as tin_trao_qua,
  strpos(pg_get_functiondef('public.fco_reset_boards(uuid, timestamptz)'::regprocedure), 'fco_duel_scores') > 0 as xoa_khi_reset,
  prizes as qua_top_1_5, ends_at as chot_dot_luc from public.fco_rank_round where id = 1;
