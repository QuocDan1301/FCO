-- GLXH 2.0: chỉ ghép với người chơi hơn mình TỐI ĐA 3 OVR; không có ai phù hợp thì gặp đội máy (người dùng 2026-12-27 đồng ý).
-- Lý do: luật cũ cho gặp đội hơn tới 10 OVR ngay lượt ghép đầu, lượt hai không giới hạn; số thật 7 ngày: GLXH 2.0 thua 42,8%, GLXH thua 38,8%.
--   · Đối thủ yếu hơn vẫn ghép như cũ. GLXH thường KHÔNG đổi. Tỉ lệ thắng thua theo OVR (202612250007) KHÔNG đổi.
--   · OVR đối thủ tính lại từ kho thẻ thật lúc ghép, không tin số đã lưu; số đã lưu chỉ dùng để khỏi xét các đội chắc chắn quá mạnh.
-- Cần 202612240003_fco_ranked_weekly.sql trước. Chạy lại được. Có hiệu lực với trận bắt đầu sau khi chạy, không cần Đồng bộ dữ liệu.
-- Nếu sau này chạy lại 202612200003 thì chạy lại 202612230007, 202612240003, 202612240022, 202612250007 rồi tới file này.
begin;

do $patch$
declare
  def text := pg_get_functiondef('public.fco_ranked_play(jsonb)'::regprocedure);
  pair text[];
  changes constant text[][] := array[
    ['order by abs(r.points - me.points) + 10 * abs(', $v$and (v_board <> 'weekly' or coalesce(r.team_ovr, my_ovr) <= my_ovr + 3)
        order by abs(r.points - me.points) + 10 * abs($v$],
    [$v$continue when pass = 1 and abs((ev->>'ovr')::integer - my_ovr) > 10;$v$, $v$continue when pass = 1 and abs((ev->>'ovr')::integer - my_ovr) > 10;
      continue when v_board = 'weekly' and (ev->>'ovr')::integer > my_ovr + 3;  -- 202612270022: GLXH 2.0 tối đa hơn 3 OVR$v$]
  ];
begin
  if strpos(def, '202612270022') > 0 then return; end if;
  if strpos(def, 'v_board') = 0 then raise exception 'Chạy 202612240003_fco_ranked_weekly.sql trước.'; end if;
  foreach pair slice 1 in array changes loop
    if length(def) - length(replace(def, pair[1], '')) <> length(pair[1]) then
      raise exception 'fco_ranked_play khác bản mong đợi, chưa đổi gì. Tìm: %', pair[1];
    end if;
    def := replace(def, pair[1], pair[2]);
  end loop;
  execute def;
end $patch$;

commit;

-- Kết quả (chỉ đọc): phải ra "true".
select strpos(pg_get_functiondef('public.fco_ranked_play(jsonb)'::regprocedure), '202612270022') > 0 as "GLXH 2.0 đã giới hạn hơn tối đa 3 OVR";
