-- CHỈ ĐỌC, không sửa gì. So tỉ lệ thắng thua thật của GLXH và GLXH 2.0 (mỗi người mỗi chế độ máy chủ chỉ giữ 30 trận gần nhất).
with bots as (select unnest(array['FC Sấm Sét', 'Hoàng Kim United', 'Rồng Xanh FC', 'Thép Đỏ', 'Bão Tố Athletic', 'Sao Bắc Đẩu', 'Lốc Xoáy FC', 'Đại Bàng Vàng',
    'Mũi Tên Bạc', 'Hổ Mang City', 'Ngựa Ô FC', 'Phượng Lửa']) as name),
m as (select x.user_id, x.board, sign(x.goals_for - x.goals_against) as r, x.opponent in (select name from bots) as bot
        from public.fco_ranked_matches x where x.at > now() - interval '7 days'),
b as (select * from (values ('ranked', 'GLXH'), ('weekly', 'GLXH 2.0')) v(board, ten)),
rates as (
  select board, k, count(*) as n, avg((r > 0)::integer) as w, avg((r = 0)::integer) as d, avg((r < 0)::integer) as l
    from m cross join lateral (values ('1. Mọi trận'), (case when bot then '3. Gặp đội máy' else '2. Gặp người thật' end)) v(k) group by board, k),
-- Người đá cả hai chế độ: so chính họ với nhau, không bị lệch vì người mạnh / yếu chọn chế độ khác nhau.
both_boards as (select user_id from m group by user_id having count(*) filter (where board = 'ranked') >= 5 and count(*) filter (where board = 'weekly') >= 5),
same as (select board, '4. Riêng người đá cả hai chế độ (≥ 5 trận mỗi bên)' as k, count(*) as n, avg((r > 0)::integer) as w, avg((r = 0)::integer) as d, avg((r < 0)::integer) as l
    from m where user_id in (select user_id from both_boards) group by board),
ovr as (select board, count(*) as n, round(avg(team_ovr), 1) as tb, percentile_cont(array[.1, .5, .9]) within group (order by team_ovr) as p
    from public.fco_ranked where team_ovr is not null and wins + draws + losses > 0 and updated_at > now() - interval '30 days' group by board)
select k as "Mục", ten as "Chế độ", n as "Số trận / người", kq as "Kết quả" from (
  select x.k, b.ten, x.n, format('thắng %s%% · hoà %s%% · thua %s%%', round(x.w * 100, 1), round(x.d * 100, 1), round(x.l * 100, 1)) as kq
    from (select * from rates union all select * from same) x join b using (board)
  union all
  select '5. OVR đội (người còn trong bảng)', b.ten, o.n, format('trung bình %s · nhóm yếu 10%%: ≤ %s · giữa: %s · nhóm mạnh 10%%: ≥ %s', o.tb, round(o.p[1]), round(o.p[2]), round(o.p[3]))
    from ovr o join b using (board)) z
order by 1, 2;
