begin;

-- GLXH (người dùng 2026-12-06: "giảm độ khó bot trong glxh"). Gặp ĐỘI MÁY (bot, khi không ghép được người thật):
--   · OVR đội máy = OVR đội mình − 1…3 (ngẫu nhiên), không còn tăng theo điểm.
--       Trước (202611250009): OVR đội mình + min(4, (điểm − 1000) / 100) − 0…2 → từ 1.400 điểm bot hơn mình 2–4 OVR.
--   · Kết quả: mình THẮNG 70 %, hoà 15 %, thua 15 % (tôi tự chọn mức này; trước là Poisson theo chênh OVR:
--       ≤ 1.000 điểm thắng ~40 %, từ 1.400 điểm chỉ thắng ~30 % / thua ~45 %). Tỉ số vẫn rút Poisson rồi lấy lại tới khi đúng kết quả như trận gặp người thật.
--   · Gặp người thật giữ nguyên (đội OVR cao hơn thắng 90 / hoà 5 / thua 5 — 202612050003_fco_ranked_ovr_90.sql; cùng OVR: Poisson).
--   · Điểm thắng / thua / hoà không đổi.
-- Vá fco_ranked_play đang chạy (pg_get_functiondef, chỉ đổi dòng OVR đội máy) và viết lại fco_ranked_score của 202612050003_fco_ranked_ovr_90.sql.
-- Chạy sau 202612050003_fco_ranked_ovr_90.sql. Chạy lại được.

do $$
declare def text;
  old_f constant text := 'opp_ovr := least(180, greatest(60, my_ovr + least(4, greatest(0, (me.points - 1000) / 100)) - floor(random() * 3)::integer));  -- 202611250009: theo OVR đội mình, hơn tối đa 4';
  new_f constant text := 'opp_ovr := least(180, greatest(60, my_ovr - 1 - floor(random() * 3)::integer));  -- 202612060005: bot kém đội mình 1–3 OVR';
begin
  def := pg_get_functiondef('public.fco_ranked_play(jsonb)'::regprocedure);
  if position(new_f in def) > 0 then return; end if;
  if position(old_f in def) = 0 then raise exception 'fco_ranked_play: không tìm thấy công thức OVR đội máy của 202611250009_fco_ranked_bot_ovr.sql để vá'; end if;
  execute replace(def, old_f, new_f);
end;
$$;

-- Tỉ số một trận: p_d = OVR đội mình − OVR đối thủ, p_edge = chênh chỉ số (±8), p_bot = đối thủ là đội máy. gm = bàn của mình.
create or replace function public.fco_ranked_score(p_d double precision, p_edge double precision, p_bot boolean, out gm integer, out go integer)
language plpgsql volatile set search_path = '' as $$
declare
  lm constant double precision := least(4.2, greatest(.35, 1.35 * exp(p_d / 25) * exp(.03 * p_edge)));
  lo constant double precision := least(4.2, greatest(.35, 1.35 * exp(-p_d / 25) * exp(-.03 * p_edge)));
  bot constant boolean := coalesce(p_bot, false);
  r double precision; want integer; side integer; hi integer; low integer;
begin
  gm := public.fco_ranked_poisson(lm); go := public.fco_ranked_poisson(lo);
  if not bot and p_d = 0 then return; end if;
  r := random();
  if bot then
    -- Đội máy (202612060005): want tính theo MÌNH — 1 = mình thắng (70 %), 0 = hoà (15 %), −1 = đội máy thắng (15 %).
    want := case when r < .70 then 1 when r < .85 then 0 else -1 end; side := 1;
  else
    -- Người thật khác OVR: want tính theo đội OVR cao hơn — 1 = thắng (90 %), 0 = hoà (5 %), −1 = đội OVR thấp hơn thắng (5 %).
    want := case when r < .90 then 1 when r < .95 then 0 else -1 end; side := sign(p_d)::integer;
  end if;
  for i in 1 .. 40 loop
    exit when sign(gm - go)::integer * side = want;
    gm := public.fco_ranked_poisson(lm); go := public.fco_ranked_poisson(lo);
  end loop;
  if sign(gm - go)::integer * side <> want then
    hi := greatest(gm, go); low := least(gm, go);
    if want = 0 then gm := low; go := low;
    else
      if hi = low then hi := hi + 1; end if;
      -- Mình nhận số bàn lớn hơn khi (want = 1) trùng phía của mình (side = 1).
      if (want = 1) = (side = 1) then gm := hi; go := low; else gm := low; go := hi; end if;
    end if;
  end if;
end;
$$;
revoke all on function public.fco_ranked_score(double precision, double precision, boolean) from public, anon, authenticated;

commit;
