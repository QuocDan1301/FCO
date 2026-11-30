-- Khôi phục về đúng cấp của phôi bản sao (người dùng 2026-11-29: "đập thẻ 4 lên 5 mà dùng thẻ phôi 3 để bảo vệ thì khi rớt thẻ sẽ lên lại 3 chứ ko phải 4").
--   · Phôi bản sao (cùng cầu thủ, cùng mùa) bằng / cao hơn cấp thẻ chính: vẫn giữ nguyên cấp thẻ chính (100%).
--   · Phôi bản sao thấp hơn (85% / 50% / 20% như cũ): khôi phục thì thẻ lên lại đúng cấp của phôi
--     (trước: thấp hơn 1 cấp giữ nguyên cấp thẻ chính; thấp hơn từ 2 cấp giữ least(5, cấp thẻ) hoặc restoreMin nếu chưa chạy 202611280001).
--   · Nhiều phôi: lấy mức cao nhất trong các phôi có đóng góp; mức giữ không cao hơn mức rớt thì coi như rớt thường (như cũ).
--   Sửa thẳng bản đang chạy của fco_inv_upgrade (giữ hệ số đập riêng 202611180018…), khớp src/restore.ts. Chạy lại được.
begin;

do $$
declare def text; old_low text;
begin
  def := pg_get_functiondef('public.fco_inv_upgrade(text, text, text[], integer)'::regprocedure);
  if position('keep := greatest(keep, (mat->>''level'')::integer)' in def) > 0 then raise notice 'Đã sửa từ trước'; return; end if;
  if position('= t_level - 1 then power := power + .85; keep := greatest(keep, t_level);' in def) = 0 then
    raise exception 'fco_inv_upgrade đang chạy khác bản mong đợi (không thấy dòng phôi thấp hơn 1 cấp), không sửa được';
  end if;
  old_low := case when position('keep := greatest(keep, least(5, t_level)); end if;' in def) > 0 then 'keep := greatest(keep, least(5, t_level)); end if;'
                  else 'keep := greatest(keep, (rules->>''restoreMin'')::integer); end if;' end;
  if position(old_low in def) = 0 then
    raise exception 'fco_inv_upgrade đang chạy khác bản mong đợi (không thấy mức giữ của phôi thấp), không sửa được';
  end if;
  def := replace(def, '= t_level - 1 then power := power + .85; keep := greatest(keep, t_level);', '= t_level - 1 then power := power + .85; keep := greatest(keep, (mat->>''level'')::integer);');
  def := replace(def, old_low, 'keep := greatest(keep, (mat->>''level'')::integer); end if;');
  execute def;
end $$;

commit;
