-- GLXH + GLXH 2.0: đội hình chính nhiều BP hơn được cộng tối đa 70% tỉ lệ thắng, càng chênh giá trị càng cộng nhiều (người dùng 2026-12-29).
-- Đã gồm 202612280002, 202612280003 và 202612280004: chạy một mình file này là đủ. Nếu sau này chạy lại một trong ba file đó thì chạy lại file này.
-- Mức tối đa 70% do người dùng chọn, các con số còn lại do tôi tự chọn, chỉ áp dụng khi gặp người thật:
--   · So tổng giá chuẩn 11 thẻ đá chính theo cấp cộng (không tính dao động). Thẻ riêng 0 BP dùng giá tham chiếu (rules.protectPrices);
--     thẻ không có giá nào thì tính bằng mức trung bình của đội, không bị trừ.
--   · Mỗi lần gấp đôi = +14% thắng (trước 10%): gấp 2 = +14% · 4 = +28% · 8 = +42% · 16 = +56% · từ gấp 32 = +70% (tối đa).
--   · Phần cộng lấy đều từ tỉ lệ thua và hoà, tối đa 90% phần đó (trước 80%): bằng OVR thắng sẵn 37%, chỉ còn 63% nên cộng được nhiều nhất
--     khoảng 57% (thắng 94%). Thiếu chỗ thì cộng chậm dần nhưng vẫn càng chênh càng tăng; đội ít BP luôn còn cơ hội nhỏ.
--   · Gặp đội máy giữ nguyên. Tỉ lệ theo OVR (202612250007 / 202612290002) và chỉ số ẩn vàng không đổi: phần cộng tính sau cùng.
-- Chạy sau 202612240022 và 202612250007 (hoặc 202612290002). Chạy trước hay sau 202612290002 đều được. Chạy lại được.
-- Có hiệu lực ngay với trận mới, không cần Đồng bộ dữ liệu.
begin;

-- Tổng giá đội hình chính (BP); null = không thẻ nào có giá.
create or replace function public.fco_ranked_team_total(p_slots jsonb) returns double precision
language sql stable security definer set search_path = '' as $$
  select avg(v.price::double precision) filter (where v.price > 0) * count(*) from (
    select coalesce(nullif(cp.prices[(s->>'lv')::integer], 0),
      (select nullif((i.rules->'protectPrices'->(s->>'pid')->>((s->>'lv')::integer - 1))::numeric, 0)::bigint from public.fco_inventory i where i.id = 1)) as price
    from jsonb_array_elements(p_slots) s join public.fco_cat_players cp on cp.id = (s->>'pid')::integer
  ) v
$$;
revoke all on function public.fco_ranked_team_total(jsonb) from public, anon, authenticated;

-- Phần cộng tỉ lệ thắng: 14% mỗi lần gấp đôi, tối đa 70%. Dương = đội mình nhiều BP hơn, âm = đối thủ nhiều hơn.
create or replace function public.fco_ranked_value_bonus(p_mine double precision, p_opp double precision) returns double precision
language sql immutable set search_path = '' as $$
  select case when p_mine > 0 and p_opp > 0 then least(.70, greatest(-.70, .14 * ln(p_mine / p_opp) / ln(2::double precision))) else 0 end::double precision
$$;
revoke all on function public.fco_ranked_value_bonus(double precision, double precision) from public, anon, authenticated;

-- Tỉ lệ cuối cùng gặp người thật, kèm phần chuyển thực tế (moved > 0: cộng vào thắng; < 0: cộng vào thua).
create or replace function public.fco_ranked_odds_value(p_d double precision, p_edge double precision, p_bot boolean, p_tier text,
  p_trait double precision, p_bonus double precision, out win double precision, out draw double precision, out loss double precision, out moved double precision)
language plpgsql immutable set search_path = '' as $$
declare
  o record; ee double precision; lm double precision; lo double precision; a double precision; b double precision; below double precision; rest double precision; top double precision;
begin
  select * into o from public.fco_ranked_odds(p_d, p_edge, p_bot, p_tier, p_trait);
  win := o.win; draw := o.draw; loss := o.loss; moved := 0;
  if win is null then
    -- Cùng OVR: fco_ranked_score lấy thẳng tỉ số ngẫu nhiên, nên cộng xác suất từng tỉ số (cùng công thức bàn thắng trong hàm đó).
    ee := coalesce(p_edge, 0) + 4 * least(3, greatest(-3, coalesce(p_trait, 0)));
    lm := least(4.2, greatest(.35, 1.35 * exp(p_d / 25) * exp(.03 * ee)));
    lo := least(4.2, greatest(.35, 1.35 * exp(-p_d / 25) * exp(-.03 * ee)));
    win := 0; draw := 0; below := 0; a := exp(-lm); b := exp(-lo);
    for i in 0 .. 25 loop
      win := win + a * below; draw := draw + a * b; below := below + b;
      a := a * lm / (i + 1); b := b * lo / (i + 1);
    end loop;
    loss := 1 - win - draw;
  end if;
  if coalesce(p_bot, false) or coalesce(p_bonus, 0) = 0 then return; end if;
  -- rest = phần đội nhiều BP chưa thắng; top = mức cộng tối đa. Đủ chỗ thì cộng thẳng, thiếu chỗ thì cong dần về top (luôn tăng theo p_bonus).
  rest := case when p_bonus > 0 then draw + loss else draw + win end;
  top := least(.70, .9 * rest);
  moved := top * (1 - power((1 - least(.70, abs(p_bonus)) / .70)::double precision, least(2, .70 / top))) * sign(p_bonus);
  draw := draw * (1 - abs(moved) / rest);
  if p_bonus > 0 then loss := loss * (1 - moved / rest); win := 1 - draw - loss;
  else win := win * (1 + moved / rest); loss := 1 - draw - win; end if;
