-- MIỄN PHÍ Bảo vệ nâng cấp cho thẻ đặc biệt (thẻ riêng sự kiện "Tạo thẻ cầu thủ của bạn") và HOÀN LẠI BP đã trả trong ngày 27/12/2026
-- (người dùng 2026-12-27: "không tính phí bảo vệ bp và hoàn lại bp của người đã dùng để bảo vệ đập thẻ đặc biệt hôm nay").
--   · Phí bảo vệ thẻ đặc biệt = 0 BP ở mọi mức %, có hiệu lực ngay, không cần Đồng bộ dữ liệu. Thẻ thường và các mùa độc quyền không đổi.
--   · GIỮ các luật khác: cấp tối thiểu được bảo vệ, thẻ đặc biệt cần ít nhất 1 vạch năng lượng (202612240021).
--   · Hoàn 100% số BP bảo vệ của mọi lượt đập thẻ đặc biệt từ 0h ngày 27/12/2026 (giờ Việt Nam) tới lúc chạy file này, dù lượt đó thành công hay
--     thất bại, lấy từ nhật ký fco_upgrade_log (202612240001). BP gửi vào hộp Quà từ Admin, người chơi bấm nhận.
--   · Mỗi lượt đập chỉ hoàn một lần (bảng fco_protect_refunds) → chạy lại không hoàn trùng.
-- Sau file này đừng chạy lại 202612240010 (bật lại phí); lỡ chạy lại thì chạy lại file này.
begin;

do $$ begin
  if to_regclass('public.fco_custom_cards') is null then raise exception 'Máy chủ chưa có bảng thẻ riêng: chạy 202612100023_fco_custom_card_nani.sql trước.'; end if;
  if to_regprocedure('public.fco_protect_price(jsonb, integer, integer)') is null then raise exception 'Máy chủ chưa có hàm giá bảo vệ: chạy 202612240010_fco_custom_protect_fee.sql trước.'; end if;
  if to_regclass('public.fco_upgrade_log') is null then raise exception 'Máy chủ chưa có nhật ký đập thẻ (202612240001_fco_upgrade_log.sql) nên không biết ai đã trả bao nhiêu BP. Chưa đổi gì.'; end if;
end $$;

create or replace function public.fco_protect_price(p_rules jsonb, p_player integer, p_level integer) returns bigint
language plpgsql stable security definer set search_path = '' as $$
begin
  if exists (select 1 from public.fco_custom_cards c where c.player_id = p_player) then return 0; end if; -- 202612270008: thẻ đặc biệt bảo vệ miễn phí
  return public.fco_inv_price(p_player, p_level);
end;
$$;
revoke all on function public.fco_protect_price(jsonb, integer, integer) from public, anon, authenticated;

create table if not exists public.fco_protect_refunds (
  log_id bigint primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  player_id integer not null,
  bp bigint not null check (bp > 0),
  at timestamptz not null default now()
);
alter table public.fco_protect_refunds enable row level security;
revoke all on public.fco_protect_refunds from public, anon, authenticated;

with moi as (
  insert into public.fco_protect_refunds(log_id, user_id, player_id, bp)
  select l.id, l.user_id, l.player_id, l.cost
    from public.fco_upgrade_log l join public.fco_custom_cards c on c.player_id = l.player_id
   where l.at >= timestamptz '2026-12-27 00:00:00+07' and l.cost > 0
  on conflict (log_id) do nothing
  returning user_id, bp
)
insert into public.fco_admin_gifts(user_id, rewards, note)
select user_id, jsonb_build_array(jsonb_build_object('bp', sum(bp)::bigint)), 'Hoàn BP bảo vệ thẻ đặc biệt ngày 27/12 (' || count(*) || ' lượt)'
  from moi group by user_id;

notify pgrst, 'reload schema';
commit;

-- Kết quả (chỉ đọc): ai được hoàn bao nhiêu BP. Không có dòng nào = hôm nay chưa ai trả phí bảo vệ thẻ đặc biệt.
select public.fco_login_name(u.email) as "Gmail", count(*) as "Số lượt đập được hoàn", sum(r.bp)::bigint as "BP hoàn lại",
       string_agg(distinct c.label || ' (#' || r.player_id || ')', ', ') as "Thẻ đặc biệt"
  from public.fco_protect_refunds r join auth.users u on u.id = r.user_id left join public.fco_custom_cards c on c.player_id = r.player_id
 group by u.id, u.email order by sum(r.bp) desc;
