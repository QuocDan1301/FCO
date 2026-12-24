begin;

-- GLXH: chỉ số ẩn (CSA) vàng có tác dụng thật vào kết quả (người dùng 2026-12-23: "Thêm tác dụng thật cho chỉ số ẩn vàng trong GLXH").
-- Trước đây CSA vàng chỉ đổi cách diễn trận ở máy khách, tỉ số do máy chủ bốc không xét tới.
--   · Đếm CSA vàng của 11 người đá chính mỗi đội: CSA gốc của thẻ (cột mới fco_cat_players.gold, game gửi khi Đồng bộ dữ liệu)
--     + các ô CSA vàng tự chọn (card.gold đã lọc qua fco_gold_card). Trùng mã trên cùng một thẻ chỉ tính 1. Đội máy không có CSA.
--   · Mỗi CSA nhiều hơn đối thủ = +0,15 OVR hiệu dụng, chặn ±2 OVR (fco_ranked_trait_shift) — các con số do tôi tự chọn.
--   · Người thật, khác OVR: cộng vào độ chênh của bảng tỉ lệ (như chênh chỉ số; không đảo được đội cửa trên).
--     Người thật, cùng OVR: dời số bàn kỳ vọng (Poisson) như chênh chỉ số ±8.
--     Đội máy: tỉ lệ thắng + 2,5% cho mỗi 1 OVR hiệu dụng (tối đa +5%, ≈ +0,375% mỗi CSA, đủ 14 CSA là tối đa), lấy từ tỉ lệ thua.
--   · Kịch bản trận có thêm me.traits / opp.traits / traitShift để game hiển thị.
-- Chạy sau 202612200003_fco_glxh_balance.sql và 202612220008_fco_gold_14.sql. Chạy lại được.
-- Sau khi chạy + deploy game: admin bấm Đồng bộ dữ liệu (để máy chủ có CSA gốc của từng thẻ; chưa đồng bộ thì mới chỉ tính các ô tự chọn).

-- ---------- 1) Danh mục cầu thủ: thêm CSA vàng gốc ----------
alter table public.fco_cat_players add column if not exists gold text not null default '';
alter table public.fco_cat_players_next add column if not exists gold text not null default '';

-- Viết lại bản 202611250013_fco_catalog_sync_upsert.sql, chỉ thêm cột gold (phần tử thứ 14 của mỗi dòng; bản game cũ không gửi → '').
create or replace function public.fco_admin_catalog_players(p_version text, p_rows jsonb)
 returns integer
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare n integer;
begin
  perform public.fco_require_catalog_writer();
  if p_version is distinct from (select staging from public.fco_inventory where id = 1) then raise exception 'FCO_CATALOG_INVALID' using errcode = '22023'; end if;
  insert into public.fco_cat_players_next(id, name, ovrs, prices, fixed, insurance, wage, pos, positions, clubs, nation, season, grp, gold)
  select distinct on ((r->>0)::integer) (r->>0)::integer, r->>1,
    array(select v::integer from jsonb_array_elements_text(r->2) with ordinality x(v, o) order by o),
    array(select case when v = 'null' then null else v::bigint end from jsonb_array_elements_text(r->3) with ordinality x(v, o) order by o),
    (r->>4)::boolean, (r->>5)::double precision, greatest(0, coalesce((r->>6)::integer, 0)), left(coalesce(nullif(r->>7, ''), 'CM'), 4),
    array(select v from jsonb_array_elements_text(coalesce(r->8, '[]')) with ordinality x(v, o) order by o),
    array(select v from jsonb_array_elements_text(coalesce(r->9, '[]')) with ordinality x(v, o) order by o),
    coalesce(r->>10, ''), coalesce(r->>11, ''), coalesce((r->>12)::integer, 0), left(coalesce(r->>13, ''), 4)
  from jsonb_array_elements(p_rows) r
  on conflict (id) do update set name = excluded.name, ovrs = excluded.ovrs, prices = excluded.prices, fixed = excluded.fixed, insurance = excluded.insurance,
    wage = excluded.wage, pos = excluded.pos, positions = excluded.positions, clubs = excluded.clubs, nation = excluded.nation, season = excluded.season, grp = excluded.grp,
    gold = excluded.gold;
  get diagnostics n = row_count;
  return n;
end;
$function$;

