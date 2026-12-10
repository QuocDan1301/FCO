begin;

-- Người nạp tới 23:59 ngày 10/12/2026 vẫn nhận quà mốc + FC mốc khuyến mãi (người dùng 2026-12-11: "người nạp vào lúc 23h59p ngày 10/12 vẫn nhận
-- được quà và fc mốc").
--   · Hai sự kiện nạp tích luỹ (kind 'fc' — FC khuyến mãi theo mốc, fco_topup_auto_award; kind 'gift' — quà mốc, fco_topup_gift_award) chỉ tự cộng
--     khi sự kiện CÒN CHẠY (fco_topup_event_now / fco_topup_gift_event_now, không có hạn nhận từ 202611200008). Đơn tạo lúc 23:59 nhưng admin duyệt
--     sau giờ kết thúc → FC gốc vẫn vào ví nhưng không được tự cộng mốc; đơn tạo sau giờ kết thúc (vd. sự kiện kết thúc 23:59:00) không được tính.
--   · File này, với mỗi sự kiện kind 'fc' / 'gift' kết thúc trong khoảng 23:00 10/12 → 00:00 11/12 (giờ Việt Nam):
--       1. dời giờ kết thúc tới 00:00 11/12 (không chồng lên sự kiện cùng loại bắt đầu sau đó) → mọi đơn TẠO trước 00:00 11/12 đều được tính
--          (tổng nạp theo giờ tạo đơn, fco_topup_event_vnd — duyệt muộn vẫn tính);
--       2. trao bù mốc FC khuyến mãi + quà mốc đã đạt (mọi vòng) cho mọi người có nạp trong đợt — như fco_topup_auto_award / fco_topup_gift_award
--          nhưng cho đúng sự kiện đó (đã kết thúc). Mốc đã nhận không trao lại (sổ nhận fco_topup_tier_claims / fco_topup_gift_claims).
--   · Đơn 23:59 CHƯA duyệt: duyệt xong rồi chạy lại file này (chạy lại được, chỉ trao mốc còn thiếu).
--   · Mốc / quà theo bảng mốc HIỆN TẠI (fco_topup_tiers, fco_topup_gift_tiers) — nếu đã sửa bảng mốc cho đợt mới thì trao theo bảng mới.
--   · Không đụng sự kiện đang chạy / kết thúc lúc khác, sự kiện Tạo thẻ (không có giờ kết thúc), Top Đặc Huấn (tính theo giờ nạp, chặng 1–10 / 11–21).
do $$
declare cutoff constant timestamptz := '2026-12-11 00:00'::timestamp at time zone 'Asia/Ho_Chi_Minh';
  window_from constant timestamptz := '2026-12-10 23:00'::timestamp at time zone 'Asia/Ho_Chi_Minh';
  e public.fco_topup_events; next_start timestamptz; new_end timestamptz; u uuid; x record; total bigint; cyc bigint;
  fc_n integer := 0; gift_n integer := 0; users integer := 0; found_any boolean := false;
begin
  for e in select * from public.fco_topup_events t
      where t.kind in ('fc', 'gift') and t.ends_at >= window_from and t.ends_at <= cutoff and t.starts_at < cutoff
      order by t.id for update loop
    found_any := true;
    select min(t.starts_at) into next_start from public.fco_topup_events t where t.kind = e.kind and t.id <> e.id and t.starts_at >= e.ends_at;
    new_end := least(cutoff, coalesce(next_start, cutoff));
    if new_end > e.ends_at then
      update public.fco_topup_events set ends_at = new_end where id = e.id;
      raise notice 'Sự kiện % "%" (%): kết thúc % → %', e.id, e.title, e.kind, e.ends_at, new_end;
      e.ends_at := new_end;
    end if;
    if e.kind = 'fc' then cyc := public.fco_topup_fc_cycle(); else cyc := public.fco_topup_gift_cycle(); end if;
    if cyc is null then raise notice 'Sự kiện % (%): chưa có bảng mốc, bỏ qua', e.id, e.kind; continue; end if;
    for u in select distinct l.user_id from public.fco_fc_ledger l left join public.fco_topup_orders o on o.code = l.detail->>'order'
        where l.reason = 'admin' and coalesce(o.created_at, l.created_at) >= e.starts_at and coalesce(o.created_at, l.created_at) < e.ends_at loop
      perform public.fco_wallet_lock(u);
      total := public.fco_topup_event_vnd(u, e);
      if e.kind = 'fc' then
        for x in select g.r, t.min_vnd, t.bonus_fc from generate_series(0, public.fco_topup_gift_last_round(total, cyc)) g(r) cross join public.fco_topup_tiers t
            where g.r * cyc + t.min_vnd <= total
              and not exists (select 1 from public.fco_topup_tier_claims c where c.user_id = u and c.event_id = e.id and c.round = g.r and c.min_vnd = t.min_vnd)
            order by g.r, t.min_vnd loop
          if public.fco_topup_fc_grant(u, e, x.r, x.min_vnd, x.bonus_fc, true) then fc_n := fc_n + 1; end if;
        end loop;
      else
        for x in select g.r, t.min_vnd, t.rewards from generate_series(0, public.fco_topup_gift_last_round(total, cyc)) g(r) cross join public.fco_topup_gift_tiers t
            where g.r * cyc + t.min_vnd <= total
              and not exists (select 1 from public.fco_topup_gift_claims c where c.user_id = u and c.event_id = e.id and c.round = g.r and c.min_vnd = t.min_vnd)
            order by g.r, t.min_vnd loop
          if public.fco_topup_gift_grant(u, e, x.r, x.min_vnd, x.rewards, true) then gift_n := gift_n + 1; end if;
        end loop;
      end if;
      users := users + 1;
    end loop;
  end loop;
  if not found_any then raise notice 'Không có sự kiện nạp (fc / gift) nào kết thúc trong 23:00 10/12 → 00:00 11/12 — không làm gì'; end if;
  raise notice 'Trao bù: % lượt người (theo từng sự kiện), % mốc FC khuyến mãi, % mốc quà', users, fc_n, gift_n;
end $$;

commit;
