-- GLXH + GLXH 2.0: tăng thêm tỉ lệ thắng cho đội OVR cao hơn (người dùng 2026-12-25: "tăng tỉ lệ thắng cho người hơn ovr lên nữa").
-- Các con số do tôi tự chọn. Gặp người thật, thắng / hoà / thua của đội OVR cao hơn (so với 202612250006):
--   hơn 1 OVR: 55/22/23 → 65/18/17 · hơn 3: 67/18/15 → 78/12/10 · hơn 5: 78/12/10 → 87/8/5 · hơn 10: 90/6/4 → 95/3/2 · từ 15: 95/3/2 → 98/1,5/0,5.
--   Chênh chỉ số + CSA vàng + giá của đội OVR thấp vẫn chỉ kéo khoảng cách lại tối đa 1 OVR. Cùng OVR: giữ nguyên cách bốc cũ.
-- Gặp đội máy: mỗi bậc thêm 5% thắng, bớt 5% thua, hoà vẫn 20%:
--   Đồng–Vàng 70/20/10 · Bạch kim, Kim cương 65/20/15 · Tinh anh 60/20/20 · Huyền thoại 55/20/25.
-- Chạy sau 202612240022. Đã gồm 202612250006 (chạy thẳng file này cũng được; nếu chạy lại 0006 thì chạy lại file này). Chạy lại được.
-- Nếu sau này chạy lại 202612230007 thì chạy lại 202612240022 rồi tới file này.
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
  hw constant double precision[] := array[.65, .78, .87, .95, .98];
  hd constant double precision[] := array[.18, .12, .08, .03, .015];
  tr constant double precision := least(3, greatest(-3, coalesce(p_trait, 0)));
  g double precision; t double precision; w double precision; d double precision;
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
end;
$$;
revoke all on function public.fco_ranked_odds(double precision, double precision, boolean, text, double precision) from public, anon, authenticated;

commit;

-- Kết quả (chỉ đọc): tỉ lệ đội OVR cao hơn khi gặp người thật.
select d as "Hơn OVR", round((o.win * 100)::numeric, 1) as "Thắng %", round((o.draw * 100)::numeric, 1) as "Hoà %", round((o.loss * 100)::numeric, 1) as "Thua %"
  from unnest(array[1, 2, 3, 5, 7, 10, 15]) d cross join lateral public.fco_ranked_odds(d, 0, false, 'bronze', 0::double precision) o order by d;
