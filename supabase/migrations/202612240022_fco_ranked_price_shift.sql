-- GLXH: đội có cầu thủ giá cao hơn thì tỉ lệ thắng nhỉnh hơn một chút (người dùng 2026-12-24). Áp dụng cả GLXH và GLXH 2.0.
--   · Giá so = giá chuẩn từng thẻ đá chính theo cấp cộng (không tính dao động), lấy trung bình nhân của 11 thẻ để một thẻ quá đắt không kéo cả đội.
--     Thẻ riêng giá 0 BP dùng giá tham chiếu (rules.protectPrices); thẻ không có giá nào thì bỏ qua, không bị trừ.
--   · Gặp người thật: đội đắt gấp đôi = +0,5 OVR hiệu dụng, chặn ±1 OVR (đắt gấp 4 là tối đa).
--   · Gặp đội máy: máy không có thẻ nên so với giá nhóm 1 cùng OVR: nhóm 2 = +0,5, nhóm 3 = +0,79 OVR → tối đa khoảng +2% thắng.
--   · Cộng với chênh CSA vàng (±2) nên trần chung nâng từ ±2 lên ±3. Người thật khác OVR: vẫn không đảo được đội cửa trên (≥ 45%).
--   · Kịch bản trận có thêm priceShift, me.value, opp.value để game hiện cho người chơi xem.
-- Chạy sau 202612230007 và 202612240003. Chạy lại được. Nếu sau này chạy lại 202612230007 thì chạy lại file này. Không cần Đồng bộ dữ liệu.
begin;

-- Giá trung bình nhân của đội (BP); null = không thẻ nào có giá.
create or replace function public.fco_ranked_team_value(p_slots jsonb) returns double precision
language sql stable security definer set search_path = '' as $$
  select exp(avg(ln(v.price::double precision))) from (
    select coalesce(nullif(cp.prices[(s->>'lv')::integer], 0),
      (select nullif((i.rules->'protectPrices'->(s->>'pid')->>((s->>'lv')::integer - 1))::numeric, 0)::bigint from public.fco_inventory i where i.id = 1)) as price
    from jsonb_array_elements(p_slots) s join public.fco_cat_players cp on cp.id = (s->>'pid')::integer
  ) v where v.price > 0
$$;
revoke all on function public.fco_ranked_team_value(jsonb) from public, anon, authenticated;

-- OVR hiệu dụng từ chênh giá: 0,5 mỗi lần gấp đôi, chặn ±1.
create or replace function public.fco_ranked_price_shift(p_mine double precision, p_opp double precision) returns double precision
language sql immutable set search_path = '' as $$
  select case when p_mine > 0 and p_opp > 0 then least(1, greatest(-1, .5 * ln(p_mine / p_opp) / ln(2::double precision))) else 0 end::double precision
$$;
revoke all on function public.fco_ranked_price_shift(double precision, double precision) from public, anon, authenticated;

-- Mức giá đội máy: đội mình quy về giá nhóm 1 (nhóm 2 / 3 đắt gấp 2 / 3 lần ở cùng OVR). Chưa có giá thì null.
create or replace function public.fco_ranked_bot_value(p_slots jsonb, p_value double precision) returns double precision
language sql stable security definer set search_path = '' as $$
  select p_value / exp(avg(ln(least(3, greatest(1, cp.grp))::double precision)))
    from jsonb_array_elements(p_slots) s join public.fco_cat_players cp on cp.id = (s->>'pid')::integer where cp.grp > 0
$$;
revoke all on function public.fco_ranked_bot_value(jsonb, double precision) from public, anon, authenticated;

-- Nâng trần OVR hiệu dụng ±2 → ±3 trong hai hàm tỉ lệ / tỉ số; các con số khác giữ nguyên.
do $$
declare def text; r record;
begin
  for r in select * from (values
    ('public.fco_ranked_odds(double precision, double precision, boolean, text, double precision)', 'least(2, greatest(-2, coalesce(p_trait, 0)))'),
    ('public.fco_ranked_score(double precision, double precision, boolean, text, double precision)', 'least(2, greatest(-2, coalesce(p_trait, 0)))')) t(fn, old) loop
    if to_regprocedure(r.fn) is null then raise exception 'Chưa có %: chạy 202612230007_fco_ranked_gold_traits.sql trước.', r.fn; end if;
    def := pg_get_functiondef(to_regprocedure(r.fn));
    continue when position('least(3, greatest(-3, coalesce(p_trait, 0)))' in def) > 0;
    if length(def) - length(replace(def, r.old, '')) <> length(r.old) then raise exception '% khác bản mong đợi — chưa đổi gì.', r.fn; end if;
    execute replace(def, r.old, 'least(3, greatest(-3, coalesce(p_trait, 0)))');
  end loop;
end $$;

do $$
declare
  def text := pg_get_functiondef('public.fco_ranked_play(jsonb)'::regprocedure);
  pair text[];
  changes constant text[][] := array[
    ['t_shift double precision := 0;', 't_shift double precision := 0; p_shift double precision := 0; my_value double precision; opp_value double precision;'],
    ['from public.fco_ranked_score(d_ovr, edge, bot, my_tier, t_shift) sc;', 'from public.fco_ranked_score(d_ovr, edge, bot, my_tier, t_shift + p_shift) sc;'],
    ['t_shift := public.fco_ranked_trait_shift(my_traits, opp_traits); ', 't_shift := public.fco_ranked_trait_shift(my_traits, opp_traits); '
      || 'my_value := public.fco_ranked_team_value(slots); opp_value := case when bot then public.fco_ranked_bot_value(slots, my_value) else public.fco_ranked_team_value(opp_slots) end; '
      || 'p_shift := public.fco_ranked_price_shift(my_value, opp_value); '],
    [$v$'traitShift', round(t_shift::numeric, 2),$v$, $v$'traitShift', round(t_shift::numeric, 2), 'priceShift', round(p_shift::numeric, 2),$v$],
    [$v$'traits', my_traits,$v$, $v$'traits', my_traits, 'value', round(my_value::numeric),$v$],
    [$v$'traits', opp_traits,$v$, $v$'traits', opp_traits, 'value', round(opp_value::numeric),$v$]
  ];
begin
  if position('fco_ranked_price_shift' in def) > 0 then return; end if;  -- đã vá
  if position('v_board' in def) = 0 then raise exception 'Chạy 202612240003_fco_ranked_weekly.sql trước.'; end if;
  foreach pair slice 1 in array changes loop
    if length(def) - length(replace(def, pair[1], '')) <> length(pair[1]) then raise exception 'fco_ranked_play khác bản mong đợi tại: % — chưa đổi gì.', pair[1]; end if;
    def := replace(def, pair[1], pair[2]);
  end loop;
  execute def;
end $$;

notify pgrst, 'reload schema';
commit;

-- Kết quả (chỉ đọc): phải là true · 0.5 · 1.
select position('fco_ranked_price_shift' in pg_get_functiondef('public.fco_ranked_play(jsonb)'::regprocedure)) > 0 as "đã tính giá cầu thủ",
  public.fco_ranked_price_shift(2, 1) as "đắt gấp 2", public.fco_ranked_price_shift(8, 1) as "đắt gấp 8";