-- ---------- 2) Đếm CSA vàng ----------
-- Số CSA vàng của một thẻ: CSA gốc + các ô tự chọn. p_gold = object ô → mã (card.gold) hoặc mảng mã (slot.gx của đối thủ).
create or replace function public.fco_ranked_card_traits(p_pid integer, p_gold jsonb) returns integer
language sql stable security definer set search_path = '' as $$
  select count(distinct t.v)::integer from (
    select cp.gold as v from public.fco_cat_players cp where cp.id = p_pid
    union all
    select e.value from jsonb_each_text(case when jsonb_typeof(p_gold) = 'object' then p_gold else '{}'::jsonb end) e
    union all
    select a.value from jsonb_array_elements_text(case when jsonb_typeof(p_gold) = 'array' then p_gold else '[]'::jsonb end) a
  ) t where coalesce(t.v, '') <> ''
$$;
revoke all on function public.fco_ranked_card_traits(integer, jsonb) from public, anon, authenticated;

-- Độ dời OVR hiệu dụng theo chênh số CSA vàng (mình − đối thủ): 0,15 mỗi CSA, chặn ±2.
create or replace function public.fco_ranked_trait_shift(p_mine integer, p_opp integer) returns double precision
language sql immutable set search_path = '' as $$
  select least(2, greatest(-2, .15 * (coalesce(p_mine, 0) - coalesce(p_opp, 0))))::double precision
$$;
revoke all on function public.fco_ranked_trait_shift(integer, integer) from public, anon, authenticated;

-- ---------- 3) Tỉ lệ + tỉ số: bản mới có p_trait (OVR hiệu dụng từ CSA vàng; 0 = y như 202612200003) ----------
-- Bản mới KHÔNG có tham số mặc định, bản cũ (4 tham số) giữ lại làm vỏ gọi bản mới với p_trait = 0 → không bao giờ trùng chữ ký khi gọi.
create or replace function public.fco_ranked_odds(p_d double precision, p_edge double precision, p_bot boolean, p_tier text,
  p_trait double precision, out win double precision, out draw double precision, out loss double precision)
language plpgsql immutable set search_path = '' as $$
declare
  gx constant double precision[] := array[1, 3, 5, 10, 15];
  hw constant double precision[] := array[.45, .55, .65, .80, .90];
  hd constant double precision[] := array[.25, .22, .18, .10, .05];
  tr constant double precision := least(2, greatest(-2, coalesce(p_trait, 0)));
  g double precision; t double precision; w double precision; d double precision;
begin
  if coalesce(p_bot, false) then
    case coalesce(p_tier, 'bronze')
      when 'legend' then win := .45;
      when 'elite' then win := .50;
      when 'platinum', 'diamond' then win := .55;
      else win := .60;
    end case;
    win := win + .025 * greatest(0, tr);  -- đội máy không có CSA vàng: mỗi 1 OVR hiệu dụng = +2,5% thắng (tối đa +5%)
    draw := .20; loss := 1 - win - draw;
    return;
  end if;
  if coalesce(p_d, 0) = 0 then return; end if;
  g := least(15, greatest(1, abs(p_d) + (.25 * least(8, greatest(-8, coalesce(p_edge, 0))) + tr) * sign(p_d)));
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
create or replace function public.fco_ranked_odds(p_d double precision, p_edge double precision, p_bot boolean, p_tier text default 'bronze',
  out win double precision, out draw double precision, out loss double precision)
language sql immutable set search_path = '' as $$
  select o.win, o.draw, o.loss from public.fco_ranked_odds(p_d, p_edge, p_bot, p_tier, 0::double precision) o
$$;
revoke all on function public.fco_ranked_odds(double precision, double precision, boolean, text) from public, anon, authenticated;

-- Tỉ số: như 202612200003, số bàn kỳ vọng dời thêm theo CSA vàng (1 OVR hiệu dụng = 4 điểm chênh chỉ số).
create or replace function public.fco_ranked_score(p_d double precision, p_edge double precision, p_bot boolean, p_tier text,
  p_trait double precision, out gm integer, out go integer)
language plpgsql volatile set search_path = '' as $$
declare
  ee constant double precision := coalesce(p_edge, 0) + 4 * least(2, greatest(-2, coalesce(p_trait, 0)));
  lm constant double precision := least(4.2, greatest(.35, 1.35 * exp(p_d / 25) * exp(.03 * ee)));
  lo constant double precision := least(4.2, greatest(.35, 1.35 * exp(-p_d / 25) * exp(-.03 * ee)));
  o record; r double precision; want integer; hi integer; low integer;
