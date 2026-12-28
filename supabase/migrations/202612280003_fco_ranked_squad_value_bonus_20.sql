-- GLXH + GLXH 2.0: tăng phần cộng tỉ lệ thắng cho đội hình chính nhiều BP hơn, tối đa 10% → 20% (người dùng 2026-12-28).
-- Đã gồm 202612280002: chạy một mình file này là đủ, chạy trước hay sau 0002 đều được. Nếu sau này chạy lại 0002 thì chạy lại file này.
-- Mức tối đa 20% do người dùng chọn, các con số còn lại do tôi tự chọn, chỉ áp dụng khi gặp người thật:
--   · So tổng giá chuẩn 11 thẻ đá chính theo cấp cộng (không tính dao động). Thẻ riêng 0 BP dùng giá tham chiếu (rules.protectPrices);
--     thẻ không có giá nào thì tính bằng mức trung bình của đội, không bị trừ.
--   · Gấp 1,5 lần = +5,8% thắng · gấp đôi = +10% · gấp 3 = +15,8% · từ gấp 4 = +20% (tối đa). Phần cộng lấy từ tỉ lệ thua, tỉ lệ hoà giữ nguyên.
--   · Phần cộng không quá 2/3 tỉ lệ thua đang có (0002: một nửa, không đủ chỗ cho 20% khi bằng OVR), và không quá chính tỉ lệ thắng đang có.
--   · Gặp đội máy giữ nguyên. Bảng tỉ lệ theo OVR (202612250007) và chỉ số ẩn vàng không đổi: phần cộng tính sau cùng.
-- Chạy sau 202612240022 và 202612250007. Chạy lại được. Có hiệu lực ngay với trận mới, không cần Đồng bộ dữ liệu.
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

-- Phần cộng tỉ lệ thắng: 10% mỗi lần gấp đôi, tối đa 20%. Dương = đội mình nhiều BP hơn, âm = đối thủ nhiều hơn.
create or replace function public.fco_ranked_value_bonus(p_mine double precision, p_opp double precision) returns double precision
language sql immutable set search_path = '' as $$
  select case when p_mine > 0 and p_opp > 0 then least(.20, greatest(-.20, .10 * ln(p_mine / p_opp) / ln(2::double precision))) else 0 end::double precision
$$;
revoke all on function public.fco_ranked_value_bonus(double precision, double precision) from public, anon, authenticated;

-- Tỉ lệ cuối cùng gặp người thật, kèm phần chuyển thực tế (moved > 0: thua → thắng; < 0: thắng → thua).
create or replace function public.fco_ranked_odds_value(p_d double precision, p_edge double precision, p_bot boolean, p_tier text,
  p_trait double precision, p_bonus double precision, out win double precision, out draw double precision, out loss double precision, out moved double precision)
language plpgsql immutable set search_path = '' as $$
declare
  o record; ee double precision; lm double precision; lo double precision; a double precision; b double precision; below double precision;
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
  if p_bonus > 0 then moved := least(p_bonus, loss * 2 / 3, win); else moved := -least(-p_bonus, win * 2 / 3, loss); end if;
  win := win + moved; loss := loss - moved;
end;
$$;
revoke all on function public.fco_ranked_odds_value(double precision, double precision, boolean, text, double precision, double precision) from public, anon, authenticated;

-- Tỉ số như cũ, rồi đảo một phần trận thua của đội nhiều BP hơn thành thắng (1–2 thành 2–1).
create or replace function public.fco_ranked_score_value(p_d double precision, p_edge double precision, p_bot boolean, p_tier text,
  p_trait double precision, p_bonus double precision, out gm integer, out go integer)
language plpgsql volatile set search_path = '' as $$
declare o record; t integer;
begin
  select sc.gm, sc.go into gm, go from public.fco_ranked_score(p_d, p_edge, p_bot, p_tier, p_trait) sc;
  if coalesce(p_bot, false) or coalesce(p_bonus, 0) = 0 or gm = go or (gm > go) = (p_bonus > 0) then return; end if;
  select * into o from public.fco_ranked_odds_value(p_d, p_edge, p_bot, p_tier, p_trait, p_bonus);
  if random() * (case when o.moved > 0 then o.loss else o.win end + abs(o.moved)) < abs(o.moved) then t := gm; gm := go; go := t; end if;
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
    raise exception 'Chạy 202612250007_fco_ranked_ovr_favor_2.sql trước.'; end if;
  foreach pair slice 1 in array changes loop
    if length(def) - length(replace(def, pair[1], '')) <> length(pair[1]) then raise exception 'fco_ranked_play khác bản mong đợi tại: % — chưa đổi gì.', pair[1]; end if;
    def := replace(def, pair[1], pair[2]);
  end loop;
  execute def;
end $$;

notify pgrst, 'reload schema';
commit;

-- Kết quả (chỉ đọc): tỉ lệ của đội có BP gấp 4 lần đối thủ, theo chênh OVR (âm = kém OVR).
select d as "Chênh OVR", round((o.win * 100)::numeric, 1) as "Thắng %", round((o.draw * 100)::numeric, 1) as "Hoà %", round((o.loss * 100)::numeric, 1) as "Thua %",
  round((o.moved * 100)::numeric, 1) as "Phần được cộng %"
  from unnest(array[-10, -5, -3, -1, 0, 1, 3, 5, 10]) d
  cross join lateral public.fco_ranked_odds_value(d, 0, false, 'bronze', 0::double precision, public.fco_ranked_value_bonus(4, 1)) o order by d;
