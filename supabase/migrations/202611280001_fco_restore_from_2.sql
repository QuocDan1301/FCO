-- Khôi phục cấp thẻ từ +2 (người dùng 2026-11-28: "Khôi phục cấp thẻ từ +2"; trước từ +5).
--   · Mốc áp dụng đọc từ bộ dữ liệu (rules.restoreMin = RESTORE_MIN_LEVEL, src/game.ts) → đổi ở game rồi admin Đồng bộ dữ liệu.
--   · Nhưng fco_inv_upgrade còn dùng restoreMin làm MỨC GIỮ khi bản sao thấp hơn thẻ chính từ 2 cấp (trước = +5). Hạ restoreMin xuống 2 sẽ
--     làm thẻ cao chỉ được giữ +2 → tách riêng: mức giữ = least(5, cấp thẻ chính) (khớp RESTORE_LOW_FLOOR / restore.ts).
--   Sửa thẳng bản đang chạy của fco_inv_upgrade (giữ mọi thay đổi trước: hệ số đập riêng 202611180018…). Chạy lại được.
begin;

do $$
declare def text;
begin
  def := pg_get_functiondef('public.fco_inv_upgrade(text, text, text[], integer)'::regprocedure);
  if position('least(5, t_level)' in def) > 0 then raise notice 'Đã sửa từ trước'; return; end if;
  if position('keep := greatest(keep, (rules->>''restoreMin'')::integer)' in def) = 0 then
    raise exception 'fco_inv_upgrade đang chạy khác bản mong đợi (không thấy mức giữ theo restoreMin), không sửa được';
  end if;
  execute replace(def, 'keep := greatest(keep, (rules->>''restoreMin'')::integer)', 'keep := greatest(keep, least(5, t_level))');
end $$;

commit; 