-- Quà đua BXH GLXH / GLXH 2.0 / Penalty mỗi đợt: Top 1–5 = 7.000 / 6.000 / 5.000 / 4.000 / 3.000 FC (người dùng 2026-12-24;
-- trước chỉ Top 1–3 = 7.000 / 5.000 / 3.000 — 202612180002_fco_ranks_top30.sql). Áp ngay cho đợt đang chạy.
-- BXH Đập 8 (quà gói) không đổi. Chạy được dù máy chủ đã hay chưa có 202612240003_fco_ranked_weekly.sql. Chạy lại được.
begin;

do $patch$
declare def text; fixed text;
begin
  -- Lúc chốt đợt: lấy 5 người đầu bảng GLXH và Penalty thay vì 3 (vá hàm đang chạy, giữ các bản vá khác).
  def := pg_get_functiondef('public.fco_rank_round_tick()'::regprocedure);
  fixed := regexp_replace(def, '(order by x\.(points|penalty_best) desc, x\.[a-z_., ]+?) limit 3 loop', '\1 limit 5 loop', 'g');
  if fixed !~ 'order by x\.points desc, x\.[a-z_., ]+ limit 5 loop' or fixed !~ 'order by x\.penalty_best desc, x\.[a-z_., ]+ limit 5 loop' or fixed ~ 'limit 3 loop'
    then raise exception 'fco_rank_round_tick đang chạy khác bản mong đợi, không vá được'; end if;
  if fixed <> def then execute fixed; end if;
end $patch$;

alter table public.fco_rank_round alter column prizes set default '{7000,6000,5000,4000,3000}';
update public.fco_rank_round set prizes = '{7000,6000,5000,4000,3000}' where id = 1;

commit;

-- Kết quả (chỉ đọc): qua_top_1_5 = {7000,6000,5000,4000,3000}, phat_top_5 = true.
select prizes as qua_top_1_5, pg_get_functiondef('public.fco_rank_round_tick()'::regprocedure) !~ 'limit 3 loop' as phat_top_5, ends_at as chot_dot_luc
  from public.fco_rank_round where id = 1;
