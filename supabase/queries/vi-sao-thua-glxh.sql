-- CHỈ ĐỌC. Vì sao HLV A thua HLV B trong GLXH: so đội hình đang lưu của hai người theo đúng công thức máy chủ.
-- Sửa hai tên ở dòng dưới (tên HLV, không phân biệt hoa thường) rồi chạy ở Supabase → SQL Editor.
-- Báo lỗi "function public.fco_ranked_card_weight ... does not exist" = chưa chạy migration nerf NARUTO (202701010014).
with ten(a, b) as (values ('TÊN HLV A', 'TÊN HLV B')),
doi as (
  select v.ben, d.name, (e.ev->>'ovr')::integer as ovr, e.ev->'slots' as slots
  from ten cross join lateral (values ('A', ten.a), ('B', ten.b)) v(ben, ten_hlv)
  join public.fco_display_names d on lower(btrim(d.name)) = lower(btrim(v.ten_hlv))
  join public.fco_ranked r on r.user_id = d.user_id and r.board = 'ranked' and jsonb_typeof(r.team) = 'array'
  cross join lateral (select public.fco_ranked_opp_eval(r.user_id, r.team) as ev) e
),
bp as (
  select d.*, public.fco_ranked_team_total(d.slots) as goc, public.fco_ranked_team_power(d.slots) as tinh,
    (select count(*) from jsonb_array_elements(d.slots) s join public.fco_cat_players c on c.id = (s->>'pid')::integer where upper(btrim(c.season)) = 'NARUTO') as naruto,
    (select round(avg((s->>'lv')::integer), 1) from jsonb_array_elements(d.slots) s) as cap
  from doi d
)
select m.name as "HLV", m.ovr as "OVR đội", m.cap as "Cấp + trung bình", m.naruto as "Số thẻ NARUTO",
  round((m.goc / 1e9)::numeric, 2) as "GTĐH gốc (tỷ BP)", round((m.tinh / 1e9)::numeric, 2) as "GTĐH sau nerf (tỷ BP)",
  (public.fco_ranked_card_weight('NARUTO') * 100)::integer || '%' as "Thẻ NARUTO đang tính",
  round((o.win * 100)::numeric, 1) as "Thắng % (ước tính)", round((o.draw * 100)::numeric, 1) as "Hoà %", round((o.loss * 100)::numeric, 1) as "Thua %"
from bp m left join bp k on k.ben <> m.ben
left join lateral public.fco_ranked_odds_value(m.ovr - k.ovr, 0, false, 'bronze', 0::double precision, public.fco_ranked_value_bonus(m.tinh, k.tinh)) o on true
order by m.ben;
