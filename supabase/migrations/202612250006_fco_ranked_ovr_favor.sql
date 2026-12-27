-- GLXH + GLXH 2.0: đội OVR cao hơn bớt thua (người dùng 2026-12-25: "GLXH hiện tại đội cao ovr hơn vẫn còn bị thua nhiều").
-- Các con số do tôi tự chọn. Gặp người thật, thắng / hoà / thua của đội OVR cao hơn:
--   hơn 1 OVR: 45/25/30 → 55/22/23 · hơn 3: 55/22/23 → 67/18/15 · hơn 5: 65/18/17 → 78/12/10 · hơn 10: 80/10/10 → 90/6/4 · từ 15: 90/5/5 → 95/3/2.
--   Chênh chỉ số + CSA vàng + giá của đội OVR thấp chỉ còn kéo khoảng cách lại tối đa 1 OVR (trước tối đa 5 OVR, hơn 6 OVR có khi chỉ tính như hơn 1).
--   Phần đội OVR cao được cộng thêm giữ nguyên. Cùng OVR: giữ nguyên cách bốc cũ.
-- Gặp đội máy (OVR thấp hơn hoặc bằng mình): mỗi bậc thêm 5% thắng, bớt 5% thua, hoà vẫn 20%:
--   Đồng–Vàng 65/20/15 · Bạch kim, Kim cương 60/20/20 · Tinh anh 55/20/25 · Huyền thoại 50/20/30.
-- Chạy sau 202612240022. Chạy lại được. Nếu sau này chạy lại 202612230007 thì chạy lại 202612240022 rồi tới file này.
-- Có hiệu lực ngay với trận bắt đầu sau khi chạy, không cần Đồng bộ dữ liệu.
begin;

do $$
begin
  if to_regprocedure('public.fco_ranked_score(double precision, double precision, boolean, text, double precision)') is null
    or position('least(3, greatest(-3, coalesce(p_trait, 0)))' in pg_get_functiondef(to_regprocedure('public.fco_ranked_score(double precision, double precision, boolean, text, double precision)'))) = 0 then
    raise exception 'Chạy 202612240022_fco_ranked_price_shift.sql trước.';
  end if;
end $$;

create or replace function public.fco_ranked_odds(p_d double precision, p_edge double precision, p_bot boolean, p_tier text,
  p_trait double precision, out win double precision, out draw double precision, out loss double precision)
language plpgsql immutable set search_path = '' as $$
declare
  gx constant double precision[] := array[1, 3, 5, 10, 15];
  hw constant double precision[] := array[.55, .67, .78, .90, .95];
  hd constant double precision[] := array[.22, .18, .12, .06, .03];
  tr constant double precision := least(3, greatest(-3, coalesce(p_trait, 0)));
  g double precision; t double precision; w double precision; d double precision;
begin
  if coalesce(p_bot, false) then
    case coalesce(p_tier, 'bronze')
      when 'legend' then win := .50;
      when 'elite' then win := .55;
      when 'platinum', 'diamond' then win := .60;
      else win := .65;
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
end;
$$;
revoke all on function public.fco_ranked_odds(double precision, double precision, boolean, text, double precision) from public, anon, authenticated;

commit;

-- Kết quả (chỉ đọc): tỉ lệ đội OVR cao hơn khi gặp người thật.
select d as "Hơn OVR", round((o.win * 100)::numeric, 1) as "Thắng %", round((o.draw * 100)::numeric, 1) as "Hoà %", round((o.loss * 100)::numeric, 1) as "Thua %"
  from unnest(array[1, 2, 3, 5, 7, 10, 15]) d cross join lateral public.fco_ranked_odds(d, 0, false, 'bronze', 0::double precision) o order by d;
