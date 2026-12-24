-- Đổi tên chế độ "GLXH Cấm mùa" thành "GLXH 2.0" (người dùng 2026-12-24). Chạy sau 202612240003_fco_ranked_weekly.sql.
-- Chỉ đổi chữ máy chủ ghi ra: thông báo quà Top 3 và dòng LIVE lên Top 1. Luật, điểm, quà và danh sách mùa cấm giữ nguyên. Chạy lại được.
begin;

do $patch$
declare def text;
begin
  if to_regclass('public.fco_ranked_bans') is null then
    raise exception 'Máy chủ chưa có GLXH 2.0 (Cấm mùa): chạy 202612240003_fco_ranked_weekly.sql trước rồi chạy lại file này.';
  end if;

  def := pg_get_functiondef('public.fco_rank_prize(integer,text,integer,uuid,integer,integer)'::regprocedure);
  if strpos(def, 'GLXH Cấm mùa') > 0 then execute replace(def, 'GLXH Cấm mùa', 'GLXH 2.0'); end if;

  def := pg_get_functiondef('public.fco_live_ranked_top()'::regprocedure);
  if strpos(def, $v$then ' Cấm mùa'$v$) > 0 then execute replace(def, $v$then ' Cấm mùa'$v$, $v$then ' 2.0'$v$); end if;

  if strpos(pg_get_functiondef('public.fco_rank_prize(integer,text,integer,uuid,integer,integer)'::regprocedure), 'GLXH 2.0') = 0
    or strpos(pg_get_functiondef('public.fco_live_ranked_top()'::regprocedure), $v$then ' 2.0'$v$) = 0
    then raise exception 'Không thể đổi tên GLXH 2.0'; end if;
end $patch$;

commit;

-- Kết quả (chỉ đọc): cả hai cột phải là true.
select strpos(pg_get_functiondef('public.fco_rank_prize(integer,text,integer,uuid,integer,integer)'::regprocedure), 'GLXH 2.0') > 0 as thong_bao_qua,
  strpos(pg_get_functiondef('public.fco_live_ranked_top()'::regprocedure), $v$then ' 2.0'$v$) > 0 as dong_live;
