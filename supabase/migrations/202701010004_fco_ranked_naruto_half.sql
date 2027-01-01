-- GLXH: thẻ mùa NARUTO giúp thắng ít hơn (người dùng 2027-01-01 "giảm tỉ lệ thắng của cầu thủ mùa naruto").
--   · Khi so giá trị đội hình chính để cộng tỉ lệ thắng (202612310005), mỗi thẻ NARUTO chỉ tính 50% giá BP (số tôi tự chọn). Gồm cả thẻ riêng mùa NARUTO.
--   · Ví dụ hai đội bằng OVR và bằng BP (37% thắng): đá 11 thẻ NARUTO còn khoảng 23%; đá vài thẻ thì giảm theo phần BP của các thẻ đó trong đội.
--   · Áp dụng cho cả hai đội: gặp đối thủ dùng thẻ NARUTO thì mình dễ thắng hơn. Hai đội cùng toàn NARUTO thì không đổi.
--   · Chỉ trong GLXH với người thật. Giá thẻ, chợ, giá trị đội hình hiển thị, BXH, Penalty và trận gặp đội máy giữ nguyên.
--   · Đổi mức: sửa số .5 trong fco_ranked_card_weight rồi chạy lại file (1 = tính đủ như cũ).
-- Chạy sau 202612310005_fco_ranked_squad_value_bonus_90.sql. Chạy lại được; chạy lại 202612310005 không làm mất.
-- Có hiệu lực ngay với trận mới, không cần Đồng bộ dữ liệu.
begin;

create or replace function public.fco_ranked_card_weight(p_season text) returns double precision
language sql immutable set search_path = '' as $$ select case when upper(btrim(coalesce(p_season, ''))) = 'NARUTO' then .5 else 1 end::double precision $$;

-- Như fco_ranked_team_total (202612310005), nhân hệ số theo mùa của từng thẻ. null = không thẻ nào có giá.
create or replace function public.fco_ranked_team_power(p_slots jsonb) returns double precision
language sql stable security definer set search_path = '' as $$
  select avg(v.price::double precision * v.weight) filter (where v.price > 0) * count(*) from (
    select public.fco_ranked_card_weight(cp.season) as weight, coalesce(nullif(cp.prices[(s->>'lv')::integer], 0),
      (select nullif((i.rules->'protectPrices'->(s->>'pid')->>((s->>'lv')::integer - 1))::numeric, 0)::bigint from public.fco_inventory i where i.id = 1)) as price
    from jsonb_array_elements(p_slots) s join public.fco_cat_players cp on cp.id = (s->>'pid')::integer
  ) v
$$;
revoke all on function public.fco_ranked_card_weight(text), public.fco_ranked_team_power(jsonb) from public, anon, authenticated;

do $$
declare def text := pg_get_functiondef('public.fco_ranked_play(jsonb)'::regprocedure); part text;
begin
  if position('fco_ranked_team_power' in def) > 0 then return; end if;  -- đã vá
  if position('fco_ranked_value_bonus' in def) = 0 then raise exception 'Chạy 202612310005_fco_ranked_squad_value_bonus_90.sql trước.'; end if;
  foreach part in array array['my_value := public.fco_ranked_team_total(slots);', 'opp_value := public.fco_ranked_team_total(opp_slots);'] loop
    if length(def) - length(replace(def, part, '')) <> length(part) then raise exception 'fco_ranked_play khác bản mong đợi tại: % — chưa đổi gì.', part; end if;
    def := replace(def, part, replace(part, 'fco_ranked_team_total', 'fco_ranked_team_power'));
  end loop;
  execute def;
end $$;

notify pgrst, 'reload schema';
commit;

-- Kết quả (chỉ đọc): tỉ lệ thắng (%) khi hai đội bằng OVR và bằng BP, theo phần BP đội hình nằm ở thẻ NARUTO.
select s || '%' as "Phần BP là thẻ NARUTO", round((o.win * 100)::numeric, 1) as "Thắng %", round((o.draw * 100)::numeric, 1) as "Hoà %", round((o.loss * 100)::numeric, 1) as "Thua %"
  from unnest(array[0, 10, 25, 50, 75, 100]) s
  cross join lateral public.fco_ranked_odds_value(0, 0, false, 'bronze', 0::double precision, public.fco_ranked_value_bonus(1 - s / 100.0 * (1 - public.fco_ranked_card_weight('NARUTO')), 1)) o order by s;
