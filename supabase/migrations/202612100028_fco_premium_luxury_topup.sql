-- Premium / Luxury TỰ LÊN theo tổng FC nạp (người dùng 2026-12-10): tổng nạp ≥ 10.000 FC → Premium, ≥ 50.000 FC → Luxury, vĩnh viễn — cách tính như Royal / Supreme:
--   · Tổng nạp = fco_topup_fc_total (sổ cái lý do 'admin': duyệt đơn nạp, cộng FC ở Nạp FC & sổ cái; FC khuyến mãi 'topup_bonus' / quà sự kiện không tính).
--   · fco_wallets.premium_at / luxury_at do trigger fco_topup_tier_sync đặt mỗi lần có dòng sổ cái 'admin'; thu hồi nạp tụt dưới mốc thì bỏ (như Royal).
--   · Hạng admin đặt tay (account_tier 'premium' / 'luxury', vĩnh viễn từ 202612100018) vẫn giữ nguyên; nút "Huỷ" ở admin không gỡ được hạng tự lên.
--   · Thứ tự: admin (luôn Supreme, 202612100025) > Supreme > Royal > Luxury > Premium > Classic.
-- Chạy SAU 202612100025_fco_admin_full_tier.sql (file này viết lại fco_account_tier, có giữ nhánh admin). Đừng chạy lại 0017 / 0018 / 0025 sau file này
-- (chúng viết lại fco_account_tier bản cũ → mất Premium / Luxury tự lên). Chạy lại file này được.
begin;

alter table public.fco_wallets add column if not exists premium_at timestamptz, add column if not exists luxury_at timestamptz;

create or replace function public.fco_premium_topup_fc() returns bigint language sql immutable set search_path = '' as $$ select 10000::bigint $$;
create or replace function public.fco_luxury_topup_fc() returns bigint language sql immutable set search_path = '' as $$ select 50000::bigint $$;

create or replace function public.fco_topup_tier_sync() returns trigger language plpgsql security definer set search_path = '' as $$
declare total bigint := public.fco_topup_fc_total(new.user_id);
begin
  update public.fco_wallets
     set premium_at = case when total >= public.fco_premium_topup_fc() then coalesce(premium_at, now()) end,
         luxury_at = case when total >= public.fco_luxury_topup_fc() then coalesce(luxury_at, now()) end
   where user_id = new.user_id
     and ((premium_at is null) = (total >= public.fco_premium_topup_fc()) or (luxury_at is null) = (total >= public.fco_luxury_topup_fc()));
  return null;
end;
$$;
drop trigger if exists fco_topup_tier_sync on public.fco_fc_ledger;
create trigger fco_topup_tier_sync after insert on public.fco_fc_ledger
  for each row when (new.reason = 'admin') execute function public.fco_topup_tier_sync();

-- Tài khoản đã nạp đủ từ trước: lên ngay.
update public.fco_wallets w set premium_at = now()
 where w.premium_at is null and public.fco_topup_fc_total(w.user_id) >= public.fco_premium_topup_fc();
update public.fco_wallets w set luxury_at = now()
 where w.luxury_at is null and public.fco_topup_fc_total(w.user_id) >= public.fco_luxury_topup_fc();

create or replace function public.fco_account_tier(p_uid uuid) returns text language sql stable security definer set search_path = '' as $$
  select case when exists (select 1 from public.fco_admins a where a.user_id = p_uid) then 'supreme'
    else coalesce((select case when w.supreme_at is not null then 'supreme'
                               when w.royal_at is not null then 'royal'
                               when w.luxury_at is not null
                                 or (w.account_tier = 'luxury' and (w.account_tier_until is null or w.account_tier_until > now())) then 'luxury'
                               when w.premium_at is not null
                                 or (w.account_tier = 'premium' and (w.account_tier_until is null or w.account_tier_until > now())) then 'premium'
                               else 'classic' end
                   from public.fco_wallets w where w.user_id = p_uid), 'classic') end
$$;

revoke all on function public.fco_account_tier(uuid) from public, anon, authenticated;
revoke all on function public.fco_premium_topup_fc(), public.fco_luxury_topup_fc(), public.fco_topup_tier_sync() from public, anon, authenticated;

commit;

notify pgrst, 'reload schema';