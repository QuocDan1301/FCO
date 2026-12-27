-- TRA CỨU, CHỈ ĐỌC (không phải migration, không sửa dữ liệu): ai đã gửi yêu cầu tạo thẻ ở sự kiện "Tạo thẻ cầu thủ của bạn", mới nhất trước.
-- Chạy trong Supabase → SQL Editor, dự án của bản người chơi. Hiện tối đa 200 yêu cầu; muốn chỉ xem yêu cầu chưa làm thì xoá hai dấu gạch ở dòng có chữ "CHƯA LÀM" gần cuối.
-- Chỉ có yêu cầu gửi bằng mẫu trong game (từ 202612250003_fco_mycard_requests.sql), không có yêu cầu nhắn qua Zalo. "Gửi lúc" là lần gửi hoặc sửa gần nhất.
-- "Thẻ đặc biệt đang có" gồm cả thẻ Admin đã tặng mà chưa bấm nhận. Danh sách có Gmail của người chơi: chỉ dùng nội bộ.
with csa(id, ten) as (values
  ('50', 'Chuyên gia vô lê'), ('51', 'Sát thủ băng cắt'), ('52', 'Bậc thầy chạy chỗ'), ('53', 'Cao thủ tắc bóng'), ('54', 'Chuyên gia đeo bám'), ('55', 'Người không phổi'),
  ('56', 'Chặn đà tấn công'), ('57', 'Phản ứng nhanh (GK)'), ('59', 'Nhạc trưởng'), ('60', 'GK áp đảo không chiến'), ('62', 'Chủ Động Cản Phá'), ('63', 'Siêu Bứt Tốc'),
  ('64', 'Bậc thầy không chiến'), ('65', 'Ảo thuật gia'), ('66', 'Dứt điểm 1 chạm'), ('67', 'Siêu đánh chặn'), ('68', 'GK Bắt bài Sút xa')
), mua(id, ten) as (values
  ('origin', 'NO.7'), ('stellar', '26TS'), ('eternal', 'ICON TM'), ('prime', 'INFINITE PRIME'), ('prm', 'PRIME'), ('mdl', 'MEDALIST'), ('amb', 'FC AMBASSADOR'), ('hw23', '23HW'), ('ep24', '24EP'),
  ('hr25', '25HR'), ('up26', '26UP'), ('hr24', '24HR'), ('hr26', '26HR'), ('ts25', '25TS'), ('ty26', '26TY'), ('ucl25', '25UCL'), ('ty26n', '26TY-N'), ('bluelock', 'BL')
), yc as (
  select r.*, to_jsonb(r) as j from public.fco_mycard_requests r
), the_ as (
  select s.user_id, (c->>'playerId')::integer as player_id, coalesce((c->>'level')::integer, 1) as cap, false as cho
    from public.fco_game_saves s cross join lateral jsonb_array_elements(s.data->'cards') c where s.user_id in (select user_id from yc)
  union all
  select g.user_id, (r->>'card')::integer, coalesce((r->>'level')::integer, 1), true
    from public.fco_admin_gifts g
    cross join lateral jsonb_array_elements(case when jsonb_typeof(g.rewards) = 'array' then g.rewards else jsonb_build_array(g.rewards) end) r
   where g.claimed_at is null and jsonb_typeof(r->'card') = 'number' and g.user_id in (select user_id from yc)
), co as (
  select t.user_id, string_agg(k.label || ' +' || t.cap || case when t.cho then ' [chưa nhận]' else '' end, ', ' order by t.player_id, t.cap desc) as cac_the
    from the_ t join public.fco_custom_cards k on k.player_id = t.player_id group by t.user_id
)
select to_char(yc.sent_at at time zone 'Asia/Ho_Chi_Minh', 'HH24:MI DD/MM/YYYY') as "Gửi lúc (giờ VN)",
       case yc.status when 'pending' then 'Chờ tạo thẻ' when 'returned' then 'Chờ người chơi sửa' else 'Đã tạo thẻ' end as "Trạng thái",
       public.fco_login_name(u.email) as "Gmail",
       case yc.kind when 'universal' then 'Vé vạn năng' else 'Vé thường' end as "Loại vé",
       yc.name as "Tên trên thẻ", yc.ovr as "OVR", yc.pos as "Vị trí", coalesce(mua.ten, upper(yc.season)) as "Mùa",
       coalesce(csa.ten, yc.gold) as "Chỉ số ẩn vàng",
       concat_ws(' · ', nullif(yc.j->>'club', ''), nullif(yc.j->>'nation', '')) as "Team color",
       yc.note as "Ghi chú", yc.reason as "Admin yêu cầu sửa",
       coalesce(co.cac_the, '') as "Thẻ đặc biệt đang có"
  from yc join auth.users u on u.id = yc.user_id left join mua on mua.id = yc.season left join csa on csa.id = yc.gold left join co on co.user_id = yc.user_id
 -- where yc.status <> 'done' /* CHƯA LÀM */
 order by yc.sent_at desc, yc.id desc limit 200;