begin
  gm := public.fco_ranked_poisson(lm); go := public.fco_ranked_poisson(lo);
  select * into o from public.fco_ranked_odds(p_d, p_edge, p_bot, p_tier, p_trait);
  if o.win is null then return; end if;
  r := random();
  want := case when r < o.win then 1 when r < o.win + o.draw then 0 else -1 end;
  for i in 1 .. 40 loop
    exit when sign(gm - go)::integer = want;
    gm := public.fco_ranked_poisson(lm); go := public.fco_ranked_poisson(lo);
  end loop;
  if sign(gm - go)::integer <> want then
    hi := greatest(gm, go); low := least(gm, go);
    if want = 0 then gm := low; go := low;
    else
      if hi = low then hi := hi + 1; end if;
      if want = 1 then gm := hi; go := low; else gm := low; go := hi; end if;
    end if;
  end if;
end;
$$;
revoke all on function public.fco_ranked_score(double precision, double precision, boolean, text, double precision) from public, anon, authenticated;
-- Bản 4 tham số: vỏ gọi bản mới, không CSA. Bản 3 tham số (202612200003) gọi bản 4 tham số nên không phải sửa.
create or replace function public.fco_ranked_score(p_d double precision, p_edge double precision, p_bot boolean, p_tier text, out gm integer, out go integer)
language sql volatile set search_path = '' as $$
  select s.gm, s.go from public.fco_ranked_score(p_d, p_edge, p_bot, p_tier, 0::double precision) s
$$;
revoke all on function public.fco_ranked_score(double precision, double precision, boolean, text) from public, anon, authenticated;

-- ---------- 4) fco_ranked_play: đếm CSA vàng hai đội rồi đưa vào tỉ số ----------
-- Vá bản đang chạy (202612200003): thay đúng chuỗi, không thấy chuỗi nào thì báo lỗi và không đổi gì.
do $$
declare
  def text;
  pairs constant text[] := array[
    'finals integer[]; idx integer := 0; items jsonb; my_tier text;',
    'finals integer[]; idx integer := 0; items jsonb; my_tier text; my_traits integer := 0; opp_traits integer := 0; t_shift double precision := 0;',

    'total := total + claimed;',
    'total := total + claimed; my_traits := my_traits + public.fco_ranked_card_traits((card->>''playerId'')::integer, public.fco_gold_card(card)->''gold'');',

    'select sc.gm, sc.go into gm, go from public.fco_ranked_score(d_ovr, edge, bot, my_tier) sc;',
    'select coalesce(sum(public.fco_ranked_card_traits((x->>''pid'')::integer, x->''gx'')), 0)::integer into opp_traits from jsonb_array_elements(opp_slots) x where not bot; '
      || 't_shift := public.fco_ranked_trait_shift(my_traits, opp_traits); '
      || 'select sc.gm, sc.go into gm, go from public.fco_ranked_score(d_ovr, edge, bot, my_tier, t_shift) sc;',

    'jsonb_build_object(''seed'', seed, ''score'', jsonb_build_array(gm, go),',
    'jsonb_build_object(''seed'', seed, ''traitShift'', round(t_shift::numeric, 2), ''score'', jsonb_build_array(gm, go),',

    '''me'', jsonb_build_object(''ovr'', my_ovr,',
    '''me'', jsonb_build_object(''traits'', my_traits, ''ovr'', my_ovr,',

    '''opp'', jsonb_build_object(''name'', opp_name, ''ovr'', opp_ovr,',
    '''opp'', jsonb_build_object(''traits'', opp_traits, ''name'', opp_name, ''ovr'', opp_ovr,'
  ];
begin
  def := pg_get_functiondef('public.fco_ranked_play(jsonb)'::regprocedure);
  if position('fco_ranked_trait_shift' in def) > 0 then return; end if;  -- đã vá
  for i in 1 .. array_length(pairs, 1) / 2 loop
    if (length(def) - length(replace(def, pairs[2 * i - 1], ''))) / length(pairs[2 * i - 1]) <> 1 then
      raise exception 'fco_ranked_play: không tìm thấy đúng 1 chỗ để vá (mục %)', i;
    end if;
    def := replace(def, pairs[2 * i - 1], pairs[2 * i]);
  end loop;
  execute def;
end;
$$;

commit;
