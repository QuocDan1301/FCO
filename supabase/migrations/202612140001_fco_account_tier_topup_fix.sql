-- SỬA LỖI: tài khoản nạp đủ mốc KHÔNG tự lên Premium / Luxury (người dùng 2026-12-14: "Lỗi không tự động thăng hạng tài khoản khi nạp đủ mốc").
--   Nguyên nhân (đã đọc máy chủ thật 2026-12-14, chỉ đọc): trigger fco_topup_tier_sync vẫn đặt đúng fco_wallets.premium_at / luxury_at, nhưng hàm
--   fco_account_tier đang chạy là bản của 202612100025_fco_admin_full_tier.sql (0025 được chạy lại SAU 202612100028_fco_premium_luxury_topup.sql)
--   → bản đó không đọc premium_at / luxury_at. Lúc kiểm tra: 24 tài khoản lẽ ra Premium + 5 tài khoản lẽ ra Luxury đang hiện Classic.
--   Royal / Supreme không bị ảnh hưởng (royal_at / supreme_at vẫn được đọc).
--   Sửa: đặt lại fco_account_tier đúng như 0028 (admin > Supreme > Royal > Luxury > Premium > Classic), chạy lại phần nâng ngay tài khoản đã đủ mốc.
--   Không cần game cập nhật: ví (fco_wallet_json) đọc hạng qua hàm này; tài khoản tự lên có account_tier_until null → game hiện "vĩnh viễn".
--   ĐỪNG chạy lại 202612100017 / 0018 / 0025 (các bản fco_account_tier cũ) — chạy lại thì lỗi này quay lại; nếu lỡ chạy thì chạy lại file này.
--   Chạy lại được. Cuối file có dòng kết quả (số tài khoản còn lệch hạng phải là 0).
begin;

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

-- Phòng khi dấu mốc thiếu: tài khoản đã nạp đủ thì đặt ngay (như 0028).
update public.fco_wallets w set premium_at = now()
 where w.premium_at is null and public.fco_topup_fc_total(w.user_id) >= public.fco_premium_topup_fc();
update public.fco_wallets w set luxury_at = now()
 where w.luxury_at is null and public.fco_topup_fc_total(w.user_id) >= public.fco_luxury_topup_fc();

notify pgrst, 'reload schema';
commit;

-- Kết quả (chỉ đọc): số tài khoản theo hạng đang hiệu lực + số tài khoản còn lệch (nạp đủ mốc mà hạng thấp hơn) — phải là 0.
select (select jsonb_object_agg(tier, so) from (select public.fco_account_tier(w.user_id) tier, count(*) so from public.fco_wallets w group by 1) x) as "theo hạng",
       (select count(*) from public.fco_wallets w where public.fco_account_tier(w.user_id) = 'classic'
          and public.fco_topup_fc_total(w.user_id) >= public.fco_premium_topup_fc()) as "nạp đủ mà vẫn Classic";
