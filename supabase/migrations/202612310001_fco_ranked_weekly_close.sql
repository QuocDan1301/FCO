-- Bỏ chế độ GLXH 2.0 (người dùng 2026-12-31: "bỏ GLXH 2.0"). Máy chủ không nhận trận GLXH 2.0 mới. GLXH thường KHÔNG đổi.
--   · Trận 2.0 đang đá dở vẫn đá nốt và tính điểm như cũ.
--   · Đợt đua BXH đang chạy: hết giờ vẫn chốt và phát quà Top 1–5 cho BXH GLXH 2.0 theo điểm đã có. Từ đợt sau không ai đá nên không còn quà.
--   · Giữ nguyên điểm, lịch sử trận và danh sách mùa bị cấm; không xoá dữ liệu nào.
-- Cần 202612240003_fco_ranked_weekly.sql trước. Chạy lại được. Không cần Đồng bộ dữ liệu.
-- Mở lại chế độ: cho public.fco_ranked_weekly_open() trả về true, và RANKED_WEEKLY_ENABLED = true trong src/ranked.ts.
begin;

create or replace function public.fco_ranked_weekly_open() returns boolean
language sql stable set search_path = '' as $$ select false $$;
revoke all on function public.fco_ranked_weekly_open() from public, anon, authenticated;

do $patch$
declare
  def text := pg_get_functiondef('public.fco_ranked_play(jsonb)'::regprocedure);
  a constant text := $v$raise exception 'FCO_BAD_BOARD'; end if;$v$;
begin
  if strpos(def, 'FCO_RANKED_WEEKLY_CLOSED') > 0 then return; end if;
  if length(def) - length(replace(def, a, '')) <> length(a) then
    raise exception 'fco_ranked_play khác bản mong đợi, chưa đổi gì. Chạy 202612240003_fco_ranked_weekly.sql trước.';
  end if;
  execute replace(def, a, a || $v$
  if v_board = 'weekly' and not public.fco_ranked_weekly_open() then raise exception 'FCO_RANKED_WEEKLY_CLOSED'; end if;  -- 202612310001: bỏ GLXH 2.0$v$);
end $patch$;

commit;

-- Kết quả (chỉ đọc): phải ra "true".
select strpos(pg_get_functiondef('public.fco_ranked_play(jsonb)'::regprocedure), 'FCO_RANKED_WEEKLY_CLOSED') > 0 and not public.fco_ranked_weekly_open() as "Đã đóng GLXH 2.0";