end;
$$;
revoke all on function public.fco_ranked_odds_value(double precision, double precision, boolean, text, double precision, double precision) from public, anon, authenticated;

-- Tỉ số như cũ, rồi đổi một phần trận đội nhiều BP không thắng thành thắng (1–2 thành 2–1, 1–1 thành 2–1).
create or replace function public.fco_ranked_score_value(p_d double precision, p_edge double precision, p_bot boolean, p_tier text,
  p_trait double precision, p_bonus double precision, out gm integer, out go integer)
language plpgsql volatile set search_path = '' as $$
declare o record; hi integer; low integer;
begin
  select sc.gm, sc.go into gm, go from public.fco_ranked_score(p_d, p_edge, p_bot, p_tier, p_trait) sc;
  if coalesce(p_bot, false) or coalesce(p_bonus, 0) = 0 or sign(gm - go) = sign(p_bonus) then return; end if;
  select * into o from public.fco_ranked_odds_value(p_d, p_edge, p_bot, p_tier, p_trait, p_bonus);
  -- Xác suất đổi = phần cộng / phần chưa thắng trước khi cộng.
  if random() * (o.draw + case when p_bonus > 0 then o.loss else o.win end + abs(o.moved)) >= abs(o.moved) then return; end if;
  hi := greatest(gm, go); low := least(gm, go); if hi = low then hi := hi + 1; end if;
  if p_bonus > 0 then gm := hi; go := low; else gm := low; go := hi; end if;
end;
$$;
revoke all on function public.fco_ranked_score_value(double precision, double precision, boolean, text, double precision, double precision) from public, anon, authenticated;

do $$
declare
  def text := pg_get_functiondef('public.fco_ranked_play(jsonb)'::regprocedure);
  pair text[];
  changes constant text[][] := array[
    ['p_shift double precision := 0; ', 'p_shift double precision := 0; bp_bonus double precision := 0; '],
    ['p_shift := public.fco_ranked_price_shift(my_value, opp_value); ',
      'if bot then p_shift := public.fco_ranked_price_shift(my_value, opp_value); '
      || 'else my_value := public.fco_ranked_team_total(slots); opp_value := public.fco_ranked_team_total(opp_slots); bp_bonus := public.fco_ranked_value_bonus(my_value, opp_value); end if; '],
    ['from public.fco_ranked_score(d_ovr, edge, bot, my_tier, t_shift + p_shift) sc;', 'from public.fco_ranked_score_value(d_ovr, edge, bot, my_tier, t_shift + p_shift, bp_bonus) sc;'],
    [$v$'priceShift', round(p_shift::numeric, 2),$v$, $v$'priceShift', round(p_shift::numeric, 2), 'valueBonus', round(bp_bonus::numeric, 4),$v$]
  ];
begin
  if position('fco_ranked_score_value' in def) > 0 then return; end if;  -- đã vá
  if position('fco_ranked_price_shift' in def) = 0 then raise exception 'Chạy 202612240022_fco_ranked_price_shift.sql trước.'; end if;
  if position('array[.65, .78, .87, .95, .98]' in pg_get_functiondef('public.fco_ranked_odds(double precision, double precision, boolean, text, double precision)'::regprocedure)) = 0 then
    raise exception 'Chạy 202612290002_fco_ranked_ovr_sixth.sql trước.'; end if;
  foreach pair slice 1 in array changes loop
    if length(def) - length(replace(def, pair[1], '')) <> length(pair[1]) then raise exception 'fco_ranked_play khác bản mong đợi tại: % — chưa đổi gì.', pair[1]; end if;
    def := replace(def, pair[1], pair[2]);
  end loop;
  execute def;
end $$;

notify pgrst, 'reload schema';
commit;

-- Kết quả (chỉ đọc): tỉ lệ thắng (%) của đội nhiều BP hơn, theo chênh OVR (âm = kém OVR) và số lần nhiều BP hơn.
select d as "Chênh OVR", max(w) filter (where x = 1) as "Ngang BP", max(w) filter (where x = 2) as "Gấp 2", max(w) filter (where x = 4) as "Gấp 4",
  max(w) filter (where x = 8) as "Gấp 8", max(w) filter (where x = 16) as "Gấp 16", max(w) filter (where x = 32) as "Từ gấp 32"
  from (select d, x, round((o.win * 100)::numeric, 1) as w from unnest(array[-10, -5, -3, -1, 0, 1, 3, 5, 10]) d cross join unnest(array[1, 2, 4, 8, 16, 32]) x
    cross join lateral public.fco_ranked_odds_value(d, 0, false, 'bronze', 0::double precision, public.fco_ranked_value_bonus(x, 1)) o) t group by d order by d;
