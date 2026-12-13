begin;

-- Mọi lần nạp từ 00:00 NGÀY 12/12/2026 (hôm qua) đều tính vào sự kiện QUÀ MỐC nạp tích luỹ đang chạy (người dùng 2026-12-13: "Những tài khoản
-- nạp ngày hôm qua cũng tính vào quà tích lũy"). Như 202612130002_fco_topup_gift_count_today.sql (chỉ quà mốc, KHÔNG đụng sự kiện khuyến mãi FC),
-- lùi thêm một ngày:
--   · (1) lùi giờ BẮT ĐẦU của sự kiện quà mốc đang chạy về 00:00 12/12/2026 giờ Việt Nam — không lùi quá giờ kết thúc của sự kiện quà trước đó
--     (lần nạp đã tính ở sự kiện quà cũ không tính lần hai);
--   · (2) trao bù ngay mọi mốc quà đã đạt cho người có nạp (sổ cái 'admin') từ 00:00 12/12. Mốc đã nhận không trao lại.
-- Chạy lại được (đơn duyệt sau khi chạy file thì chạy lại để bù). Chạy trước hay sau 202612130002 đều được.
-- Cuối file in khung giờ các sự kiện quà mốc gần nhất để soát giờ bắt đầu mới.
do $$
declare day_start timestamptz := '2026-12-12 00:00'::timestamp at time zone 'Asia/Ho_Chi_Minh';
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
  raise notice 'Trao bù quà mốc: % người nạp từ 00:00 12/12, % mốc quà', users, gift_n;
end $$;

commit;

select id, title, kind,
  to_char(starts_at at time zone 'Asia/Ho_Chi_Minh', 'DD/MM HH24:MI') as bat_dau_vn,
  to_char(ends_at at time zone 'Asia/Ho_Chi_Minh', 'DD/MM HH24:MI') as ket_thuc_vn
from public.fco_topup_events where kind = 'gift' order by id desc limit 3;