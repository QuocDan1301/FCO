begin;

-- GLXH (người dùng 2026-12-12: "Tăng độ khó bot trong glxh lên 1 chút"). Gặp ĐỘI MÁY (khi không ghép được người thật):
--   · Kết quả: mình THẮNG 60 %, hoà 20 %, thua 20 % (trước 70 / 15 / 15 của 202612060005_fco_ranked_bot_easy.sql; mức mới do tôi tự chọn).
--   · OVR đội máy = OVR đội mình − 0…2 (trước − 1…3), chỉ để hiển thị cho khớp độ khó; kết quả vẫn theo tỉ lệ trên.
--   · Gặp người thật giữ nguyên (đội OVR cao hơn thắng 90 / hoà 5 / thua 5; cùng OVR: Poisson). Điểm thắng / thua / hoà không đổi.
-- Vá tại chỗ fco_ranked_play và fco_ranked_score đang chạy (pg_get_functiondef), chỉ đổi đúng 2 dòng.
-- Chạy sau 202612060005_fco_ranked_bot_easy.sql. Chạy lại được.

do $$
declare def text;
  old_f constant text := 'opp_ovr := least(180, greatest(60, my_ovr - 1 - floor(random() * 3)::integer));  -- 202612060005: bot kém đội mình 1–3 OVR';
  new_f constant text := 'opp_ovr := least(180, greatest(60, my_ovr - floor(random() * 3)::integer));  -- 202612120001: bot kém đội mình 0–2 OVR';
begin
  def := pg_get_functiondef('public.fco_ranked_play(jsonb)'::regprocedure);
  if position(new_f in def) > 0 then return; end if;
  if position(old_f in def) = 0 then raise exception 'fco_ranked_play: không tìm thấy công thức OVR đội máy của 202612060005_fco_ranked_bot_easy.sql để vá'; end if;
  execute replace(def, old_f, new_f);
end;
$$;

do $$
declare def text;
  old_w constant text := 'want := case when r < .70 then 1 when r < .85 then 0 else -1 end; side := 1;';
  new_w constant text := 'want := case when r < .60 then 1 when r < .80 then 0 else -1 end; side := 1;  -- 202612120001: thắng 60 / hoà 20 / thua 20';
begin
  def := pg_get_functiondef('public.fco_ranked_score(double precision, double precision, boolean)'::regprocedure);
  if position(new_w in def) > 0 then return; end if;
  if position(old_w in def) = 0 then raise exception 'fco_ranked_score: không tìm thấy tỉ lệ gặp đội máy của 202612060005_fco_ranked_bot_easy.sql để vá'; end if;
  execute replace(def, old_w, new_w);
end;
$$;
revoke all on function public.fco_ranked_score(double precision, double precision, boolean) from public, anon, authenticated;

commit;