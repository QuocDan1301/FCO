-- CHỈ ĐỌC, không sửa gì. Chạy sau 202612310002_fco_mycard_rounds.sql. Vì sao một tài khoản nạp mà mốc OVR ở sự kiện Tạo thẻ cầu thủ không tăng?
-- Thay EMAIL_NGUOI_CHOI ở dòng dưới bằng Gmail của người chơi rồi bấm Run. Dòng đầu là kết luận, các dòng sau là từng lần nạp (mới trước).
with cfg as (select 'EMAIL_NGUOI_CHOI'::text as gmail),
u as (select a.id, a.created_at from cfg c join auth.users a on lower(a.email) = lower(trim(c.gmail))),
ev as (select e.starts_at, e.ends_at, r.reset_at, greatest(e.starts_at, coalesce(r.reset_at, e.starts_at)) as from_at,
    case when r.card_at >= e.starts_at then r.used_fc else 0 end as used_fc
  from public.fco_mycard_event e left join u on true left join public.fco_mycard_resets r on r.user_id = u.id where e.id = 1),
led as (
  select l.id, l.created_at as at, l.delta, l.reason, coalesce(l.detail->>'note', '') as note,
    l.reason = 'admin' and l.created_at >= ev.from_at and (ev.ends_at is null or l.created_at < ev.ends_at) as counted,
    case when l.reason = 'topup_bonus' then 'KHÔNG: FC khuyến mãi'
      when l.reason = 'admin_gift' then 'KHÔNG: ghi là Tặng FC, không phải nạp'
      when l.reason = 'admin_deduct' then 'KHÔNG: admin trừ FC'
      when l.reason <> 'admin' then 'KHÔNG: lý do ' || l.reason
      when l.created_at < ev.starts_at then 'KHÔNG: trước khi đợt bắt đầu'
      when ev.ends_at is not null and l.created_at >= ev.ends_at then 'KHÔNG: sau khi đợt kết thúc'
      when l.created_at < ev.from_at then 'KHÔNG: trước lần admin bấm Đã tạo thẻ, đã dùng cho thẻ cũ'
      else 'CÓ' end as why
  from u join public.fco_fc_ledger l on l.user_id = u.id cross join ev
  where l.reason in ('admin', 'admin_old', 'admin_gift', 'admin_deduct', 'topup_bonus')),
s as (select u.id, public.fco_mycard_fc(u.id) as fc, public.fco_mycard_max_ovr(public.fco_mycard_fc(u.id)) as top, public.fco_is_sub(u.id) as sub,
    greatest(0, coalesce((select sum(delta) from led where led.counted), 0) - coalesce((select used_fc from ev), 0)) as expect,
    coalesce((select used_fc from ev), 0) as used_fc,
    coalesce((select sum(delta) from led, ev where led.reason = 'admin' and led.at >= ev.starts_at and led.at < ev.from_at), 0) as before_reset,
    coalesce((select sum(delta) from led, ev where led.reason = 'admin_gift' and led.at >= ev.from_at), 0) as gift,
    (select count(*) from public.fco_topup_orders o where o.user_id = u.id and o.status in ('pending', 'paid')) as waiting,
    (select count(*) from public.fco_bp_topups b, ev where b.user_id = u.id and b.created_at >= ev.from_at) as bp
  from u),
rows as (
  select 0 as nhom, null::timestamptz as at, 'KẾT LUẬN' as viec, null::bigint as fc, '' as tinh,
    case when not exists (select 1 from u) then 'Không có tài khoản nào dùng Gmail này: người chơi nhập nhầm hoặc nạp ở tài khoản khác'
    else (select 'Đang tính ' || s.fc || ' FC → ' || case when s.fc >= 40000 then (s.fc / 40000) || ' vé OVR 136 + vòng mới ' || (s.fc % 40000) || ' FC' || coalesce(' (vé OVR ' || public.fco_mycard_max_ovr(s.fc % 40000) || ')', '') else coalesce('vé OVR ' || s.top, 'chưa có vé') end
        || ', còn thiếu ' || (10000 - s.fc % 10000) || ' FC để lên mốc kế (mỗi mốc 10.000 FC)'
        || case when s.used_fc > 0 then ' · đã trừ ' || s.used_fc || ' FC cho thẻ đã tạo' else '' end
        || case when s.expect <> s.fc then ' · LỆCH: sổ cái ra ' || s.expect || ' FC, hàm trên máy chủ là bản cũ, cần chạy 202612310002_fco_mycard_rounds.sql' else '' end
        || case when s.before_reset > 0 then ' · ' || s.before_reset || ' FC nạp trước lần bấm Đã tạo thẻ nên không tính' else '' end
        || case when s.gift > 0 then ' · ' || s.gift || ' FC bị ghi là Tặng nên không tính' else '' end
        || case when s.waiting > 0 then ' · còn ' || s.waiting || ' đơn nạp chưa duyệt' else '' end
        || case when s.bp > 0 then ' · có ' || s.bp || ' lần nạp BP (nạp BP không tính mốc)' else '' end
        || case when s.sub then ' · đây là acc phụ' else '' end from s) end as ghi_chu
  union all select 1, ev.from_at, 'Bắt đầu tính nạp từ', null, '', case when ev.reset_at is not null and ev.reset_at > ev.starts_at then 'lần admin bấm Đã tạo thẻ gần nhất' else 'đầu đợt' end
    || coalesce(' · đợt kết thúc ' || to_char(ev.ends_at at time zone 'Asia/Ho_Chi_Minh', 'HH24:MI DD/MM/YYYY'), '') from ev where exists (select 1 from u)
  union all select 2, m.used_at, 'Admin bấm Đã tạo thẻ', null, '', case m.kind when 'normal' then 'vé tạo thẻ' else 'vé vạn năng' end || coalesce(' · OVR ' || m.ovr, '') || case when m.note <> '' then ' · ' || m.note else '' end
    from u join public.fco_mycard_uses m on m.user_id = u.id
  union all select 3, led.at, case when led.delta < 0 then 'Trừ FC' else 'Cộng FC' end, led.delta, led.why, led.note from led
  union all select 4, o.created_at, 'Đơn nạp ' || o.code, o.base_fc, case o.status when 'approved' then 'đã duyệt' when 'rejected' then 'KHÔNG: từ chối' when 'cancelled' then 'KHÔNG: đã huỷ' else 'KHÔNG: chưa duyệt' end,
    o.vnd || 'đ' || coalesce(' · xử lý ' || to_char(o.decided_at at time zone 'Asia/Ho_Chi_Minh', 'HH24:MI DD/MM'), '') from u join public.fco_topup_orders o on o.user_id = u.id
  union all select 5, b.created_at, 'Nạp BP', null, 'KHÔNG: nạp BP', b.vnd || 'đ' from u join public.fco_bp_topups b on b.user_id = u.id)
select viec as "việc", to_char(at at time zone 'Asia/Ho_Chi_Minh', 'HH24:MI DD/MM/YYYY') as "lúc (giờ VN)", fc as "FC", tinh as "tính vào mốc?", ghi_chu as "ghi chú"
from rows order by nhom, at desc nulls first limit 200;
