begin;

-- Thăng cấp đỉnh cao, Thẻ cơ hội: Giải đặc biệt / Giải mini hiện "0 FC" trong bảng chọn bộ (người dùng 2026-12-25).
-- Trước đây máy chủ để 0 trong hai bộ xem trước và chỉ tính tiền lúc bấm chọn → bảng ghi 0 FC, và nếu quỹ bị người khác ăn trong lúc đang chọn
-- thì chỉ nhận theo quỹ vừa về 2.000 FC.
-- Nay số tiền chốt ngay lúc trúng (Giải đặc biệt = cả quỹ lúc đó, Giải mini = 1/10 quỹ), hiện đúng trong cả hai bộ, chọn bộ nào nhận đúng số đã hiện.
-- Tỷ lệ trúng, điểm, giới hạn trúng mỗi ngày giữ nguyên. Lượt chơi không dùng Thẻ cơ hội không đổi.
-- Chạy SAU 202612240012 và 202612240019 (gồm luôn 0019). Chạy lại được.

-- Như 202612240019, reward ghi số tiền thật.
create or replace function public.fco_tcdc_roll(p_count integer, p_points bigint, p_skip integer, p_jp jsonb) returns jsonb
language plpgsql volatile set search_path = '' as $$
declare
  rules jsonb := public.fco_tcdc_rules(); data jsonb := public.fco_tcdc_data(); jr jsonb := rules->'jackpot'; lv integer; k integer; it jsonb; i integer; w integer[]; wlv integer := 0;
  pot bigint := (p_jp->>'pot')::bigint; sub boolean := (p_jp->>'sub')::boolean; sp boolean := (p_jp->>'sp')::boolean; mini boolean := (p_jp->>'mini')::boolean;
  shots jsonb := '[]'; pts integer := 0; gain integer; amount bigint;
begin
  for i in 1 .. p_count loop
    lv := public.fco_tcdc_level(p_points + pts);
    if not sub then pot := pot + (jr->>'potPerPlay')::bigint; end if;
    if not sub and pot >= (jr->>'min')::bigint and sp and random() < (jr->>'special')::double precision then
      gain := (jr->>'specialPoints')::integer; sp := false; mini := false; amount := pot; pot := (jr->>'reset')::bigint;
      shots := shots || jsonb_build_array(jsonb_build_object('lv', lv, 'slot', -1, 'points', gain, 'jackpot', 'special', 'reward', jsonb_build_object('fc', amount)));
    elsif not sub and pot >= (jr->>'min')::bigint and mini and random() < (jr->>'mini')::double precision then
      gain := (jr->>'miniPoints')::integer; mini := false; sp := false; amount := pot / 10; pot := greatest((jr->>'reset')::bigint, pot - amount);
      shots := shots || jsonb_build_array(jsonb_build_object('lv', lv, 'slot', -1, 'points', gain, 'jackpot', 'mini', 'reward', jsonb_build_object('fc', amount)));
    else
      if wlv <> lv then
        wlv := lv;
        w := array(select case when n - 1 = p_skip then 0 when n = 2 then (rules->'fcWeights'->>(lv - 1))::integer else v::integer end
          from jsonb_array_elements_text(rules->'slotWeights') with ordinality x(v, n) order by n);
      end if;
      k := public.fco_tcdc_pick(w);
      it := data->'ring'->(lv - 1)->k;
      gain := (it->>'points')::integer;
      shots := shots || jsonb_build_array(jsonb_build_object('lv', lv, 'slot', k, 'points', gain, 'reward', it->'reward'));
    end if;
    pts := pts + gain;
  end loop;
  return jsonb_build_object('shots', shots, 'points', pts);
end;
$$;
revoke all on function public.fco_tcdc_roll(integer, bigint, integer, jsonb) from public, anon, authenticated;

