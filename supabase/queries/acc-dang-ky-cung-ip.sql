-- CHỈ ĐỌC, không sửa gì. Các tài khoản đăng ký trên cùng một IP.
-- IP lấy từ lần đầu tài khoản vào game (bảng fco_devices). Tài khoản tạo trước 11/11/2026 chưa có số liệu lúc đăng ký:
-- cột ip_luc_dang_ky ghi "không chắc" nếu lần đầu thấy IP cách lúc đăng ký hơn 1 ngày.
-- Không tính tài khoản admin. IPv6 gộp theo 4 cụm đầu (một nhà mạng cấp cả dải đó cho một nhà / một máy).
-- Cùng IP CHƯA chắc là một người (chung wifi, 4G, tiệm net). Xem thêm cột cung_thiet_bi: lớn hơn 1 là dùng chung cả máy.
-- Muốn chỉ xem nhóm từ 3 tài khoản trở lên: sửa số 2 ở dòng "so_acc >= 2" thành 3.
with lan_dau as (
  select distinct on (d.user_id) d.user_id, d.device, d.first_seen,
    case when d.ip ~ '^[0-9a-fA-F:]*:[0-9a-fA-F:]*$' then host(network(set_masklen(d.ip::inet, 64))) || '/64' else d.ip end as ip
  from public.fco_devices d where d.ip <> '' and not exists (select 1 from public.fco_admins a where a.user_id = d.user_id) order by d.user_id, d.first_seen
), nhom as (
  select l.*, count(*) over (partition by l.ip) as so_acc, count(*) over (partition by l.ip, l.device) as cung_thiet_bi from lan_dau l
)
select n.ip, n.so_acc, n.cung_thiet_bi, public.fco_public_name(n.user_id) as ten_hlv, u.email as gmail,
  to_char(u.created_at at time zone 'Asia/Ho_Chi_Minh', 'DD/MM/YYYY HH24:MI') as dang_ky_luc,
  case when n.first_seen - u.created_at < interval '1 day' then 'đúng lúc đăng ký' else 'không chắc' end as ip_luc_dang_ky,
  (select to_char(max(d.last_seen) at time zone 'Asia/Ho_Chi_Minh', 'DD/MM/YYYY HH24:MI') from public.fco_devices d where d.user_id = n.user_id) as choi_gan_nhat,
  coalesce((select sum(g.delta) from public.fco_fc_ledger g where g.user_id = n.user_id and g.reason = 'admin'), 0) as fc_da_nap,
  coalesce(u.banned_until > now(), false) as dang_khoa
from nhom n join auth.users u on u.id = n.user_id
where n.so_acc >= 2
order by n.so_acc desc, n.ip, n.device, u.created_at;
