-- Premium / Luxury VĨNH VIỄN (người dùng 2026-12-10: "premium và luxury ko hết hạn", chọn "Đổi thành vĩnh viễn":
-- admin đặt Premium / Luxury thì giữ mãi tới khi admin huỷ; bỏ hạn 7 / 30 ngày và bỏ tự gia hạn).
--   · fco_wallets.account_tier_until = null nghĩa là không hết hạn. fco_account_tier coi Premium / Luxury có hiệu lực khi hạn null hoặc còn hạn.
--   · Admin "Đặt Premium" / "Đặt Luxury" → hạng đó, hạn null (đổi qua lại giữa hai hạng cũng vĩnh viễn); "Huỷ" → Classic như cũ.
--   · Tài khoản đang có Premium / Luxury: chốt tự gia hạn lần cuối (ai đã nạp đủ trong kỳ thì được giữ), rồi tài khoản còn hạn → vĩnh viễn;
--     tài khoản đã hết hạn từ trước thì về hẳn Classic (KHÔNG tự sống lại; admin đặt lại nếu muốn) — Claude tự chọn.
--   · fco_tier_auto_renew giữ nguyên nhưng không còn tác dụng (hạn null → thoát ngay). Royal / Supreme không đổi.
--   Khớp src/profile.ts (TIER_FOREVER), src/wallet-state.ts — tests/tier-permanent.test.ts, supabase/tests/fco-tier-permanent.pglite.mjs.
--   Chạy SAU 202612100017_fco_supreme.sql. Chạy lại được.
begin;

-- Chốt tự gia hạn cho mọi tài khoản Premium / Luxury đã quá hạn (luật cũ), rồi đổi sang vĩnh viễn.
do $do$
declare r record;
begin
  for r in select user_id from public.fco_wallets
            where account_tier in ('premium', 'luxury') and account_tier_until is not null and account_tier_until <= now() loop
    perform public.fco_tier_auto_renew(r.user_id);
  end loop;
end
$do$;
update public.fco_wallets set account_tier = 'classic', account_tier_until = null, tier_renew_checked = null, updated_at = now()
 where account_tier in ('premium', 'luxury') and account_tier_until is not null and account_tier_until <= now();
update public.fco_wallets set account_tier_until = null, tier_renew_checked = null, updated_at = now()
 where account_tier in ('premium', 'luxury') and account_tier_until is not null;

-- Loại tài khoản đang có hiệu lực (bản 202612100017 + Premium / Luxury hạn null = vĩnh viễn).
create or replace function public.fco_account_tier(p_uid uuid) returns text language sql stable security definer set search_path = '' as $$
  select coalesce((select case when w.supreme_at is not null then 'supreme'
                               when w.royal_at is not null then 'royal'
                               when w.account_tier in ('premium', 'luxury') and (w.account_tier_until is null or w.account_tier_until > now()) then w.account_tier
                               else 'classic' end
                   from public.fco_wallets w where w.user_id = p_uid), 'classic')
$$;

-- Admin xem / đặt hạng: Premium / Luxury đặt là vĩnh viễn (hạn null), Classic = huỷ.
create or replace function public.fco_admin_account_tier(p_user uuid, p_tier text default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare w public.fco_wallets;
begin
  perform public.fco_require_admin();
  if not exists (select 1 from auth.users where id = p_user) then raise exception 'FCO_USER_NOT_FOUND' using errcode = 'P0001'; end if;
  if p_tier is not null and p_tier not in ('classic', 'premium', 'luxury') then raise exception 'FCO_BAD_TIER' using errcode = '22023'; end if;
  w := public.fco_wallet_lock(p_user);
  if p_tier in ('premium', 'luxury') then
    update public.fco_wallets set account_tier = p_tier, account_tier_until = null, tier_renew_checked = null, updated_at = now() where user_id = p_user;
  elsif p_tier = 'classic' then
    update public.fco_wallets set account_tier = 'classic', account_tier_until = null, tier_renew_checked = null, updated_at = now() where user_id = p_user;
  end if;
  select * into w from public.fco_wallets where user_id = p_user;
  return jsonb_build_object('tier', public.fco_account_tier(p_user),
    'until', case when public.fco_account_tier(p_user) in ('premium', 'luxury') and w.account_tier_until is not null then (extract(epoch from w.account_tier_until) * 1000)::bigint end);
end;
$$;

commit;

notify pgrst, 'reload schema';
