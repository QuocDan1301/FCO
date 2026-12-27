-- TRA CỨU, CHỈ ĐỌC (không phải migration, không sửa dữ liệu): Gmail nào đang giữ thẻ đặc biệt nào (thẻ riêng của sự kiện "Tạo thẻ cầu thủ của bạn").
-- Chạy trong Supabase → SQL Editor, dự án của bản người chơi. Chọn "No limit" cạnh nút Run, nếu không chỉ hiện 100 dòng đầu.
-- Mỗi dòng một tài khoản, nhiều thẻ nhất xếp trước. Gồm thẻ trong kho / đội hình và thẻ Admin đã tặng mà người chơi chưa bấm nhận.
-- Các dòng cuối "(chưa ai giữ)" là thẻ đã tạo nhưng không tài khoản nào có. Tài khoản cũ không đăng ký bằng Gmail thì hiện tên đăng nhập.
-- Danh sách có Gmail của người chơi: chỉ dùng nội bộ, không gửi lên nhóm chung.
with the_ as (
  select s.user_id, (c->>'playerId')::integer as player_id, coalesce((c->>'level')::integer, 1) as cap, false as cho
    from public.fco_game_saves s cross join lateral jsonb_array_elements(s.data->'cards') c
  union all
  select g.user_id, (r->>'card')::integer, coalesce((r->>'level')::integer, 1), true
    from public.fco_admin_gifts g
    cross join lateral jsonb_array_elements(case when jsonb_typeof(g.rewards) = 'array' then g.rewards else jsonb_build_array(g.rewards) end) r
   where g.claimed_at is null and jsonb_typeof(r->'card') = 'number'
), khop as (
  select t.user_id, t.player_id, t.cap, t.cho, k.label, count(*) as n
    from the_ t join public.fco_custom_cards k on k.player_id = t.player_id
   group by t.user_id, t.player_id, t.cap, t.cho, k.label
), dong as (
  select 0 as nhom, public.fco_login_name(u.email) as gmail, public.fco_public_name(k.user_id) as hlv,
         case when exists (select 1 from public.fco_admins a where a.user_id = k.user_id) then 'Admin'
              when exists (select 1 from public.fco_sub_accounts a where a.user_id = k.user_id) then 'Acc phụ' else '' end as loai,
         sum(k.n)::bigint as so_the,
         string_agg(k.label || ' +' || k.cap || ' (#' || k.player_id || ')' || case when k.n > 1 then ' ×' || k.n else '' end || case when k.cho then ' [chưa nhận]' else '' end,
                    ', ' order by k.cho, k.player_id, k.cap desc) as cac_the
    from khop k join auth.users u on u.id = k.user_id
   group by k.user_id, u.email
  union all
  select 1, '(chưa ai giữ)', '', '', 0, c.label || ' (#' || c.player_id || ')'
    from public.fco_custom_cards c where not exists (select 1 from khop k where k.player_id = c.player_id)
)
select gmail as "Gmail", hlv as "Tên HLV", loai as "Loại", so_the as "Số thẻ đặc biệt", cac_the as "Các thẻ đặc biệt"
  from dong order by nhom, so_the desc, gmail, cac_the;
