begin;

-- Góp ý của người chơi (người dùng 2026-12-26: "Tạo cho tôi nút góp ý, kế bên nút hộp quà").
--   · Người chơi gửi góp ý hoặc báo lỗi, 10–1.000 ký tự; mỗi lần cách nhau 10 giây, tối đa 10 lần trong 24 giờ.
--   · Người chơi chỉ thấy góp ý của chính mình và biết admin đã xem hay chưa.
--   · Admin xem nội dung, tên HLV, Gmail, màn hình lúc gửi; đánh dấu đã xem ở Quản trị → Góp ý.
-- Chạy lại được (không mất góp ý đã nhận). Không cần Đồng bộ dữ liệu.

create table if not exists public.fco_feedback (
  id bigserial primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('idea', 'bug')),
  body text not null check (char_length(body) between 10 and 1000),
  page text,
  sent_at timestamptz not null default now(),
  seen_at timestamptz,
  seen_by uuid
);
create index if not exists fco_feedback_user on public.fco_feedback(user_id, id desc);
create index if not exists fco_feedback_new on public.fco_feedback(id desc) where seen_at is null;
alter table public.fco_feedback enable row level security;
revoke all on public.fco_feedback from public, anon, authenticated;
revoke all on sequence public.fco_feedback_id_seq from public, anon, authenticated;

-- ===== Người chơi =====
create or replace function public.fco_feedback_me() returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare uid uuid := public.fco_require_user();
begin
  return jsonb_build_object(
    'left', greatest(0, 10 - (select count(*) from public.fco_feedback f where f.user_id = uid and f.sent_at > now() - interval '24 hours')),
    'items', coalesce((select jsonb_agg(jsonb_build_object('id', q.id, 'kind', q.kind, 'body', q.body, 'at', floor(extract(epoch from q.sent_at) * 1000)::bigint, 'seen', q.seen_at is not null) order by q.id desc)
      from (select * from public.fco_feedback f where f.user_id = uid order by f.id desc limit 20) q), '[]'::jsonb));
end;
$$;

create or replace function public.fco_feedback_send(p_kind text, p_body text, p_page text default null) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare uid uuid := public.fco_require_user(); v text;
begin
  if p_kind is null or p_kind not in ('idea', 'bug') then raise exception 'Invalid option' using errcode = '22023'; end if;
  if char_length(coalesce(p_body, '')) > 4000 then raise exception 'FCO_FEEDBACK_BODY' using errcode = '22023'; end if;
  -- Bỏ ký tự ẩn / đảo chiều chữ và ký tự điều khiển, giữ xuống dòng (tối đa 1 dòng trống liền nhau).
  v := replace(normalize(coalesce(p_body, ''), NFC), E'\r\n', E'\n');
  v := regexp_replace(v, '[\u200B-\u200F\u202A-\u202E\u2060-\u2069\uFEFF]', '', 'g');
  v := regexp_replace(v, '[\u0001-\u0009\u000B-\u001F\u007F]', ' ', 'g');
  v := btrim(regexp_replace(v, '\n\s*\n\s*', E'\n\n', 'g'), E' \n');
  if char_length(v) not between 10 and 1000 then raise exception 'FCO_FEEDBACK_BODY' using errcode = '22023'; end if;
  perform pg_advisory_xact_lock(hashtextextended('fco_feedback:' || uid::text, 0));
  if exists (select 1 from public.fco_feedback f where f.user_id = uid and f.sent_at > clock_timestamp() - interval '10 seconds') then raise exception 'FCO_FEEDBACK_TOO_FAST' using errcode = 'P0001'; end if;
  if (select count(*) from public.fco_feedback f where f.user_id = uid and f.sent_at > clock_timestamp() - interval '24 hours') >= 10 then raise exception 'FCO_FEEDBACK_LIMIT' using errcode = 'P0001'; end if;
  insert into public.fco_feedback(user_id, kind, body, page, sent_at)
    values (uid, p_kind, v, case when p_page ~ '^[a-z0-9-]{1,20}$' then p_page end, clock_timestamp());
  return public.fco_feedback_me();
