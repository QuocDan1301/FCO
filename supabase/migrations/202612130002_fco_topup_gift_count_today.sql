begin;

-- Mọi lần nạp NGÀY 13/12/2026 đều tính vào sự kiện QUÀ MỐC nạp tích luỹ đang chạy (người dùng 2026-12-13: "Các lệnh nạp hôm nay đều tính vào quà
-- tích lũy" → "mốc quà thôi": KHÔNG đụng sự kiện khuyến mãi FC).
--   · Sự kiện quà mốc (kind 'gift', fco_topup_gift_award) chỉ tính lần nạp có giờ tạo đơn trong khung giờ sự kiện, và chỉ tự trao lúc sổ cái ghi FC nạp
--     (trigger fco_topup_ledger_award). Nạp trước khi sự kiện được tạo / trước giờ bắt đầu thì không được trao.
--   · File này: (1) lùi giờ BẮT ĐẦU của sự kiện quà mốc đang chạy về 00:00 13/12/2026 giờ Việt Nam nếu đang muộn hơn — không lùi quá giờ kết thúc
--     của sự kiện quà trước đó; (2) trao bù ngay mọi mốc quà đã đạt cho người có nạp (sổ cái 'admin') từ 00:00 hôm đó. Mốc đã nhận không trao lại.
--   · Như 202612070004_fco_topup_count_today.sql nhưng chỉ phần quà mốc. Chạy lại được (đơn duyệt sau khi chạy file thì chạy lại để bù).
do $$
declare day_start timestamptz := '2026-12-13 00:00'::timestamp at time zone 'Asia/Ho_Chi_Minh';
  e public.fco_topup_events; prev timestamptz; new_start timestamptz; u uuid; gift_n integer := 0; users integer := 0;
begin
  for e in select * from public.fco_topup_events x
      where x.kind = 'gift' and x.starts_at > day_start and x.starts_at <= now() and now() < x.ends_at
      order by x.id for update loop
    select max(x.ends_at) into prev from public.fco_topup_events x where x.kind = 'gift' and x.id <> e.id and x.ends_at <= e.starts_at;
    new_start := greatest(day_start, coalesce(prev, day_start));
    if new_start < e.starts_at then
      update public.fco_topup_events set starts_at = new_start where id = e.id;
      raise notice 'Sự kiện quà % "%": bắt đầu % → %', e.id, e.title, e.starts_at, new_start;
    end if;
  end loop;
  for u in select distinct l.user_id from public.fco_fc_ledger l where l.reason = 'admin' and l.created_at >= day_start loop
    perform public.fco_wallet_lock(u);
    gift_n := gift_n + public.fco_topup_gift_award(u);
    users := users + 1;
  end loop;
  raise notice 'Trao bù quà mốc: % người nạp từ 00:00 13/12, % mốc quà', users, gift_n;
end $$;

commit;