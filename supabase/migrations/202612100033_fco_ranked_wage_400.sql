begin;

-- Mức lương đội hình 350 → 400 (người dùng 2026-12-10: "Tăng tổng lương đh lên 400"; trước 310 → 330 → 350 ở 202611180016_fco_ranked_wage_350.sql).
--   fco_ranked_play: tổng lương 11 cầu thủ ra sân (kho máy chủ) vượt 400 thì báo FCO_RANKED_WAGE.
-- Vá fco_ranked_play đang chạy (pg_get_functiondef, chỉ đổi dòng chặn lương) như 202612060005_fco_ranked_bot_easy.sql, giữ mọi thay đổi khác.
-- Game: src/squad.ts SQUAD_WAGE_CAP = 400. Chạy lại được.

do $$
declare def text;
  old_f constant text := 'if wage_total > 350 then raise exception ''FCO_RANKED_WAGE''';
  new_f constant text := 'if wage_total > 400 then raise exception ''FCO_RANKED_WAGE''';
begin
  def := pg_get_functiondef('public.fco_ranked_play(jsonb)'::regprocedure);
  if position(new_f in def) > 0 then return; end if;
  if position(old_f in def) = 0 then raise exception 'fco_ranked_play: không tìm thấy dòng chặn lương 350 của 202611180016_fco_ranked_wage_350.sql để vá'; end if;
  execute replace(def, old_f, new_f);
end;
$$;

commit;
