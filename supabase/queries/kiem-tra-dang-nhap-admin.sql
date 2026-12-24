-- AI ĐANG / ĐÃ VÀO TÀI KHOẢN ADMIN (7 ngày gần nhất). CHỈ ĐỌC, không đổi gì. Giờ Việt Nam.
--   1 phiên đang mở: aal1 = chưa nhập mã Google Authenticator, aal2 = đã nhập.   2 mã 2 lớp đã cài.
--   3 thiết bị + IP từng vào tài khoản admin, kèm các tài khoản khác cùng dùng thiết bị đó.   4 lệnh admin đã chạy theo IP.
with a as (
  select u.id, u.email::text as email from public.fco_admins x join auth.users u on u.id = x.user_id
)
select '1 phiên đang mở' as loai, a.email as admin, s.created_at at time zone 'Asia/Ho_Chi_Minh' as tu_luc,
       coalesce(s.refreshed_at at time zone 'UTC', s.updated_at, s.created_at) at time zone 'Asia/Ho_Chi_Minh' as gan_nhat,
       host(s.ip) as ip, concat_ws(' · ', s.aal::text, s.user_agent) as chi_tiet
from auth.sessions s join a on a.id = s.user_id
union all
select '2 mã 2 lớp', a.email, f.created_at at time zone 'Asia/Ho_Chi_Minh', f.updated_at at time zone 'Asia/Ho_Chi_Minh', null, concat_ws(' · ', f.status::text, f.friendly_name)
from auth.mfa_factors f join a on a.id = f.user_id
union all
select '3 thiết bị đã vào', a.email, d.first_seen at time zone 'Asia/Ho_Chi_Minh', d.last_seen at time zone 'Asia/Ho_Chi_Minh', d.ip,
       concat('máy ', left(d.device, 8), coalesce(' · cùng máy với: ' || (select string_agg(distinct u.email::text, ', ') from public.fco_devices o join auth.users u on u.id = o.user_id where o.device = d.device and o.user_id <> d.user_id), ''))
from public.fco_devices d join a on a.id = d.user_id where d.last_seen > now() - interval '7 days'
union all
select '4 lệnh admin', max(g.admin_email), min(g.at) at time zone 'Asia/Ho_Chi_Minh', max(g.at) at time zone 'Asia/Ho_Chi_Minh', g.ip,
       concat(count(*), ' lần · ', string_agg(distinct g.fn, ', '))
from public.fco_admin_audit g where g.at > now() - interval '7 days' group by g.admin_id, g.ip
order by 1, 4 desc;