end;
$$;

-- ===== Admin =====
-- p_new: chỉ góp ý chưa xem. p_search: nội dung, tên HLV hoặc Gmail.
create or replace function public.fco_admin_feedback_list(p_new boolean default true, p_kind text default null, p_search text default null, p_limit integer default 50, p_before bigint default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  q text := nullif(lower(btrim(normalize(coalesce(p_search, ''), NFC))), '');
  size integer := least(greatest(coalesce(p_limit, 50), 1), 200);
  matched bigint; items jsonb;
begin
  perform public.fco_require_admin();
  with hit as (
    select f.*, public.fco_login_name(u.email) as login,
      case when lower(u.email) like '%@players.fco.invalid' then null else u.email end as email,
      coalesce((select d.name from public.fco_display_names d where d.user_id = u.id), nullif(btrim(u.raw_user_meta_data->>'display_name'), '')) as coach
    from public.fco_feedback f join auth.users u on u.id = f.user_id
    where (not coalesce(p_new, true) or f.seen_at is null) and (p_kind is null or f.kind = p_kind)
  ), found as (
    select * from hit h where q is null or strpos(lower(h.body), q) > 0 or strpos(lower(h.login), q) > 0 or strpos(lower(coalesce(h.coach, '')), q) > 0
  ), page as (select * from found where p_before is null or id < p_before order by id desc limit size)
  select (select count(*) from found where p_before is null or id < p_before), coalesce((select jsonb_agg(jsonb_build_object('id', p.id, 'kind', p.kind, 'body', p.body, 'page', p.page,
      'at', floor(extract(epoch from p.sent_at) * 1000)::bigint, 'seen', p.seen_at is not null, 'user', p.user_id, 'coach', p.coach, 'login', p.login, 'email', p.email) order by p.id desc) from page p), '[]'::jsonb)
    into matched, items;
  return jsonb_build_object('new', (select count(*) from public.fco_feedback where seen_at is null), 'total', (select count(*) from public.fco_feedback), 'matched', matched, 'rows', items);
end;
$$;

-- Trả số góp ý còn chưa xem.
create or replace function public.fco_admin_feedback_seen(p_id bigint, p_seen boolean default true) returns bigint language plpgsql security definer set search_path = '' as $$
declare admin_id uuid := public.fco_require_admin();
begin
  update public.fco_feedback set seen_at = case when p_seen then coalesce(seen_at, now()) end, seen_by = case when p_seen then coalesce(seen_by, admin_id) end where id = p_id;
  if not found then raise exception 'FCO_FEEDBACK_GONE' using errcode = 'P0001'; end if;
  return (select count(*) from public.fco_feedback where seen_at is null);
end;
$$;
create or replace function public.fco_admin_feedback_new() returns bigint language plpgsql security definer set search_path = '' as $$
begin
  perform public.fco_require_admin();
  return (select count(*) from public.fco_feedback where seen_at is null);
end;
$$;

revoke all on function public.fco_feedback_me(), public.fco_feedback_send(text, text, text), public.fco_admin_feedback_list(boolean, text, text, integer, bigint), public.fco_admin_feedback_seen(bigint, boolean), public.fco_admin_feedback_new() from public, anon;
grant execute on function public.fco_feedback_me(), public.fco_feedback_send(text, text, text), public.fco_admin_feedback_list(boolean, text, text, integer, bigint), public.fco_admin_feedback_seen(bigint, boolean), public.fco_admin_feedback_new() to authenticated;

notify pgrst, 'reload schema';

commit;

-- Kết quả (chỉ đọc): "đã cài" phải là true.
select to_regprocedure('public.fco_feedback_send(text, text, text)') is not null and to_regprocedure('public.fco_admin_feedback_new()') is not null as "đã cài", (select count(*) from public.fco_feedback) as "góp ý đã nhận";
