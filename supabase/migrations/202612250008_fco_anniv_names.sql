begin;

-- Mùa kỷ niệm TFC VIP (người dùng 2026-12-25): người chơi nhập tên cầu thủ muốn thêm vào mùa thẻ kỷ niệm sắp tới.
--   · Mỗi lần gửi đúng 1 cầu thủ, gửi xong mới nhập người tiếp theo; không giới hạn số cầu thủ mỗi tài khoản. Cùng tài khoản không gửi trùng tên.
--   · Admin thấy tên cầu thủ, tên HLV, Gmail đầy đủ và giờ gửi; bật / tắt nhận tên ở trang Quản trị. Mặc định đang TẮT.
--   · Người chơi chỉ thấy tên do chính mình gửi, không thấy tên hay Gmail của người khác.
-- Chạy lại được (không mất dữ liệu đã nhận). Không cần Đồng bộ dữ liệu.

create table if not exists public.fco_anniv_config (
  id integer primary key check (id = 1),
  enabled boolean not null default false,
  updated_at timestamptz not null default now(),
  updated_by uuid
);
insert into public.fco_anniv_config(id) values (1) on conflict (id) do nothing;
create table if not exists public.fco_anniv_names (
  id bigserial primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 2 and 40),
  name_key text not null,
  sent_at timestamptz not null default now(),
  unique (user_id, name_key)
);
create index if not exists fco_anniv_names_user on public.fco_anniv_names(user_id, id desc);
create index if not exists fco_anniv_names_key on public.fco_anniv_names(name_key);
alter table public.fco_anniv_config enable row level security;
alter table public.fco_anniv_names enable row level security;
revoke all on public.fco_anniv_config, public.fco_anniv_names from public, anon, authenticated;
revoke all on sequence public.fco_anniv_names_id_seq from public, anon, authenticated;

-- ===== Người chơi =====
create or replace function public.fco_anniv_me() returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare uid uuid := public.fco_require_user();
begin
  return jsonb_build_object(
    'enabled', coalesce((select c.enabled from public.fco_anniv_config c where c.id = 1), false),
    'total', (select count(*) from public.fco_anniv_names n where n.user_id = uid),
    'names', coalesce((select jsonb_agg(jsonb_build_object('id', q.id, 'name', q.name, 'at', floor(extract(epoch from q.sent_at) * 1000)::bigint) order by q.id desc)
      from (select * from public.fco_anniv_names n where n.user_id = uid order by n.id desc limit 100) q), '[]'::jsonb));
end;
$$;

create or replace function public.fco_anniv_send(p_name text) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare uid uuid := public.fco_require_user(); v text;
begin
  if not coalesce((select c.enabled from public.fco_anniv_config c where c.id = 1 for share), false) then raise exception 'FCO_ANNIV_CLOSED' using errcode = 'P0001'; end if;
  if char_length(coalesce(p_name, '')) > 200 then raise exception 'FCO_ANNIV_NAME' using errcode = '22023'; end if;
  if p_name ~ '[,;/|\n\r]' then raise exception 'FCO_ANNIV_ONE' using errcode = '22023'; end if;
  -- Bỏ ký tự ẩn / đảo chiều chữ, gộp khoảng trắng.
  v := btrim(regexp_replace(regexp_replace(normalize(coalesce(p_name, ''), NFC), '[\u200B-\u200F\u202A-\u202E\u2060-\u2069\uFEFF]', '', 'g'), '\s+', ' ', 'g'));
  if char_length(v) not between 2 and 40 or v ~ '[[:cntrl:]<>]' or v ~ '^[ -@\[-`{-~]*$' then raise exception 'FCO_ANNIV_NAME' using errcode = '22023'; end if;
  perform pg_advisory_xact_lock(hashtextextended('fco_anniv:' || uid::text, 0));
  if exists (select 1 from public.fco_anniv_names n where n.user_id = uid and n.sent_at > clock_timestamp() - interval '1 second') then raise exception 'FCO_ANNIV_TOO_FAST' using errcode = 'P0001'; end if;
  insert into public.fco_anniv_names(user_id, name, name_key, sent_at) values (uid, v, lower(v), clock_timestamp()) on conflict (user_id, name_key) do nothing;
  if not found then raise exception 'FCO_ANNIV_DUP' using errcode = 'P0001'; end if;
  return public.fco_anniv_me();
