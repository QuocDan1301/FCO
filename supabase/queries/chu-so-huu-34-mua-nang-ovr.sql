-- TRA CỨU, CHỈ ĐỌC (không phải migration, không sửa dữ liệu): tài khoản nào đang giữ thẻ của 34 mùa được nâng OVR ngày 2026-12-22.
-- Chạy trong Supabase → SQL Editor, dự án của bản người chơi. Chọn "No limit" cạnh nút Run, nếu không chỉ hiện 100 dòng đầu.
-- Mỗi dòng một tài khoản, xếp theo tổng giá trị giảm dần. Tính cả thẻ trong kho / đội hình, thẻ đang treo bán và thẻ mua về chưa nhận.
-- "Tổng giá trị (BP)" theo bảng giá đang có trên máy chủ: chạy TRƯỚC và SAU khi Đồng bộ dữ liệu để thấy phần tăng thêm.
-- Khoảng id lấy từ src/season-ovr.ts + src/game.ts, không gồm thẻ riêng (Trường con 4922).
with mua(ten, tu, den) as (values
  ('BOE21', 3433, 3522), ('CAP', 3343, 3432), ('EBS', 3623, 3722), ('BTB', 3523, 3622), ('CHELSEA', 3942, 3958), ('FA', 3163, 3252),
  ('LOL', 3253, 3342), ('SPL', 2978, 3067), ('LN', 3068, 3162), ('RTN', 1236, 1370), ('HG', 2862, 2977), ('FC AMBASSADOR', 483, 491),
  ('FC AMBASSADOR', 4462, 4462), ('23HW', 2129, 2323), ('CC', 1506, 1616), ('DC', 1371, 1505), ('JUVENTUS', 3723, 3736), ('JNM', 3737, 3770),
  ('24HR', 3928, 3941), ('MEDALIST', 443, 482), ('UT', 759, 892), ('LD', 3968, 3983), ('24EP', 2324, 2531), ('24EP', 4463, 4464),
  ('CU', 893, 1059), ('GRU', 1060, 1235), ('BLD', 1617, 1704), ('BDO', 2021, 2128), ('25HR', 3771, 3790), ('TKL', 4454, 4458),
  ('NO.7', 212, 235), ('VIETNAM', 383, 422), ('WB', 1705, 1902), ('LE', 2697, 2861), ('DCB', 4387, 4453), ('ML', 4684, 4684)
), the_ as (
  select s.user_id, (c->>'playerId')::integer as player_id, coalesce((c->>'level')::integer, 1) as cap
    from public.fco_game_saves s cross join lateral jsonb_array_elements(s.data->'cards') c
  union all
  select o.user_id, o.player_id, o.level from public.fco_mkt_orders o where o.status = 'open' and o.side = 'sell' and o.card is not null
  union all
  select d.user_id, (d.card->>'playerId')::integer, coalesce((d.card->>'level')::integer, 1)
    from public.fco_mkt_deliveries d where d.claimed_at is null and jsonb_typeof(d.card) = 'object'
), khop as (
  select t.user_id, m.ten, t.cap, coalesce(p.prices[t.cap], 0)::numeric as gia
    from the_ t join mua m on t.player_id between m.tu and m.den left join public.fco_cat_players p on p.id = t.player_id
), theo_mua as (
  select user_id, ten, count(*) as n, max(cap) as cap_max, sum(gia) as gia from khop group by user_id, ten
)
select public.fco_public_name(t.user_id) as "Tài khoản",
       u.email as "Email",
       case when exists (select 1 from public.fco_admins a where a.user_id = t.user_id) then 'Admin'
            when exists (select 1 from public.fco_sub_accounts a where a.user_id = t.user_id) then 'Acc phụ' else '' end as "Loại",
       sum(t.n)::bigint as "Số thẻ",
       count(*) as "Số mùa",
       '+' || max(t.cap_max) as "Cấp cao nhất",
       sum(t.gia) as "Tổng giá trị (BP)",
       string_agg(t.ten || ' ×' || t.n || ' (cao nhất +' || t.cap_max || ')', ', ' order by t.gia desc, t.ten) as "Theo mùa"
  from theo_mua t join auth.users u on u.id = t.user_id
 group by t.user_id, u.email
 order by sum(t.gia) desc, sum(t.n) desc;
