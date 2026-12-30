begin;

-- Sổ sưu tầm: mỗi người đổi bài tối đa 5 lần một ngày (người dùng 2026-12-30: "Giới hạn 5 lần trade mỗi ngày"; trước 10).
-- Chạy SAU 202612270012_fco_album_trade_confirm.sql. Chạy lại được. Chạy lại 202612270011 / 202612270012 thì chạy lại file này.
-- Mỗi lần đổi thành công tính 1 lần cho cả hai bên. Ai hôm nay đã đổi từ 5 lần trở lên thì chờ sang ngày mai.
-- Đổi số khác: sửa số 5 bên dưới rồi chạy lại.

do $$ begin
  if not exists (select 1 from public.fco_album_config where id = 1 and rules->'trade' ? 'daily' and rules->'trade' ? 'offers') then
    raise exception 'Chưa có luật đổi bài của Sổ sưu tầm: chạy 202612270012_fco_album_trade_confirm.sql trước.';
  end if;
end $$;

update public.fco_album_config set rules = jsonb_set(rules, '{trade,daily}', '5') where id = 1;

commit;