end;
$$;

-- ===== Admin =====
-- p_search tìm theo tên cầu thủ, tên HLV hoặc Gmail. 'same' = số tài khoản cùng gửi tên đó.
create or replace function public.fco_admin_anniv_list(p_search text default null, p_limit integer default 100, p_offset integer default 0) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  q text := nullif(lower(btrim(normalize(coalesce(p_search, ''), NFC))), '');
  size integer := least(greatest(coalesce(p_limit, 100), 1), 200); skipped integer := greatest(coalesce(p_offset, 0), 0);
  matched bigint; items jsonb;
begin
  perform public.fco_require_admin();
  with rows as (
    select n.id, n.name, n.name_key, n.sent_at, n.user_id, public.fco_login_name(u.email) as login,
      case when lower(u.email) like '%@players.fco.invalid' then null else u.email end as email,
      coalesce((select d.name from public.fco_display_names d where d.user_id = u.id), nullif(btrim(u.raw_user_meta_data->>'display_name'), '')) as coach
    from public.fco_anniv_names n join auth.users u on u.id = n.user_id
  ), hit as (
    select * from rows r where q is null or strpos(r.name_key, q) > 0 or strpos(r.login, q) > 0 or strpos(lower(coalesce(r.coach, '')), q) > 0
  ), page as (select * from hit order by id desc limit size offset skipped)
  select (select count(*) from hit), coalesce((select jsonb_agg(jsonb_build_object('id', p.id, 'name', p.name, 'at', floor(extract(epoch from p.sent_at) * 1000)::bigint,
      'user', p.user_id, 'coach', p.coach, 'login', p.login, 'email', p.email,
      'same', (select count(*) from public.fco_anniv_names x where x.name_key = p.name_key)) order by p.id desc) from page p), '[]'::jsonb)
    into matched, items;
  return jsonb_build_object('enabled', coalesce((select c.enabled from public.fco_anniv_config c where c.id = 1), false),
    'total', (select count(*) from public.fco_anniv_names), 'people', (select count(distinct n.user_id) from public.fco_anniv_names n),
    'players', (select count(distinct n.name_key) from public.fco_anniv_names n), 'matched', matched, 'rows', items);
end;
$$;

create or replace function public.fco_admin_anniv_toggle(p_on boolean) returns boolean language plpgsql security definer set search_path = '' as $$
declare admin_id uuid := public.fco_require_admin();
begin
  if p_on is null then raise exception 'Invalid option' using errcode = '22023'; end if;
  insert into public.fco_anniv_config(id, enabled, updated_at, updated_by) values (1, p_on, now(), admin_id)
    on conflict (id) do update set enabled = excluded.enabled, updated_at = excluded.updated_at, updated_by = excluded.updated_by;
  return p_on;
end;
$$;

revoke all on function public.fco_anniv_me(), public.fco_anniv_send(text), public.fco_admin_anniv_list(text, integer, integer), public.fco_admin_anniv_toggle(boolean) from public, anon;
grant execute on function public.fco_anniv_me(), public.fco_anniv_send(text), public.fco_admin_anniv_list(text, integer, integer), public.fco_admin_anniv_toggle(boolean) to authenticated;

notify pgrst, 'reload schema';

commit;

-- Kết quả (chỉ đọc): "đã cài" phải là true; "đang nhận" là false cho tới khi admin bật.
select to_regprocedure('public.fco_anniv_send(text)') is not null as "đã cài", (select enabled from public.fco_anniv_config where id = 1) as "đang nhận tên";
