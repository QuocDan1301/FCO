begin;

-- GLXH (người dùng 2026-12-05: "điều chỉnh ovr cao hơn thắng 90%"). Gặp đội hình NGƯỜI CHƠI THẬT mà OVR đội hai bên khác nhau:
-- đội OVR cao hơn THẮNG 90 % (trước 80 %), hoà 5 %, đội OVR thấp hơn thắng 5 % (trước 10 % / 10 %; 10 % còn lại chia đều — tôi tự chia),
-- vẫn không phụ thuộc chênh nhiều hay ít. Hai đội cùng OVR và trận gặp ĐỘI MÁY giữ nguyên cách tính cũ (Poisson theo chênh OVR).
-- Chỉ viết lại fco_ranked_score của 202611300006_fco_ranked_ovr_80.sql (đổi 2 ngưỡng); điểm thắng / thua / hoà không đổi.
-- Chạy sau 202611300006_fco_ranked_ovr_80.sql. Chạy lại được.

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
  -- want: 1 = đội OVR cao hơn thắng (90 %), 0 = hoà (5 %), −1 = đội OVR thấp hơn thắng (5 %).
  r := random(); want := case when r < .90 then 1 when r < .95 then 0 else -1 end;   -- 202612050003: 90 / 5 / 5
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

commit;
