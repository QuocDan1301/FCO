-- Thăng cấp đỉnh cao: một lần bấm quay (1 / 10 / 50 / 100 lượt) chỉ trúng tối đa MỘT giải Jackpot — đã trúng Mini thì không trúng Giải đặc biệt và ngược lại (người dùng 2026-12-24).
-- Trước đây trúng Mini xong mà quỹ còn từ 10.000 FC thì các lượt sau trong cùng lần bấm vẫn có thể trúng Giải đặc biệt.
-- Tỷ lệ (0,03 % / 0,2 %), quỹ tối thiểu 10.000 FC và giới hạn mỗi ngày giữ nguyên. Lần bấm sau vẫn trúng được giải còn lại.
-- Chạy SAU 202612240012_fco_tcdc.sql. Chạy lại được.
do $$ begin
  if to_regprocedure('public.fco_tcdc_rules()') is null then raise exception 'Chưa có sự kiện: chạy 202612240012_fco_tcdc.sql trước'; end if;
end $$;

create or replace function public.fco_tcdc_roll(p_count integer, p_points bigint, p_skip integer, p_jp jsonb) returns jsonb
language plpgsql volatile set search_path = '' as $$
declare
  rules jsonb := public.fco_tcdc_rules(); data jsonb := public.fco_tcdc_data(); jr jsonb := rules->'jackpot'; lv integer; k integer; it jsonb; i integer; w integer[]; wlv integer := 0;
  pot bigint := (p_jp->>'pot')::bigint; sub boolean := (p_jp->>'sub')::boolean; sp boolean := (p_jp->>'sp')::boolean; mini boolean := (p_jp->>'mini')::boolean;
  shots jsonb := '[]'; pts integer := 0; gain integer;
begin
  for i in 1 .. p_count loop
    lv := public.fco_tcdc_level(p_points + pts);
    if not sub then pot := pot + (jr->>'potPerPlay')::bigint; end if;
    if not sub and pot >= (jr->>'min')::bigint and sp and random() < (jr->>'special')::double precision then
      gain := (jr->>'specialPoints')::integer; sp := false; mini := false; pot := (jr->>'reset')::bigint;
      shots := shots || jsonb_build_array(jsonb_build_object('lv', lv, 'slot', -1, 'points', gain, 'jackpot', 'special', 'reward', jsonb_build_object('fc', 0)));
    elsif not sub and pot >= (jr->>'min')::bigint and mini and random() < (jr->>'mini')::double precision then
      gain := (jr->>'miniPoints')::integer; mini := false; sp := false; pot := greatest((jr->>'reset')::bigint, pot - pot / 10);
      shots := shots || jsonb_build_array(jsonb_build_object('lv', lv, 'slot', -1, 'points', gain, 'jackpot', 'mini', 'reward', jsonb_build_object('fc', 0)));
    else
      if wlv <> lv then
        wlv := lv;
        w := array(select case when n - 1 = p_skip then 0 when n = 2 then (rules->'fcWeights'->>(lv - 1))::integer else v::integer end
          from jsonb_array_elements_text(rules->'slotWeights') with ordinality x(v, n) order by n);
      end if;
      k := public.fco_tcdc_pick(w);
      it := data->'ring'->(lv - 1)->k;
      gain := (it->>'points')::integer;
      shots := shots || jsonb_build_array(jsonb_build_object('lv', lv, 'slot', k, 'points', gain, 'reward', it->'reward'));
    end if;
    pts := pts + gain;
  end loop;
  return jsonb_build_object('shots', shots, 'points', pts);
end;
$$;
revoke all on function public.fco_tcdc_roll(integer, bigint, integer, jsonb) from public, anon, authenticated;

-- Kiểm tra: phải ra true.
select pg_get_functiondef('public.fco_tcdc_roll(integer, bigint, integer, jsonb)'::regprocedure) like '%mini := false; sp := false;%' as mot_giai_moi_lan;
