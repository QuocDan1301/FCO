begin;

-- Mọi đơn nạp NGÀY 07/12/2026 đều tính vào cả hai sự kiện nạp tích luỹ đang chạy (người dùng 2026-12-07: "Các đơn nạp ngày hôm nay đều tính
-- vào quà tích lũy mà nạp tích lũy").
--   · Hai sự kiện (khuyến mãi FC kind 'fc' — fco_topup_auto_award; quà mốc kind 'gift' — fco_topup_gift_award) chỉ tính lần nạp có giờ tạo đơn
--     trong khung giờ sự kiện (fco_topup_event_vnd). Sự kiện tạo giữa ngày thì đơn buổi sáng bị bỏ ngoài.
--   · File này lùi giờ BẮT ĐẦU của sự kiện đang chạy (mỗi loại) về 00:00 07/12/2026 giờ Việt Nam — không lùi quá giờ kết thúc của sự kiện cùng
--     loại trước đó (tránh một lần nạp tính cho hai đợt) — rồi trao bù ngay mốc FC khuyến mãi + quà mốc đã đạt cho mọi người có nạp từ 00:00 hôm đó.
--     Mốc đã nhận không trao lại (sổ nhận như cũ). Sự kiện chưa bắt đầu / đã kết thúc không đổi.
--   · Chạy lại được (lần sau không còn gì để lùi, trao bù chỉ trao mốc còn thiếu). Chạy SAU 202612070003_fco_pk_cup.sql.
do $$
declare day_start timestamptz := '2026-12-07 00:00'::timestamp at time zone 'Asia/Ho_Chi_Minh';
  e public.fco_topup_events; prev timestamptz; new_start timestamptz; u uuid; fc_n integer := 0; gift_n integer := 0; users integer := 0;
begin
  for e in select * from public.fco_topup_events x
      where x.kind in ('fc', 'gift') and x.starts_at > day_start and x.starts_at <= now() and now() < x.ends_at
      order by x.id for update loop
    select max(x.ends_at) into prev from public.fco_topup_events x where x.kind = e.kind and x.id <> e.id and x.ends_at <= e.starts_at;
    new_start := greatest(day_start, coalesce(prev, day_start));
    if new_start < e.starts_at then
      update public.fco_topup_events set starts_at = new_start where id = e.id;
      raise notice 'Sự kiện % "%" (%): bắt đầu % → %', e.id, e.title, e.kind, e.starts_at, new_start;
    end if;
  end loop;
  for u in select distinct l.user_id from public.fco_fc_ledger l where l.reason = 'admin' and l.created_at >= day_start loop
    perform public.fco_wallet_lock(u);
    fc_n := fc_n + public.fco_topup_auto_award(u);
    gift_n := gift_n + public.fco_topup_gift_award(u);
    users := users + 1;
  end loop;
  raise notice 'Trao bù: % người nạp hôm nay, % mốc FC khuyến mãi, % mốc quà', users, fc_n, gift_n;
end $$;

commit;
