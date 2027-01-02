-- Đấu trí chỉ số: cộng điểm theo tốc độ trả lời (người dùng 2027-01-02, để BXH ít trùng điểm).
--   · Chọn đúng: thêm 1 điểm cho mỗi 0,1 giây còn lại của lượt (10 điểm mỗi giây, tối đa 100), nhân đôi thì nhân cả phần này.
--   · Trần một ván: 1.900 → 3.000 điểm. Chọn sai hoặc hết giờ vẫn 0 điểm. Bằng điểm vẫn xét tổng giờ trả lời như cũ.
--   · Chỉ thay hàm chấm fco_duel_answer (dòng có ghi 202701020006), phần còn lại giữ nguyên như 202701020005.
-- Chạy SAU 202701020005_fco_stat_duel_board.sql; nếu chạy lại 202701020005 thì chạy lại file này. Không cần Đồng bộ dữ liệu. Chạy lại được.
-- Test: supabase/tests/fco-stat-duel.pglite.mjs, tests/stat-duel.test.ts.
begin;

do $$ begin
  if to_regprocedure('public.fco_duel_me(uuid)') is null then raise exception 'Chạy 202701020005_fco_stat_duel_board.sql trước rồi chạy lại file này.'; end if;
end $$;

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
      gain := (100 + least(r.streak, 5) * 20 + (10000 - took) / 100) * case when twice then 2 else 1 end;   -- 202701020006: thưởng tốc độ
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
revoke all on function public.fco_duel_answer(uuid, integer, integer, boolean) from public, anon;
grant execute on function public.fco_duel_answer(uuid, integer, integer, boolean) to authenticated;

commit;

-- Kết quả (chỉ đọc): phải là true.
select strpos(pg_get_functiondef('public.fco_duel_answer(uuid, integer, integer, boolean)'::regprocedure), '(10000 - took) / 100') > 0 as thuong_toc_do;
