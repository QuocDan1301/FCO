begin;

-- GLXH (người dùng 2026-11-30: "giảm điểm bị trừ khi thua trong glxh và đội ovr cao sẽ chiếm 80% thắng các đội ovr thấp hơn").
-- 1. THUA bị trừ MỘT NỬA: trước −32 × kỳ vọng Elo (cùng điểm −16, tối đa −32, ít nhất −5); nay −16 × kỳ vọng (cùng điểm −8, tối đa −16,
--    ít nhất −3). Thắng giữ nguyên (K = 32, ít nhất +5), hoà giữ nguyên (±5). Bỏ trận (xử thua 0 – 3) cũng tính theo mức thua mới.
-- 2. Gặp đội hình NGƯỜI CHƠI THẬT mà OVR đội hai bên khác nhau: đội OVR cao hơn THẮNG 80 %, hoà 10 %, đội OVR thấp hơn thắng 10 % —
--    không phụ thuộc chênh nhiều hay ít. Tỉ số vẫn rút từ phân phối bàn thắng cũ (Poisson theo chênh OVR + chỉ số), chỉ rút lại tới khi
--    đúng kết quả đã định (tối đa 40 lần, không được thì đổi chỗ / ép tỉ số).
--    Hai đội CÙNG OVR và trận gặp ĐỘI MÁY giữ nguyên cách tính cũ: OVR đội máy do máy chủ tự đặt quanh OVR đội mình (có thể hơn tới 4 ở
--    điểm cao, 202611250009_fco_ranked_bot_ovr.sql) nên áp luật 80 % sẽ thành thua máy 80 %.
-- Vá thẳng hàm đang chạy (pg_get_functiondef) như 202611250009 / 202611250011, giữ mọi thay đổi khác. Chạy sau
-- 202611250011_fco_ranked_draw_light.sql. Chạy lại được.

-- Tỉ số một trận: p_d = OVR đội mình − OVR đối thủ, p_edge = chênh chỉ số (±8), p_bot = đối thủ là đội máy.
create or replace function public.fco_ranked_score(p_d double precision, p_edge double precision, p_bot boolean, out gm integer, out go integer)
language plpgsql volatile set search_path = '' as $$
declare
  lm constant double precision := least(4.2, greatest(.35, 1.35 * exp(p_d / 25) * exp(.03 * p_edge)));
  lo constant double precision := least(4.2, greatest(.35, 1.35 * exp(-p_d / 25) * exp(-.03 * p_edge)));
  r double precision; want integer; hi integer; low integer;
begin
  gm := public.fco_ranked_poisson(lm); go := public.fco_ranked_poisson(lo);
  if coalesce(p_bot, false) or p_d = 0 then return; end if;
  -- want: 1 = đội OVR cao hơn thắng, 0 = hoà, −1 = đội OVR thấp hơn thắng.
  r := random(); want := case when r < .80 then 1 when r < .90 then 0 else -1 end;
  for i in 1 .. 40 loop
    exit when sign((gm - go) * p_d)::integer = want;
    gm := public.fco_ranked_poisson(lm); go := public.fco_ranked_poisson(lo);
  end loop;
  if sign((gm - go) * p_d)::integer <> want then
    hi := greatest(gm, go); low := least(gm, go);
    if want = 0 then gm := low; go := low;
    else
      if hi = low then hi := hi + 1; end if;
      -- Đội phải thắng nhận số bàn lớn hơn: (want = 1) đội OVR cao, (want = −1) đội OVR thấp.
      if (want = 1) = (p_d > 0) then gm := hi; go := low; else gm := low; go := hi; end if;
    end if;
  end if;
end;
$$;
revoke all on function public.fco_ranked_score(double precision, double precision, boolean) from public, anon, authenticated;

do $$
declare def text;
  -- 1. Điểm khi thua (câu này có trong mọi bản fco_ranked_settle: gốc, 202611250010, 202611250011).
  loss_old constant text := 'elsif result = 0 then delta := least(delta, -5);';
  loss_new constant text := 'elsif result = 0 then delta := least(round(16 * (result - expected))::integer, -3);  /* 202611300006: thua trừ một nửa */';
  -- 2. Tỉ số trận.
  gm_old constant text := 'gm := public.fco_ranked_poisson(least(4.2, greatest(.35, 1.35 * exp(d_ovr / 25) * exp(.03 * edge))));';
  go_old constant text := 'go := public.fco_ranked_poisson(least(4.2, greatest(.35, 1.35 * exp(-d_ovr / 25) * exp(-.03 * edge))));';
  gm_new constant text := 'select sc.gm, sc.go into gm, go from public.fco_ranked_score(d_ovr, edge, bot) sc;  -- 202611300006: gặp người thật, đội OVR cao hơn thắng 80 %';
begin
  def := pg_get_functiondef('public.fco_ranked_settle(uuid, integer, integer, text, integer, jsonb, integer, text)'::regprocedure);
  if position(loss_new in def) = 0 then
    if position(loss_old in def) = 0 then raise exception 'fco_ranked_settle: không tìm thấy câu tính điểm khi thua để vá'; end if;
    execute replace(def, loss_old, loss_new);
  end if;
  def := pg_get_functiondef('public.fco_ranked_play(jsonb)'::regprocedure);
  if position(gm_new in def) = 0 then
    if position(gm_old in def) = 0 or position(go_old in def) = 0 then raise exception 'fco_ranked_play: không tìm thấy hai câu tính số bàn để vá'; end if;
    execute replace(replace(def, gm_old, gm_new), go_old, '');
  end if;
end;
$$;

commit;
