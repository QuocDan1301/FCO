-- CHỈ ĐỌC, không sửa gì. Các tài khoản đã mở pack Sổ sưu tầm ra lá Secret, lần mở mới nhất ở trên.
-- Mỗi dòng là một lá Secret trong một lần mở. Chỉ tính lá mở từ pack, không tính lá có được nhờ đổi bài.
-- dang_giu = 0: đã mở ra nhưng hiện không còn giữ lá đó. Tài khoản admin có ghi ở cột la_admin.
-- Danh sách có Gmail của người chơi và tên lá Secret: chỉ dùng nội bộ.
select public.fco_public_name(l.user_id) as ten_hlv, u.email as gmail, c.name as la_secret, count(*) as so_la,
  to_char(l.at at time zone 'Asia/Ho_Chi_Minh', 'HH24:MI DD/MM/YYYY') as mo_luc, l.packs as so_pack_lan_do,
  coalesce(p.opened, 0) as tong_pack_da_mo, coalesce(o.n, 0) as dang_giu,
  coalesce((select sum(g.delta) from public.fco_fc_ledger g where g.user_id = l.user_id and g.reason = 'admin'), 0) as fc_da_nap,
  exists (select 1 from public.fco_admins a where a.user_id = l.user_id) as la_admin
from public.fco_album_log l
cross join lateral unnest(l.cards) as x(card_id)
join public.fco_album_cards c on c.id = x.card_id and c.rarity = 6
join auth.users u on u.id = l.user_id
left join public.fco_album_players p on p.user_id = l.user_id
left join public.fco_album_owned o on o.user_id = l.user_id and o.card_id = c.id
group by l.id, l.user_id, l.at, l.packs, u.email, c.id, c.name, p.opened, o.n
order by l.at desc, l.id desc, c.id;
