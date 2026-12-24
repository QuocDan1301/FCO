-- Hạng IMPERIAL (người dùng 2026-12-23: "Thêm đặc quyền Imperial cho tài khoản nạp đủ 500K fc, hiệu ứng mới đẹp hơn, thiết kế đẹp hơn, …
-- được hưởng 95% thuế bán cầu thủ, nhận thêm 10 lượt bảo vệ nâng cấp bp mỗi ngày").
--   · Tự lên Imperial khi TỔNG FC đã nạp (sổ cái lý do 'admin', như Royal / Supreme; KHÔNG tính 'topup_bonus') đạt 500.000 FC. VĨNH VIỄN; chỉ mất khi
--     tổng nạp tụt dưới mốc (admin thu hồi). fco_wallets.imperial_at đặt bằng trigger trên sổ cái. Imperial đứng trên Supreme (200.000 FC).
--   · "hưởng 95% thuế" HIỂU LÀ giảm 95% thuế bán (như Supreme "hưởng 90%"): 40% → 2%, bán cho hệ thống 50% → 2,5%; không cộng dồn gói thành viên / phiếu.
--   · Bảo vệ nâng cấp bằng BP: người dùng trả lời "mỗi ngày người chơi sẽ có số lần bảo vệ bằng bp nhất định thì hạng Imperial nhận thêm 10 lượt"
--     → mọi tài khoản 20 lượt / ngày (mức người dùng đặt ở 202612210003), Imperial 30. FILE NÀY BẬT (LẠI) GIỚI HẠN ĐÓ dù máy chủ đang ở trạng thái nào
--     (0003 còn nguyên, đã gỡ bằng 202612220001, hay chỉ đếm bằng 202612220004). Quá lượt: FCO_PROTECT_DAILY_LIMIT — đẩy bản game mới lên TRƯỚC.
--   · 4 hiệu ứng avatar + tên độc quyền Imperial: kimlong, xichlong, thanhlong, tulong (khung hai rồng chầu ngọc + vương miện, public/assets/imperial/*.svg).
--     Imperial dùng được mọi hiệu ứng; Supreme trở xuống không hiện / không đặt được hiệu ứng Imperial.
--   · Admin luôn đủ đặc quyền (202612100025): fco_account_tier trả 'imperial' cho tài khoản trong fco_admins; không ghi imperial_at.
--   · Tin LIVE chúc mừng khi một tài khoản đạt Imperial lần đầu; fco_imperial_names() = tên các HLV Imperial để game gắn vương miện cạnh tên.
--   Khớp src/market.ts (IMPERIAL_TAX_DISCOUNT, IMPERIAL_TOPUP_FC), src/name-effects.ts, src/imperial.ts — tests/imperial.test.ts,
--   supabase/tests/fco-imperial.pglite.mjs.
--   Chạy SAU 202612140001_fco_account_tier_topup_fix.sql và 202612220004_fco_protect_daily_counter.sql. Chạy lại được.
--   ĐỪNG chạy lại 202612100017 / 0018 / 0025 / 0028 / 202612140001 sau file này (các bản fco_account_tier cũ không biết Imperial); lỡ chạy thì chạy lại file này.
begin;

-- Kiểm tra trước (thêm 2026-12-23 sau lỗi "column w.luxury_at does not exist" khi chạy trên máy chủ chưa có 202612100028): liệt kê MỌI migration
-- còn thiếu trong một thông báo rồi dừng, không đổi gì. Chạy các file được nêu theo thứ tự tên, sau đó chạy lại file này.
do $pre$
declare missing text := '';
  col record;
begin
  for col in select * from (values
      ('royal_at', '202611240003_fco_royal.sql'), ('supreme_at', '202612100017_fco_supreme.sql'),
      ('premium_at', '202612100028_fco_premium_luxury_topup.sql'), ('luxury_at', '202612100028_fco_premium_luxury_topup.sql')) v(name, file) loop
    if not exists (select 1 from information_schema.columns c where c.table_schema = 'public' and c.table_name = 'fco_wallets' and c.column_name = col.name) then
      missing := missing || E'\n  · thiếu cột fco_wallets.' || col.name || ' → ' || col.file;
    end if;
  end loop;
  if to_regprocedure('public.fco_topup_fc_total(uuid)') is null or to_regprocedure('public.fco_royal_effect(text)') is null then missing := missing || E'\n  · thiếu hàm Royal → 202611240003_fco_royal.sql'; end if;
  if to_regprocedure('public.fco_supreme_effect(text)') is null then missing := missing || E'\n  · thiếu hàm fco_supreme_effect → 202612100017_fco_supreme.sql'; end if;
  if to_regprocedure('public.fco_luxury_effect(text)') is null then missing := missing || E'\n  · thiếu hàm fco_luxury_effect → 202611120011_fco_luxury.sql'; end if;
  if to_regprocedure('public.fco_live_post(uuid, text, text, interval)') is null then missing := missing || E'\n  · thiếu hàm fco_live_post → 202611120008_fco_live_feed.sql'; end if;
  if to_regprocedure('public.fco_inv_tax(uuid, jsonb)') is null then missing := missing || E'\n  · thiếu hàm fco_inv_tax → 202611100013_fco_inventory_server.sql'; end if;
  if missing <> '' then
    raise exception E'Máy chủ này chưa đủ migration để thêm hạng Imperial:%\nChạy các file trên theo thứ tự tên rồi chạy lại 202612230004_fco_imperial.sql.', missing;
  end if;
end
$pre$;

alter table public.fco_wallets add column if not exists imperial_at timestamptz;

-- Mốc nạp lên Imperial (FC gốc đã nạp).
create or replace function public.fco_imperial_topup_fc() returns bigint language sql immutable set search_path = '' as $$ select 500000::bigint $$;

-- Mỗi dòng sổ cái 'admin' (nạp / thu hồi): đạt mốc thì đặt imperial_at (giữ lúc đạt lần đầu), tụt dưới mốc thì bỏ. Đạt lần đầu: đăng tin LIVE
-- (lỗi đăng tin không được làm hỏng lệnh nạp).
create or replace function public.fco_imperial_ledger_sync() returns trigger language plpgsql security definer set search_path = '' as $$
declare total bigint := public.fco_topup_fc_total(new.user_id); n integer;
begin
  update public.fco_wallets set imperial_at = case when total >= public.fco_imperial_topup_fc() then coalesce(imperial_at, now()) end
   where user_id = new.user_id and (imperial_at is null) = (total >= public.fco_imperial_topup_fc());
  get diagnostics n = row_count;
  if n > 0 and total >= public.fco_imperial_topup_fc() then
    begin
      perform public.fco_live_post(new.user_id, 'imperial', '👑 Chúc mừng HLV ' || public.fco_public_name(new.user_id) || ' đạt hạng IMPERIAL – đặc quyền cao nhất của TFC VIP!', interval '7 days');
    exception when others then null;
    end;
  end if;
  return null;
end;
$$;
drop trigger if exists fco_imperial_ledger_sync on public.fco_fc_ledger;
create trigger fco_imperial_ledger_sync after insert on public.fco_fc_ledger
  for each row when (new.reason = 'admin') execute function public.fco_imperial_ledger_sync();

-- Tài khoản đã nạp đủ từ trước: lên Imperial ngay (không đăng tin LIVE cho đợt này).
update public.fco_wallets w set imperial_at = now()
 where w.imperial_at is null and public.fco_topup_fc_total(w.user_id) >= public.fco_imperial_topup_fc();

-- Loại tài khoản đang có hiệu lực (bản 202612140001 + Imperial): admin > Imperial > Supreme > Royal > Luxury > Premium > Classic.
create or replace function public.fco_account_tier(p_uid uuid) returns text language sql stable security definer set search_path = '' as $$
  select case when exists (select 1 from public.fco_admins a where a.user_id = p_uid) then 'imperial'
    else coalesce((select case when w.imperial_at is not null then 'imperial'
                               when w.supreme_at is not null then 'supreme'
                               when w.royal_at is not null then 'royal'
                               when w.luxury_at is not null
                                 or (w.account_tier = 'luxury' and (w.account_tier_until is null or w.account_tier_until > now())) then 'luxury'
                               when w.premium_at is not null
                                 or (w.account_tier = 'premium' and (w.account_tier_until is null or w.account_tier_until > now())) then 'premium'
                               else 'classic' end
                   from public.fco_wallets w where w.user_id = p_uid), 'classic') end
$$;
revoke all on function public.fco_account_tier(uuid) from public, anon, authenticated;

-- Thuế bán: thêm nhánh Imperial (giảm 95%) vào ĐÚNG bản fco_inv_tax đang chạy (không chép lại thân hàm: bản trên máy chủ có thể khác repo).
do $do$
declare def text;
begin
  def := pg_get_functiondef('public.fco_inv_tax(uuid, jsonb)'::regprocedure);
  if position('''imperial''' in def) = 0 then
    if position('when ''supreme'' then' in def) = 0 then
      raise exception 'fco_inv_tax chưa có nhánh Supreme: chạy 202612100017_fco_supreme.sql trước';
    end if;
    execute replace(def, 'when ''supreme'' then',
      'when ''imperial'' then (p_rules->>''marketFee'')::double precision * (100 - 95) / 100' || E'\n    when ''supreme'' then');
  end if;
end
$do$;

-- Mọi hàm đang chạy còn liệt kê "… 'royal', 'supreme')" (vd. vé vạn năng Tạo thẻ fco_mycard_universal): thêm 'imperial' để Imperial không mất quyền của Supreme.
do $do$
declare f record;
begin
  for f in select p.oid, p.proname from pg_proc p join pg_namespace s on s.oid = p.pronamespace
            where s.nspname = 'public' and p.prokind = 'f' and p.prosrc like '%''royal'', ''supreme'')%' and p.prosrc not like '%''imperial''%' loop
    execute replace(pg_get_functiondef(f.oid), '''royal'', ''supreme'')', '''royal'', ''supreme'', ''imperial'')');
    raise notice 'Đã thêm imperial vào %', f.proname;
  end loop;
end
$do$;

-- Hiệu ứng: thêm 4 hiệu ứng Imperial vào ràng buộc.
do $do$
declare c text;
begin
  for c in select conname from pg_constraint where conrelid = 'public.fco_wallets'::regclass and contype = 'c' and pg_get_constraintdef(oid) ~ 'name_effect' loop
    execute format('alter table public.fco_wallets drop constraint %I', c);
  end loop;
end
$do$;
alter table public.fco_wallets add constraint fco_wallets_name_effect_check check (name_effect in ('gold', 'fire', 'ice', 'neon', 'galaxy', 'diamond', 'aurora', 'phoenix', 'royal', 'prism',
  'emperor', 'nebula', 'thunder', 'sakura', 'obsidian', 'celestial', 'seraph', 'astral', 'inferno', 'abyss', 'kimlong', 'xichlong', 'thanhlong', 'tulong'));

create or replace function public.fco_imperial_effect(p_effect text) returns boolean language sql immutable set search_path = '' as $$
  select p_effect in ('kimlong', 'xichlong', 'thanhlong', 'tulong')
$$;

-- Hiệu ứng đang hiện: Imperial hiện mọi hiệu ứng; Supreme mọi hiệu ứng trừ Imperial; Royal trừ Imperial + Supreme; Luxury hiệu ứng Premium + Luxury; Premium chỉ Premium.
create or replace function public.fco_name_effect(p_uid uuid) returns text language sql stable security definer set search_path = '' as $$
  select case public.fco_account_tier(w.user_id)
    when 'imperial' then w.name_effect
    when 'supreme' then case when not public.fco_imperial_effect(w.name_effect) then w.name_effect end
    when 'royal' then case when not public.fco_imperial_effect(w.name_effect) and not public.fco_supreme_effect(w.name_effect) then w.name_effect end
    when 'luxury' then case when not public.fco_imperial_effect(w.name_effect) and not public.fco_supreme_effect(w.name_effect) and not public.fco_royal_effect(w.name_effect) then w.name_effect end
    when 'premium' then case when not public.fco_imperial_effect(w.name_effect) and not public.fco_supreme_effect(w.name_effect) and not public.fco_royal_effect(w.name_effect)
                              and not public.fco_luxury_effect(w.name_effect) then w.name_effect end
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
                        'seraph', 'astral', 'inferno', 'abyss', 'kimlong', 'xichlong', 'thanhlong', 'tulong')
      then raise exception 'FCO_BAD_EFFECT' using errcode = '22023'; end if;
    if public.fco_imperial_effect(p_effect) and tier <> 'imperial' then raise exception 'FCO_IMPERIAL_ONLY' using errcode = 'P0001'; end if;
    if public.fco_supreme_effect(p_effect) and tier not in ('supreme', 'imperial') then raise exception 'FCO_SUPREME_ONLY' using errcode = 'P0001'; end if;
    if public.fco_royal_effect(p_effect) and tier not in ('royal', 'supreme', 'imperial') then raise exception 'FCO_ROYAL_ONLY' using errcode = 'P0001'; end if;
    if public.fco_luxury_effect(p_effect) and tier not in ('luxury', 'royal', 'supreme', 'imperial') then raise exception 'FCO_LUXURY_ONLY' using errcode = 'P0001'; end if;
  end if;
  update public.fco_wallets set name_effect = p_effect, updated_at = now() where user_id = uid;
  return public.fco_wallet_json(uid);
end;
$$;

-- Tên công khai của các HLV Imperial (đã nạp đủ mốc; không tính admin) — game gắn vương miện cạnh tên ở BXH, bảng đua, xem đội hình.
-- Bỏ tên bị che (…***) vì có thể trùng với người khác.
create or replace function public.fco_imperial_names() returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(s.n order by s.n), '[]'::jsonb)
    from (select public.fco_public_name(w.user_id) as n from public.fco_wallets w where w.imperial_at is not null) s
   where s.n is not null and s.n not like '%***'
$$;

-- ===== Bảo vệ nâng cấp bằng BP: 20 lượt / ngày, Imperial 30 =====
create table if not exists public.fco_protect_daily (
  user_id uuid not null references auth.users(id) on delete cascade,
  day date not null,
  used integer not null default 0 check (used >= 0),
  primary key (user_id, day)
);
alter table public.fco_protect_daily enable row level security;
revoke all on public.fco_protect_daily from public, anon, authenticated;

create or replace function public.fco_protect_day() returns date language sql stable set search_path = '' as $$ select (now() at time zone 'Asia/Ho_Chi_Minh')::date $$;
-- Mức chung và phần thêm của Imperial; fco_protect_limit_for(uid) = số lượt mỗi ngày của tài khoản đó.
create or replace function public.fco_protect_limit() returns integer language sql immutable set search_path = '' as $$ select 20 $$;
create or replace function public.fco_protect_imperial_bonus() returns integer language sql immutable set search_path = '' as $$ select 10 $$;
create or replace function public.fco_protect_limit_for(p_uid uuid) returns integer language sql stable security definer set search_path = '' as $$
  select public.fco_protect_limit() + case when public.fco_account_tier(p_uid) = 'imperial' then public.fco_protect_imperial_bonus() else 0 end
$$;

-- Như 202612210003: KHÔNG sửa thân hàm đập đang chạy. Chưa có fco_inv_upgrade_core (giới hạn đã gỡ bằng 202612220001) thì đổi tên bản đang chạy
-- thành core; đã có (0003 hoặc 202612220004) thì giữ nguyên core, chỉ thay hàm bọc.
do $$
begin
  if to_regprocedure('public.fco_inv_upgrade_core(text, text, text[], integer)') is null then
    if to_regprocedure('public.fco_inv_upgrade(text, text, text[], integer)') is null then
      raise exception 'Máy chủ chưa có fco_inv_upgrade: chạy 202611100013_fco_inventory_server.sql trước.';
    end if;
    alter function public.fco_inv_upgrade(text, text, text[], integer) rename to fco_inv_upgrade_core;
    raise notice 'Đã đổi tên fco_inv_upgrade → fco_inv_upgrade_core';
  else
    raise notice 'fco_inv_upgrade_core đã có từ trước, chỉ tạo lại hàm bọc';
  end if;
end $$;
revoke all on function public.fco_inv_upgrade_core(text, text, text[], integer) from public, anon, authenticated;

-- 1 lượt = 1 lần đập có p_protect > 0, dù thành công hay thất bại; đập lỗi thì lượt huỷ theo (cùng giao dịch).
create or replace function public.fco_inv_upgrade(p_catalog text, p_target text, p_materials text[], p_protect integer default 0) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare uid uuid := public.fco_require_user(); n integer; cap integer; res jsonb;
begin
  if coalesce(p_protect, 0) > 0 then
    cap := public.fco_protect_limit_for(uid);
    insert into public.fco_protect_daily as d (user_id, day, used) values (uid, public.fco_protect_day(), 1)
    on conflict (user_id, day) do update set used = d.used + 1 where d.used < cap
    returning used into n;
    if n is null then raise exception 'FCO_PROTECT_DAILY_LIMIT' using errcode = 'P0001'; end if;
  end if;
  res := public.fco_inv_upgrade_core(p_catalog, p_target, p_materials, p_protect);
  return case when n is null then res else res || jsonb_build_object('protectUsed', n, 'protectLimit', cap) end;
end;
$$;
revoke all on function public.fco_inv_upgrade(text, text, text[], integer) from public, anon;
grant execute on function public.fco_inv_upgrade(text, text, text[], integer) to authenticated;

create or replace function public.fco_protect_today() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare uid uuid := public.fco_require_user();
begin
  return jsonb_build_object(
    'used', coalesce((select d.used from public.fco_protect_daily d where d.user_id = uid and d.day = public.fco_protect_day()), 0),
    'limit', public.fco_protect_limit_for(uid), 'bonus', public.fco_protect_limit_for(uid) - public.fco_protect_limit());
end;
$$;
revoke all on function public.fco_protect_today() from public, anon;
grant execute on function public.fco_protect_today() to authenticated;

revoke all on function public.fco_imperial_topup_fc() from public, anon, authenticated;
revoke all on function public.fco_imperial_ledger_sync() from public, anon, authenticated;
revoke all on function public.fco_imperial_effect(text) from public, anon, authenticated;
revoke all on function public.fco_protect_day() from public, anon, authenticated;
revoke all on function public.fco_protect_limit() from public, anon, authenticated;
revoke all on function public.fco_protect_imperial_bonus() from public, anon, authenticated;
revoke all on function public.fco_protect_limit_for(uuid) from public, anon, authenticated;
revoke all on function public.fco_imperial_names() from public, anon;
grant execute on function public.fco_imperial_names() to authenticated;

notify pgrst, 'reload schema';
commit;

-- Kết quả (chỉ đọc): số tài khoản theo hạng, số tài khoản Imperial và số hàm còn nhắc 'supreme' mà chưa biết 'imperial' (phải là 0).
select (select jsonb_object_agg(tier, so) from (select public.fco_account_tier(w.user_id) tier, count(*) so from public.fco_wallets w group by 1) x) as "theo hạng",
       (select count(*) from public.fco_wallets w where w.imperial_at is not null) as "Imperial (nạp đủ 500.000 FC)",
       (select coalesce(string_agg(p.proname, ', '), '0') from pg_proc p join pg_namespace s on s.oid = p.pronamespace
         where s.nspname = 'public' and p.prokind = 'f' and p.prosrc like '%''supreme''%' and p.prosrc not like '%''imperial''%'
           and p.proname not in ('fco_supreme_ledger_sync')) as "hàm còn thiếu imperial";
