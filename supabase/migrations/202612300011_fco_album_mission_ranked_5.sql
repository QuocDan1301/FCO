-- SỔ SƯU TẦM · nhiệm vụ treo GLXH (người dùng 2026-12-30): vẫn 10 trận nhận 1 pack, tối đa 10 → 5 pack mỗi ngày.
-- Chạy sau 202612300009_fco_album_mission_ranked.sql. Chạy lại được. Pack đã nhận không bị thu lại.
do $$
begin
  update public.fco_album_config set rules = jsonb_set(rules, '{missions}', (select jsonb_agg(case when t.m->>'id' = 'play10' then t.m || '{"max": 5}'::jsonb else t.m end order by t.o)
      from jsonb_array_elements(rules->'missions') with ordinality t(m, o)))
    where id = 1 and rules->'missions' @> '[{"id":"play10"}]'::jsonb;
  if not found then raise exception 'Chạy 202612300009_fco_album_mission_ranked.sql trước.'; end if;
end $$;
