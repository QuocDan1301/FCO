begin;

-- GLXH (người dùng 2026-12-01: "thua trận giả lập xếp hạng bị trừ thêm 5 điểm").
-- THUA bị trừ THÊM 5 điểm so với mức đang chạy: sau 202611300006_fco_ranked_ovr_80.sql là −16 × kỳ vọng Elo (cùng điểm −8, từ −3 tới −16)
-- → nay cùng điểm −13, từ −8 tới −21. Bỏ trận (xử thua 0 – 3) cũng tính như thua. Thắng và hoà giữ nguyên; điểm không xuống dưới 0.
-- Vá thẳng hàm đang chạy (pg_get_functiondef): chèn một câu ngay trước câu chốt điểm, câu này có trong mọi bản fco_ranked_settle nên chạy
-- được dù đã hay chưa chạy 202611300006 (chưa chạy thì là mức cũ −32 × kỳ vọng rồi trừ thêm 5). Chạy lại được, không trừ hai lần.

do $$
declare def text;
  anchor constant text := 'pts := greatest(0, me.points + delta); delta := pts - me.points;';
  extra constant text := 'if result = 0 then delta := delta - 5; end if;  /* 202612010004: thua trừ thêm 5 */ ';
begin
  def := pg_get_functiondef('public.fco_ranked_settle(uuid, integer, integer, text, integer, jsonb, integer, text)'::regprocedure);
  if position('202612010004' in def) > 0 then return; end if;
  if position(anchor in def) = 0 then raise exception 'fco_ranked_settle: không tìm thấy câu chốt điểm để vá'; end if;
  execute replace(def, anchor, extra || anchor);
end;
$$;

commit;