-- Như 202612240012, thêm nhánh trả số đã chốt.
create or replace function public.fco_tcdc_settle(p_uid uuid, p_shots jsonb, p_contrib boolean, p_title text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  jr jsonb := public.fco_tcdc_rules()->'jackpot'; j public.fco_jackpot; sub boolean := public.fco_is_sub(p_uid); st public.fco_tcdc_players;
  s jsonb; shots jsonb := '[]'; amount bigint; pts integer := 0; rewards jsonb := '[]';
  now_ms bigint := (extract(epoch from now()) * 1000)::bigint; save jsonb; keep bigint; auto jsonb; today date := public.fco_today();
begin
  select * into st from public.fco_tcdc_players where user_id = p_uid for update;
  select * into j from public.fco_jackpot where id = 1 for update;
  for s in select x from jsonb_array_elements(p_shots) with ordinality e(x, n) order by n loop
    if p_contrib and not sub then j.pot := j.pot + (jr->>'potPerPlay')::bigint; end if;
    if s ? 'jackpot' then
      -- Thẻ cơ hội (p_contrib = false): trả đúng số đã chốt lúc trúng, dù quỹ đã bị người khác ăn hay đã tăng thêm trong lúc chọn bộ.
      if not p_contrib then
        amount := coalesce((s->'reward'->>'fc')::bigint, 0);
        if amount <= 0 then amount := greatest(j.pot, (jr->>'min')::bigint) / case when s->>'jackpot' = 'special' then 1 else 10 end; end if;
        j.pot := greatest((jr->>'reset')::bigint, j.pot - amount);
        if s->>'jackpot' = 'special' then st.jp_at := now(); else st.mini_prev := st.mini_at; st.mini_at := now(); end if;
      elsif s->>'jackpot' = 'special' then
        amount := j.pot; j.pot := (jr->>'reset')::bigint; st.jp_at := now();
      else
        amount := floor(j.pot / 10); j.pot := greatest((jr->>'reset')::bigint, j.pot - amount); st.mini_prev := st.mini_at; st.mini_at := now();
      end if;
      s := s || jsonb_build_object('reward', jsonb_build_object('fc', amount, 'jackpot', s->>'jackpot'));
      j.feed := public.fco_jackpot_push(j.feed, jsonb_build_object('name', public.fco_public_name(p_uid), 'uid', p_uid, 'amount', amount, 'kind', s->>'jackpot', 'time', now_ms));
    end if;
    pts := pts + (s->>'points')::integer;
    rewards := rewards || jsonb_build_array(s->'reward');
    shots := shots || jsonb_build_array(s);
    insert into public.fco_tcdc_log (user_id, kind, data) values (p_uid, 'got', s);
  end loop;
  update public.fco_jackpot set pot = j.pot, feed = j.feed where id = 1;
  perform public.fco_jackpot_tick();  -- bot săn quỹ SAU lượt của người chơi
  update public.fco_tcdc_players set points = points + pts, jp_at = st.jp_at, mini_at = st.mini_at, mini_prev = st.mini_prev,
    day = today, day_level = public.fco_tcdc_level(points + pts), updated_at = now() where user_id = p_uid;
  -- Giữ 300 dòng lịch sử lượt gần nhất.
  select id into keep from public.fco_tcdc_log where user_id = p_uid and kind = 'got' order by id desc offset 300 limit 1;
  if keep is not null then delete from public.fco_tcdc_log where user_id = p_uid and kind = 'got' and id <= keep; end if;
  save := public.fco_tcdc_give(p_uid, rewards, p_title, null, null);
  auto := public.fco_tcdc_auto_claim(p_uid);
  if jsonb_typeof(auto->'save') = 'object' then save := auto->'save'; end if;
  return jsonb_build_object('plays', shots, 'points', pts, 'save', save, 'stages', auto->'stages', 'auto', auto->'claims');
end;
$$;
revoke all on function public.fco_tcdc_settle(uuid, jsonb, boolean, text) from public, anon, authenticated;

-- Ai đang chờ chọn bộ mà bảng ghi 0 FC: chốt theo quỹ hiện tại, thấp nhất tính như quỹ 10.000 FC (quỹ phải từ mức này mới trúng được).
update public.fco_tcdc_players p set pending = jsonb_set(p.pending, '{sets}', (
  select jsonb_agg((
    select coalesce(jsonb_agg(case when s ? 'jackpot' and coalesce((s->'reward'->>'fc')::bigint, 0) <= 0
      then s || jsonb_build_object('reward', jsonb_build_object('fc', q.pot / case when s->>'jackpot' = 'special' then 1 else 10 end)) else s end order by k), '[]'::jsonb)
    from jsonb_array_elements(b.x) with ordinality y(s, k)) order by b.n)
  from jsonb_array_elements(p.pending->'sets') with ordinality b(x, n)))
from (select greatest(j.pot, (public.fco_tcdc_rules()->'jackpot'->>'min')::bigint) as pot from public.fco_jackpot j where j.id = 1) q
where p.pending is not null and p.pending::text like '%"jackpot"%';

commit;

-- CHỈ ĐỌC: ai đã bị trả thiếu vì lỗi này (nhận ít hơn mức thấp nhất của giải). Không có dòng nào = không ai bị. Chỉ thấy trong 300 lượt gần nhất của mỗi người.
select public.fco_public_name(l.user_id) as "HLV", u.email::text as "tài khoản", l.at at time zone 'Asia/Ho_Chi_Minh' as "lúc",
  case l.data->>'jackpot' when 'special' then 'Giải đặc biệt' else 'Giải mini' end as "giải", (l.data->'reward'->>'fc')::bigint as "đã nhận (FC)",
  case l.data->>'jackpot' when 'special' then 10000 else 1000 end - (l.data->'reward'->>'fc')::bigint as "thiếu ít nhất (FC)"
from public.fco_tcdc_log l join auth.users u on u.id = l.user_id
where l.kind = 'got' and l.data ? 'jackpot' and (l.data->'reward'->>'fc')::bigint < case l.data->>'jackpot' when 'special' then 10000 else 1000 end
order by l.at;
