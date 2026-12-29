-- GLXH + GLXH 2.0: ảnh hưởng của chênh OVR giảm tiếp một nửa (còn 1/3 → còn 1/6 so với bảng gốc 202612250007) khi gặp người thật (người dùng 2026-12-29).
-- Mốc so là lúc hai đội bằng OVR (thắng 37 / hoà 26 / thua 37). Thắng / hoà / thua của đội hơn OVR, trước khi cộng phần BP (so với 202612290001):
--   hơn 1 OVR: 46/23/30 → 42/25/34 · hơn 3: 51/21/28 → 44/24/33 · hơn 5: 54/20/26 → 45/23/32 · hơn 10: 56/18/25 → 47/22/31 · từ 15: 57/18/25 → 47/22/31.
--   Đội kém OVR thì ngược lại: kém 1 OVR từ 30% lên 34% thắng, kém 5 OVR từ 26% lên 32%.
-- Chênh chỉ số cầu thủ, chỉ số ẩn vàng và phần cộng theo BP (202612280004) giữ nguyên; vì OVR nhẹ đi nên các phần này có ảnh hưởng rõ hơn trước.
-- Gặp đội máy giữ nguyên (tỉ lệ theo bậc, không theo OVR).
-- Chạy sau 202612240022. Đã gồm 202612250007, 202612280005 và 202612290001; chạy trước hay sau 202612280004 đều được. Chạy lại được.
-- Nếu sau này chạy lại một trong các file 202612230007, 202612250007, 202612280005, 202612290001 thì chạy lại file này.
-- Có hiệu lực ngay với trận mới, không cần Đồng bộ dữ liệu.
begin;

do $$
begin
  if to_regprocedure('public.fco_ranked_score(double precision, double precision, boolean, text, double precision)') is null
    or position('least(3, greatest(-3, coalesce(p_trait, 0)))' in pg_get_functiondef(to_regprocedure('public.fco_ranked_score(double precision, double precision, boolean, text, double precision)'))) = 0 then
    raise exception 'Chạy 202612240022_fco_ranked_price_shift.sql trước.';
  end if;
end $$;

-- Tỉ lệ khi hai đội bằng OVR, theo chênh chỉ số + chỉ số ẩn vàng (cùng công thức bàn thắng trong fco_ranked_score).
create or replace function public.fco_ranked_even_odds(p_edge double precision, p_trait double precision,
  out win double precision, out draw double precision, out loss double precision)
language plpgsql immutable set search_path = '' as $$
declare
  ee constant double precision := coalesce(p_edge, 0) + 4 * least(3, greatest(-3, coalesce(p_trait, 0)));
  lm constant double precision := least(4.2, greatest(.35, 1.35 * exp(.03 * ee)));
  lo constant double precision := least(4.2, greatest(.35, 1.35 * exp(-.03 * ee)));
  a double precision := exp(-lm); b double precision := exp(-lo); below double precision := 0;
begin
  win := 0; draw := 0;
  for i in 0 .. 25 loop
    win := win + a * below; draw := draw + a * b; below := below + b;
    a := a * lm / (i + 1); b := b * lo / (i + 1);
  end loop;
  loss := 1 - win - draw;
end;
$$;
revoke all on function public.fco_ranked_even_odds(double precision, double precision) from public, anon, authenticated;

create or replace function public.fco_ranked_odds(p_d double precision, p_edge double precision, p_bot boolean, p_tier text,
  p_trait double precision, out win double precision, out draw double precision, out loss double precision)
language plpgsql immutable set search_path = '' as $$
declare
  gx constant double precision[] := array[1, 3, 5, 10, 15];
  hw constant double precision[] := array[.65, .78, .87, .95, .98];
  hd constant double precision[] := array[.18, .12, .08, .03, .015];
  tr constant double precision := least(3, greatest(-3, coalesce(p_trait, 0)));
  g double precision; t double precision; w double precision; d double precision; e record;
begin
  if coalesce(p_bot, false) then
    case coalesce(p_tier, 'bronze')
      when 'legend' then win := .55;
      when 'elite' then win := .60;
      when 'platinum', 'diamond' then win := .65;
      else win := .70;
    end case;
    win := win + .025 * greatest(0, tr);  -- mỗi 1 OVR hiệu dụng (CSA vàng + giá) = +2,5% thắng
    draw := .20; loss := 1 - win - draw;
    return;
  end if;
  if coalesce(p_d, 0) = 0 then return; end if;
  -- Phần cộng trừ tính theo phía đội OVR cao: có lợi thì cộng đủ, bất lợi thì trừ tối đa 1 OVR.
  g := least(15, greatest(1, abs(p_d) + greatest(-1, (.25 * least(8, greatest(-8, coalesce(p_edge, 0))) + tr) * sign(p_d))));
  w := hw[5]; d := hd[5];
  for i in 1 .. 4 loop
    if g <= gx[i + 1] then
      t := (g - gx[i]) / (gx[i + 1] - gx[i]);
      w := hw[i] + t * (hw[i + 1] - hw[i]); d := hd[i] + t * (hd[i + 1] - hd[i]);
      exit;
    end if;
  end loop;
  draw := d;
  if p_d > 0 then win := w; loss := 1 - w - d; else win := 1 - w - d; loss := w; end if;
  -- 202612290002: chỉ giữ 1/6 phần lợi / hại do chênh OVR = 1/6 bảng trên + 5/6 tỉ lệ khi hai đội bằng OVR.
  select * into e from public.fco_ranked_even_odds(p_edge, p_trait);
  win := (win + 5 * e.win) / 6; draw := (draw + 5 * e.draw) / 6; loss := 1 - win - draw;
end;
$$;
revoke all on function public.fco_ranked_odds(double precision, double precision, boolean, text, double precision) from public, anon, authenticated;

commit;

-- Kết quả (chỉ đọc): tỉ lệ đội OVR cao hơn khi gặp người thật, chưa cộng phần BP.
select d as "Hơn OVR", round((o.win * 100)::numeric, 1) as "Thắng %", round((o.draw * 100)::numeric, 1) as "Hoà %", round((o.loss * 100)::numeric, 1) as "Thua %"
  from unnest(array[1, 2, 3, 5, 7, 10, 15]) d cross join lateral public.fco_ranked_odds(d, 0, false, 'bronze', 0::double precision) o order by d;
