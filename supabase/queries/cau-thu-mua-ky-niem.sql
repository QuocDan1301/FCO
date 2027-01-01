-- Danh sách cầu thủ HLV đã gửi cho mùa kỷ niệm TFC VIP. CHỈ ĐỌC, không sửa gì. Chạy ở Supabase → SQL Editor.
-- Gộp các lượt gửi trùng tên (không phân biệt hoa / thường), cầu thủ được nhiều HLV gửi nhất xếp trên.
-- Cùng một người mà viết khác nhau (ví dụ "Messi" và "L. Messi") vẫn là hai dòng.
select row_number() over (order by count(*) desc, min(n.sent_at)) as "STT",
  (array_agg(n.name order by n.sent_at))[1] as "Cầu thủ",
  count(*) as "Số HLV gửi",
  string_agg(coalesce(d.name, nullif(btrim(u.raw_user_meta_data->>'display_name'), ''), '(chưa đặt tên)'), ', ' order by n.sent_at) as "HLV gửi",
  to_char(min(n.sent_at) at time zone 'Asia/Ho_Chi_Minh', 'DD/MM/YYYY HH24:MI') as "Gửi lần đầu"
from public.fco_anniv_names n
join auth.users u on u.id = n.user_id
left join public.fco_display_names d on d.user_id = n.user_id
group by n.name_key
order by count(*) desc, min(n.sent_at);
