-- Admin luôn có đủ đặc quyền (người dùng 2026-12-10): tài khoản trong fco_admins luôn ở hạng cao nhất (Supreme),
-- bất kể đã nạp bao nhiêu hay hạng admin tự đặt. Mọi chỗ đã dựa vào fco_account_tier đi theo luôn:
--   · thuế giảm 90% (fco_inv_tax), mọi hiệu ứng tên kể cả hiệu ứng Supreme (fco_name_effect / fco_set_name_effect),
--   · vé vạn năng sự kiện Tạo thẻ (fco_mycard_universal), khung cánh + nhãn hạng trong game ('tier' của fco_wallet_json).
-- Không ghi supreme_at: thôi làm admin thì trở lại hạng thật của tài khoản.
-- Chạy SAU 202612100017_fco_supreme.sql và 202612100018_fco_tier_permanent.sql (cần cột royal_at / supreme_at).
begin;

create or replace function public.fco_account_tier(p_uid uuid) returns text language sql stable security definer set search_path = '' as $$
  select case when exists (select 1 from public.fco_admins a where a.user_id = p_uid) then 'supreme'
    else coalesce((select case when w.supreme_at is not null then 'supreme'
                               when w.royal_at is not null then 'royal'
                               when w.account_tier in ('premium', 'luxury') and (w.account_tier_until is null or w.account_tier_until > now()) then w.account_tier
                               else 'classic' end
                   from public.fco_wallets w where w.user_id = p_uid), 'classic') end
$$;
revoke all on function public.fco_account_tier(uuid) from public, anon, authenticated;

commit;

notify pgrst, 'reload schema';
