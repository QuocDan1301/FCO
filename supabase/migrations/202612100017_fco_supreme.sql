-- Hạng SUPREME (người dùng 2026-12-10: "Thêm đặc quyền Supreme có hiệu ứng đẹp hơn Royal và mang phong cách giống như ảnh tôi gửi,
-- đạt được khi người chơi đã nạp từ 500k FC trở lên, hưởng 90% thuế").
--   · Tự lên Supreme khi TỔNG FC đã nạp (sổ cái lý do 'admin', như Royal; KHÔNG tính 'topup_bonus') đạt 500.000 FC. VĨNH VIỄN; chỉ mất khi tổng nạp
--     tụt dưới mốc (admin thu hồi). fco_wallets.supreme_at đặt bằng trigger trên sổ cái, giống royal_at (202611240003_fco_royal.sql).
--   · Supreme đứng trên Royal: fco_account_tier trả 'supreme' trước 'royal'.
--   · "hưởng 90% thuế" HIỂU LÀ giảm 90% thuế bán: 40% → 4%, bán cho hệ thống 50% → 5%; không cộng dồn gói thành viên / phiếu (các hàm bán đã dùng
--     "fco_account_tier(uid) is not null" từ 202611270002 nên tự áp cho Supreme).
--   · 4 hiệu ứng avatar + tên độc quyền Supreme: seraph, astral, inferno, abyss (khung cánh ở public/assets/supreme/*.svg).
--     Supreme dùng được mọi hiệu ứng; Royal không hiện / không đặt được hiệu ứng Supreme.
--   Khớp src/market.ts (SUPREME_TAX_DISCOUNT, SUPREME_TOPUP_FC), src/name-effects.ts — tests/supreme.test.ts, supabase/tests/fco-supreme.pglite.mjs.
--   Chạy SAU 202612100016_fco_goat_history.sql. Chạy lại được.
begin;

alter table public.fco_wallets add column if not exists supreme_at timestamptz;

-- Mốc nạp lên Supreme (FC gốc đã nạp).
create or replace function public.fco_supreme_topup_fc() returns bigint language sql immutable set search_path = '' as $$ select 500000::bigint $$;

-- Mỗi dòng sổ cái 'admin' (nạp / thu hồi): đạt mốc thì đặt supreme_at (giữ lúc đạt lần đầu), tụt dưới mốc thì bỏ.
create or replace function public.fco_supreme_ledger_sync() returns trigger language plpgsql security definer set search_path = '' as $$
declare total bigint := public.fco_topup_fc_total(new.user_id);
begin
  update public.fco_wallets set supreme_at = case when total >= public.fco_supreme_topup_fc() then coalesce(supreme_at, now()) end
   where user_id = new.user_id and (supreme_at is null) = (total >= public.fco_supreme_topup_fc());
  return null;
end;
$$;
drop trigger if exists fco_supreme_ledger_sync on public.fco_fc_ledger;
create trigger fco_supreme_ledger_sync after insert on public.fco_fc_ledger
  for each row when (new.reason = 'admin') execute function public.fco_supreme_ledger_sync();

-- Tài khoản đã nạp đủ từ trước: lên Supreme ngay.
update public.fco_wallets w set supreme_at = now()
 where w.supreme_at is null and public.fco_topup_fc_total(w.user_id) >= public.fco_supreme_topup_fc();

-- Loại tài khoản đang có hiệu lực: Supreme > Royal (vĩnh viễn) > Luxury / Premium còn hạn > Classic.
create or replace function public.fco_account_tier(p_uid uuid) returns text language sql stable security definer set search_path = '' as $$
  select coalesce((select case when w.supreme_at is not null then 'supreme'
                               when w.royal_at is not null then 'royal'
                               when w.account_tier in ('premium', 'luxury') and w.account_tier_until > now() then w.account_tier else 'classic' end
                   from public.fco_wallets w where w.user_id = p_uid), 'classic')
$$;

-- Thuế bán (bản 202611240005_fco_tier_auto_renew.sql + nhánh Supreme): Supreme trả 10% thuế chung (giảm 90%).
create or replace function public.fco_inv_tax(p_uid uuid, p_rules jsonb) returns double precision
language plpgsql security definer set search_path = '' as $$
begin
  perform public.fco_tier_auto_renew(p_uid);
  return (select case public.fco_account_tier(p_uid)
    when 'supreme' then (p_rules->>'marketFee')::double precision * (100 - 90) / 100
    when 'royal' then (p_rules->>'marketFee')::double precision * (100 - 85) / 100
    when 'luxury' then (p_rules->>'marketFee')::double precision * (100 - 75) / 100
    when 'premium' then (p_rules->>'marketFee')::double precision * (100 - 65) / 100
  else (p_rules->>'marketFee')::double precision * (100 - coalesce((
    select max(v) from (
      select case when w.svip_until > now() then (p_rules->'membership'->>'svip')::double precision end as v from public.fco_wallets w where w.user_id = p_uid
      union all
      select case when w.premium_until > now() then (p_rules->'membership'->>'premium')::double precision end from public.fco_wallets w where w.user_id = p_uid
    ) s), 0)) / 100 end);
end;
$$;

-- Hiệu ứng: thêm 4 hiệu ứng Supreme vào ràng buộc.
do $do$
declare c text;
begin
  for c in select conname from pg_constraint where conrelid = 'public.fco_wallets'::regclass and contype = 'c' and pg_get_constraintdef(oid) ~ 'name_effect' loop
    execute format('alter table public.fco_wallets drop constraint %I', c);
  end loop;
end
$do$;
alter table public.fco_wallets add constraint fco_wallets_name_effect_check check (name_effect in ('gold', 'fire', 'ice', 'neon', 'galaxy', 'diamond', 'aurora', 'phoenix', 'royal', 'prism',
  'emperor', 'nebula', 'thunder', 'sakura', 'obsidian', 'celestial', 'seraph', 'astral', 'inferno', 'abyss'));

create or replace function public.fco_supreme_effect(p_effect text) returns boolean language sql immutable set search_path = '' as $$
  select p_effect in ('seraph', 'astral', 'inferno', 'abyss')
$$;

-- Hiệu ứng đang hiện: Supreme hiện mọi hiệu ứng; Royal mọi hiệu ứng trừ Supreme; Luxury hiệu ứng Premium + Luxury; Premium chỉ hiệu ứng Premium.
create or replace function public.fco_name_effect(p_uid uuid) returns text language sql stable security definer set search_path = '' as $$
  select case public.fco_account_tier(w.user_id)
    when 'supreme' then w.name_effect
    when 'royal' then case when not public.fco_supreme_effect(w.name_effect) then w.name_effect end
    when 'luxury' then case when not public.fco_supreme_effect(w.name_effect) and not public.fco_royal_effect(w.name_effect) then w.name_effect end
    when 'premium' then case when not public.fco_supreme_effect(w.name_effect) and not public.fco_royal_effect(w.name_effect) and not public.fco_luxury_effect(w.name_effect) then w.name_effect end
  end from public.fco_wallets w where w.user_id = p_uid
$$;

create or replace function public.fco_set_name_effect(p_effect text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare uid uuid := public.fco_require_user(); tier text;
begin
  perform public.fco_wallet_lock(uid);
  tier := public.fco_account_tier(uid);
  if p_effect is not null then
    if tier = 'classic' then raise exception 'FCO_PREMIUM_ONLY' using errcode = 'P0001'; end if;
    if p_effect not in ('gold', 'fire', 'ice', 'neon', 'galaxy', 'diamond', 'aurora', 'phoenix', 'royal', 'prism', 'emperor', 'nebula', 'thunder', 'sakura', 'obsidian', 'celestial',
                        'seraph', 'astral', 'inferno', 'abyss')
      then raise exception 'FCO_BAD_EFFECT' using errcode = '22023'; end if;
    if public.fco_supreme_effect(p_effect) and tier <> 'supreme' then raise exception 'FCO_SUPREME_ONLY' using errcode = 'P0001'; end if;
    if public.fco_royal_effect(p_effect) and tier not in ('royal', 'supreme') then raise exception 'FCO_ROYAL_ONLY' using errcode = 'P0001'; end if;
    if public.fco_luxury_effect(p_effect) and tier not in ('luxury', 'royal', 'supreme') then raise exception 'FCO_LUXURY_ONLY' using errcode = 'P0001'; end if;
  end if;
  update public.fco_wallets set name_effect = p_effect, updated_at = now() where user_id = uid;
  return public.fco_wallet_json(uid);
end;
$$;

revoke all on function public.fco_supreme_topup_fc() from public, anon, authenticated;
revoke all on function public.fco_supreme_ledger_sync() from public, anon, authenticated;
revoke all on function public.fco_supreme_effect(text) from public, anon, authenticated;

commit;

notify pgrst, 'reload schema';
