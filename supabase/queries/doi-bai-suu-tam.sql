-- TRA CỨU, CHỈ ĐỌC (không phải migration, không sửa dữ liệu): lịch sử đổi bài Sổ sưu tầm + dấu hiệu cần xem.
-- Chạy trong Supabase → SQL Editor, dự án của bản người chơi, sau khi đã có 202612270012_fco_album_trade_confirm.sql.
-- Mỗi dòng một giao dịch đã đủ 2 bên xác nhận, mới nhất trước, 500 dòng gần nhất.
-- "cần xem" chỉ là gợi ý: "chung thiết bị" = hai tài khoản từng dùng chung một máy (có thể là người nhà);
-- "đổi với nhau N lần / 7 ngày" hiện khi từ 5 lần. Danh sách có tên đăng nhập / Gmail: chỉ dùng nội bộ.
with g as (
  select l.*, (select count(*) from public.fco_album_trade_log x where x.at > l.at - interval '7 days' and x.at <= l.at
      and least(x.owner, x.sender) = least(l.owner, l.sender) and greatest(x.owner, x.sender) = greatest(l.owner, l.sender)) as lan,
    exists (select 1 from public.fco_devices a join public.fco_devices b on b.device = a.device where a.user_id = l.owner and b.user_id = l.sender and a.device <> '') as chung
  from (select * from public.fco_album_trade_log order by id desc limit 500) l
)
select g.id as "mã", to_char(g.at at time zone 'Asia/Ho_Chi_Minh', 'DD/MM/YYYY HH24:MI') as "lúc",
  coalesce((select public.fco_public_name(u.id) || ' (' || public.fco_login_name(u.email) || ')' from auth.users u where u.id = g.owner), 'đã xoá tài khoản') as "chủ tin",
  (select string_agg(a.name || ' [' || (array['Common', 'Uncommon', 'Rare', 'Epic', 'Legendary', 'Secret'])[a.rarity] || ']', ', ' order by a.rarity desc, a.id) from public.fco_album_cards a where a.id = any(g.owner_gave)) as "chủ tin đưa",
  coalesce((select public.fco_public_name(u.id) || ' (' || public.fco_login_name(u.email) || ')' from auth.users u where u.id = g.sender), 'đã xoá tài khoản') as "người gửi đề nghị",
  (select string_agg(a.name || ' [' || (array['Common', 'Uncommon', 'Rare', 'Epic', 'Legendary', 'Secret'])[a.rarity] || ']', ', ' order by a.rarity desc, a.id) from public.fco_album_cards a where a.id = any(g.sender_gave)) as "người gửi đưa",
  concat_ws(' · ', case when g.chung then 'chung thiết bị' end, case when g.lan >= 5 then 'đổi với nhau ' || g.lan || ' lần / 7 ngày' end) as "cần xem"
from g order by g.id desc;
