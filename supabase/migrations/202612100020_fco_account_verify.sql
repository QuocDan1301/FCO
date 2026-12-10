begin;

-- Mã xác nhận tài khoản (người dùng 2026-12-10: "Từ giờ sẽ hiện 1 pop up thông báo ngay khi người chơi vừa vào game, cần mã xác nhận
-- tài khoản từ admin, mã xác nhận sẽ do admin tự tạo ở trang quản trị" + "Thêm cả nút zalo để người chơi liên hệ").
-- Người dùng chốt: MỌI tài khoản chưa xác nhận (cũ lẫn mới) phải nhập mã 1 lần; mã dùng 1 lần, ai nhập trước được; chặn hẳn tới khi nhập đúng.
--   · Admin (fco_admins) luôn được miễn.
--   · fco_verify_codes: CHỈ lưu mã băm sha256('fco-verify:' || MÃ) — mã nguyên văn chỉ hiện cho admin đúng lúc tạo. Mỗi mã xác nhận đúng
--     1 tài khoản (used_by) rồi hết hiệu lực.
--   · fco_verified_accounts: tài khoản đã xác nhận (xoá tài khoản thì xoá theo).
--   · Sai 5 lần trong 15 phút thì khoá nhập 15 phút (chống dò mã).
--   · fco_verify_config.required: công tắc cho admin (mặc định BẬT). Tắt thì không ai bị hỏi mã.
--   · fco_require_user (202611080012_fco_account_pause.sql) thêm 1 bước: tài khoản chưa xác nhận bị từ chối mọi thao tác game
--     ('FCO_NOT_VERIFIED') — không lách được bằng cách bỏ qua popup. Hàm nhập mã dùng fco_require_account nên vẫn gọi được.
--   · fco_maintenance_state (game hỏi mỗi 30 giây) trả thêm 'verified' → game hiện popup nhập mã ngay sau đăng nhập.
-- Admin: fco_admin_verify_codes / _create / _delete / _required (cần mã 2 lớp như mọi lệnh admin).
-- Chạy sau 202612100019_fco_goat_all.sql. Chạy lại được.

create table if not exists public.fco_verify_codes (
  code_hash text primary key check (code_hash ~ '^[0-9a-f]{64}$'),
  hint text not null,
  note text not null default '' check (char_length(note) <= 200),
  created_at timestamptz not null default now(),
  created_by uuid references auth.users(id) on delete set null,
  used_by uuid references auth.users(id) on delete set null,
  used_at timestamptz
);
create index if not exists fco_verify_codes_created on public.fco_verify_codes(created_at desc);
create table if not exists public.fco_verified_accounts (
  user_id uuid primary key references auth.users(id) on delete cascade,
  verified_at timestamptz not null default now(),
  code_hint text
);
create table if not exists public.fco_verify_fails (
  user_id uuid primary key references auth.users(id) on delete cascade,
  fails integer not null default 0 check (fails >= 0),
  first_at timestamptz not null default now(),
  locked_until timestamptz
);
create table if not exists public.fco_verify_config (
  id integer primary key default 1 check (id = 1),
  required boolean not null default true
);
insert into public.fco_verify_config (id, required) values (1, true) on conflict (id) do nothing;
alter table public.fco_verify_codes enable row level security;
alter table public.fco_verified_accounts enable row level security;
alter table public.fco_verify_fails enable row level security;
alter table public.fco_verify_config enable row level security;
revoke all on public.fco_verify_codes, public.fco_verified_accounts, public.fco_verify_fails, public.fco_verify_config from anon, authenticated;

-- Đã được vào game chưa: admin / đã xác nhận / admin tắt yêu cầu.
create or replace function public.fco_verify_ok(p_uid uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select p_uid is not null and (
    not coalesce((select required from public.fco_verify_config where id = 1), true)
    or exists (select 1 from public.fco_admins a where a.user_id = p_uid)
    or exists (select 1 from public.fco_verified_accounts v where v.user_id = p_uid))
$$;
revoke all on function public.fco_verify_ok(uuid) from public, anon, authenticated;

-- Chuẩn hoá mã người chơi gõ: bỏ dấu cách / gạch nối, viết hoa → băm.
create or replace function public.fco_verify_hash(p_code text) returns text language sql immutable set search_path = '' as $$
  select encode(extensions.digest('fco-verify:' || upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g')), 'sha256'), 'hex')
$$;
revoke all on function public.fco_verify_hash(text) from public, anon, authenticated;

-- Chép từ 202611080012_fco_account_pause.sql, thêm bước xác nhận tài khoản (sau tạm dừng / bảo trì, admin vẫn miễn).
create or replace function public.fco_require_user() returns uuid language plpgsql stable set search_path = '' as $$
declare uid uuid := public.fco_require_account();
begin
  if not exists (select 1 from public.fco_admins where user_id = uid) then
    if exists (select 1 from public.fco_account_pauses where user_id = uid) then raise exception 'FCO_ACCOUNT_PAUSED' using errcode = 'P0001'; end if;
    if exists (select 1 from public.fco_maintenance where id = 1 and enabled) then raise exception 'FCO_MAINTENANCE' using errcode = 'P0001'; end if;
    if not public.fco_verify_ok(uid) then raise exception 'FCO_NOT_VERIFIED' using errcode = 'P0001'; end if;
  end if;
  return uid;
end;
$$;

-- Chép từ 202611080012_fco_account_pause.sql, thêm 'verified' (chưa đăng nhập: false — màn đăng nhập không dùng tới).
create or replace function public.fco_maintenance_state() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('enabled', m.enabled, 'message', m.message,
    'bypass', exists (select 1 from public.fco_admins a where a.user_id = auth.uid()),
    'paused', exists (select 1 from public.fco_account_pauses p where p.user_id = auth.uid()),
    'verified', public.fco_verify_ok(auth.uid()))
  from public.fco_maintenance m where m.id = 1
$$;
revoke all on function public.fco_maintenance_state() from public, anon;
grant execute on function public.fco_maintenance_state() to anon, authenticated;

-- Người chơi nhập mã. Sai không báo lỗi (trả ok=false) để số lần sai được ghi lại.
create or replace function public.fco_verify_redeem(p_code text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := public.fco_require_account(); h text; got text; f public.fco_verify_fails; used boolean; n integer;
  WINDOW_ interval := interval '15 minutes'; MAX_FAILS integer := 5;
begin
  if public.fco_verify_ok(uid) then return jsonb_build_object('ok', true); end if;
  insert into public.fco_verify_fails (user_id, fails) values (uid, 0) on conflict (user_id) do nothing;
  select * into f from public.fco_verify_fails where user_id = uid for update;
  if f.locked_until is not null and f.locked_until > now() then
    return jsonb_build_object('ok', false, 'reason', 'locked', 'lockedUntil', floor(extract(epoch from f.locked_until) * 1000)::bigint);
  end if;
  h := public.fco_verify_hash(p_code);
  update public.fco_verify_codes set used_by = uid, used_at = now() where code_hash = h and used_by is null returning hint into got;
  if got is not null then
    insert into public.fco_verified_accounts (user_id, code_hint) values (uid, got) on conflict (user_id) do nothing;
    delete from public.fco_verify_fails where user_id = uid;
    return jsonb_build_object('ok', true);
  end if;
  used := exists (select 1 from public.fco_verify_codes where code_hash = h);
  n := case when f.first_at < now() - WINDOW_ or f.fails = 0 then 1 else f.fails + 1 end;
  if n >= MAX_FAILS then
    update public.fco_verify_fails set fails = 0, first_at = now(), locked_until = now() + WINDOW_ where user_id = uid;
    return jsonb_build_object('ok', false, 'reason', case when used then 'used' else 'wrong' end, 'left', 0,
      'lockedUntil', floor(extract(epoch from now() + WINDOW_) * 1000)::bigint);
  end if;
  update public.fco_verify_fails set fails = n, first_at = case when n = 1 then now() else first_at end, locked_until = null where user_id = uid;
  return jsonb_build_object('ok', false, 'reason', case when used then 'used' else 'wrong' end, 'left', MAX_FAILS - n);
end;
$$;
revoke all on function public.fco_verify_redeem(text) from public, anon;
grant execute on function public.fco_verify_redeem(text) to authenticated;

-- ── Admin ──
create or replace function public.fco_admin_verify_list() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'required', coalesce((select required from public.fco_verify_config where id = 1), true),
    'verified', (select count(*) from public.fco_verified_accounts),
    'unverified', (select count(*) from auth.users u where not exists (select 1 from public.fco_verified_accounts v where v.user_id = u.id)
                     and not exists (select 1 from public.fco_admins a where a.user_id = u.id)),
    'codes', coalesce((select jsonb_agg(jsonb_build_object('hash', c.code_hash, 'hint', c.hint, 'note', c.note,
                 'created', floor(extract(epoch from c.created_at) * 1000)::bigint,
                 'usedBy', case when c.used_at is null then null else coalesce(public.fco_login_name(u.email), 'tài khoản đã xoá') end,
                 'usedAt', case when c.used_at is null then null else floor(extract(epoch from c.used_at) * 1000)::bigint end)
               order by c.created_at desc, c.hint)
               from (select * from public.fco_verify_codes order by created_at desc limit 500) c left join auth.users u on u.id = c.used_by), '[]'::jsonb))
$$;
revoke all on function public.fco_admin_verify_list() from public, anon, authenticated;

create or replace function public.fco_admin_verify_codes() returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  perform public.fco_require_admin();
  return public.fco_admin_verify_list();
end;
$$;

-- Tạo p_count mã mới (1–100), trả về mã nguyên văn ĐÚNG MỘT LẦN ('created'). Mã 10 ký tự (bỏ 0/O, 1/I dễ nhầm), hiện dạng XXXXX-XXXXX.
create or replace function public.fco_admin_verify_create(p_count integer, p_note text default '') returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  admin_id uuid := public.fco_require_admin(); abc text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  out_codes text[] := '{}'; raw bytea; code text; k integer; i integer; made integer := 0;
begin
  if p_count is null or p_count < 1 or p_count > 100 then raise exception 'FCO_BAD_COUNT' using errcode = '22023'; end if;
  if char_length(coalesce(p_note, '')) > 200 then raise exception 'FCO_BAD_NOTE' using errcode = '22023'; end if;
  for k in 1 .. p_count * 3 loop
    exit when made >= p_count;
    raw := extensions.gen_random_bytes(10); code := '';
    for i in 0 .. 9 loop code := code || substr(abc, (get_byte(raw, i) % 32) + 1, 1); end loop;
    insert into public.fco_verify_codes (code_hash, hint, note, created_by)
    values (public.fco_verify_hash(code), left(code, 3) || '…' || right(code, 2), coalesce(trim(p_note), ''), admin_id)
    on conflict (code_hash) do nothing;
    if found then made := made + 1; out_codes := out_codes || (left(code, 5) || '-' || right(code, 5)); end if;
  end loop;
  return public.fco_admin_verify_list() || jsonb_build_object('created', to_jsonb(out_codes));
end;
$$;

-- Xoá mã CHƯA dùng (mã đã dùng giữ làm lịch sử).
create or replace function public.fco_admin_verify_delete(p_hash text) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  perform public.fco_require_admin();
  delete from public.fco_verify_codes where code_hash = p_hash and used_by is null and used_at is null;
  return public.fco_admin_verify_list();
end;
$$;

create or replace function public.fco_admin_verify_required(p_required boolean) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  perform public.fco_require_admin();
  if p_required is null then raise exception 'Invalid option' using errcode = '22023'; end if;
  update public.fco_verify_config set required = p_required where id = 1;
  return public.fco_admin_verify_list();
end;
$$;

revoke all on function public.fco_admin_verify_codes(), public.fco_admin_verify_create(integer, text), public.fco_admin_verify_delete(text),
  public.fco_admin_verify_required(boolean) from public, anon;
grant execute on function public.fco_admin_verify_codes(), public.fco_admin_verify_create(integer, text), public.fco_admin_verify_delete(text),
  public.fco_admin_verify_required(boolean) to authenticated;

notify pgrst, 'reload schema';

commit;
