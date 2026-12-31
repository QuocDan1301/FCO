-- TRA CỨU, CHỈ ĐỌC (không phải migration, không sửa dữ liệu): ai từng nạp quá 40.000 FC mà phần dư bị mất khi admin bấm "Đã tạo thẻ" trước 202612310002_fco_mycard_rounds.sql.
-- Chạy trong Supabase → SQL Editor, dự án của bản người chơi. Chỉ dò được lần bấm gần nhất của mỗi người (máy chủ không giữ mốc của các lần trước đó).
-- Danh sách có Gmail của người chơi: chỉ dùng nội bộ.
select u.email as "Gmail", x.nap as "FC đã nạp khi tạo thẻ", x.nap - 40000 as "FC dư đã mất", m.ovr as "OVR thẻ đã tạo", m.note as "ghi chú",
  to_char(r.reset_at at time zone 'Asia/Ho_Chi_Minh', 'HH24:MI DD/MM/YYYY') as "lúc bấm Đã tạo thẻ (giờ VN)"
from public.fco_mycard_resets r
join public.fco_mycard_uses m on m.user_id = r.user_id and m.kind = 'normal' and m.used_at = r.reset_at
join public.fco_mycard_event e on e.id = 1 and r.reset_at >= e.starts_at
join auth.users u on u.id = r.user_id
cross join lateral (select coalesce(sum(l.delta), 0)::bigint as nap from public.fco_fc_ledger l
  where l.user_id = r.user_id and l.reason = 'admin' and l.created_at >= greatest(e.starts_at, coalesce(r.prev_reset_at, e.starts_at)) and l.created_at < r.reset_at) x
where x.nap > 40000
order by x.nap desc;
