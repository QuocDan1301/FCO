begin;

-- Sự kiện "Tạo thẻ cầu thủ của bạn" (người dùng 2026-12-25): người chơi điền thông tin thẻ ngay trên trang sự kiện thay vì nhắn Zalo, trang hiện số lượt tạo thẻ.
--   · fco_mycard_requests: tên, OVR, vị trí, mùa, 1 chỉ số ẩn vàng, ghi chú. Mỗi loại vé tối đa một thông tin đang mở; còn mở thì sửa được.
--   · fco_mycard_photos: ảnh khuôn mặt (webp / jpeg / png, tối đa 1,5 MB, máy người chơi đã thu nhỏ). Để bảng riêng nên danh sách không phải đọc ảnh.
--   · Chỉ gửi được khi còn lượt của loại vé đó; gửi thông tin chưa trừ lượt. Admin bấm "Đã tạo thẻ" thì trừ lượt và đóng thông tin; "Trả lại vé" thì mở lại.
--   · Admin có thể yêu cầu sửa kèm lý do (vd. ảnh mờ).
-- Chạy sau 202612160014_fco_mycard_reset_on_use.sql. Chạy lại được. Không cần Đồng bộ dữ liệu.

do $$ begin
  if to_regclass('public.fco_mycard_resets') is null then raise exception 'Chạy 202612160014_fco_mycard_reset_on_use.sql trước.'; end if;
end $$;

create table if not exists public.fco_mycard_requests (
  id bigserial primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('normal', 'universal')),
  status text not null default 'pending' check (status in ('pending', 'returned', 'done')),
  name text not null check (char_length(name) between 1 and 24),
  ovr integer not null check (ovr between 60 and 200),
  pos text not null check (pos in ('ST', 'CF', 'LW', 'RW', 'CAM', 'LM', 'RM', 'CM', 'CDM', 'LWB', 'RWB', 'LB', 'RB', 'CB', 'GK')),
  season text not null check (season ~ '^[a-z0-9]{1,16}$'),
  gold text not null check (gold ~ '^[0-9]{1,3}$'),
  note text not null default '' check (char_length(note) <= 200),
  reason text not null default '' check (char_length(reason) <= 200),
  sent_at timestamptz not null default now(),
  closed_at timestamptz,
  closed_by uuid
);
create unique index if not exists fco_mycard_requests_open on public.fco_mycard_requests(user_id, kind) where status <> 'done';
create index if not exists fco_mycard_requests_user on public.fco_mycard_requests(user_id, kind, id desc);
create table if not exists public.fco_mycard_photos (
  request_id bigint primary key references public.fco_mycard_requests(id) on delete cascade,
  mime text not null check (mime in ('image/webp', 'image/jpeg', 'image/png')),
  data bytea not null check (octet_length(data) between 100 and 1500000)
);
alter table public.fco_mycard_requests enable row level security;
alter table public.fco_mycard_photos enable row level security;
revoke all on public.fco_mycard_requests, public.fco_mycard_photos from public, anon, authenticated;
revoke all on sequence public.fco_mycard_requests_id_seq from public, anon, authenticated;

-- Thông tin mới nhất của từng loại vé.
create or replace function public.fco_mycard_requests_of(p_uid uuid) returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', q.id, 'kind', q.kind, 'status', q.status, 'name', q.name, 'ovr', q.ovr, 'pos', q.pos, 'season', q.season,
      'gold', q.gold, 'note', q.note, 'reason', q.reason, 'at', floor(extract(epoch from q.sent_at) * 1000)::bigint,
      'photo', exists (select 1 from public.fco_mycard_photos f where f.request_id = q.id)) order by q.kind), '[]'::jsonb)
  from (select distinct on (kind) * from public.fco_mycard_requests where user_id = p_uid order by kind, id desc) q
$$;
revoke all on function public.fco_mycard_requests_of(uuid) from public, anon, authenticated;

-- Như 202612160014, thêm requests (người chơi và admin cùng dùng).
create or replace function public.fco_mycard_row(p_uid uuid) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'fc', f.fc, 'maxOvr', public.fco_mycard_max_ovr(f.fc), 'tier', public.fco_account_tier(p_uid), 'universal', public.fco_mycard_universal(p_uid),
    'requests', public.fco_mycard_requests_of(p_uid),
    'resetAt', (select floor(extract(epoch from r.reset_at) * 1000)::bigint from public.fco_mycard_resets r where r.user_id = p_uid),
    'normalUsed', (select jsonb_build_object('ovr', u.ovr, 'at', floor(extract(epoch from u.used_at) * 1000)::bigint) from public.fco_mycard_uses u where u.user_id = p_uid and u.kind = 'normal'),
    'universalUsed', (select jsonb_build_object('ovr', u.ovr, 'at', floor(extract(epoch from u.used_at) * 1000)::bigint) from public.fco_mycard_uses u where u.user_id = p_uid and u.kind = 'universal'))
  from (select public.fco_mycard_fc(p_uid) as fc) f
$$;
revoke all on function public.fco_mycard_row(uuid) from public, anon, authenticated;

-- Người chơi gửi / sửa thông tin. p_photo = chuỗi data:image/…;base64,… ; null = giữ ảnh đã gửi.
create or replace function public.fco_mycard_submit(p_kind text, p_info jsonb, p_photo text default null) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  uid uuid := public.fco_require_user(); r jsonb; q public.fco_mycard_requests; rid bigint; top integer;
  v_name text := btrim(coalesce(p_info->>'name', '')); v_note text := btrim(coalesce(p_info->>'note', '')); v_pos text := p_info->>'pos';
  v_season text := p_info->>'season'; v_gold text := p_info->>'gold'; v_ovr integer; v_mime text; v_data bytea; v_head text;
begin
  if p_kind is null or p_kind not in ('normal', 'universal') then raise exception 'FCO_MYCARD_INFO' using errcode = '22023'; end if;
  perform pg_advisory_xact_lock(hashtextextended('fco_mycard:' || uid::text, 0));
  r := public.fco_mycard_row(uid);
  if p_kind = 'normal' then top := (r->>'maxOvr')::integer;
  elsif (r->>'universal')::boolean and jsonb_typeof(r->'universalUsed') = 'null' then top := 200; end if;
  if top is null then raise exception 'FCO_MYCARD_NO_TURN' using errcode = 'P0001'; end if;
  if coalesce(p_info->>'ovr', '') !~ '^[0-9]{2,3}$' then raise exception 'FCO_MYCARD_INFO' using errcode = '22023'; end if;
  v_ovr := (p_info->>'ovr')::integer;
  if v_ovr > top then raise exception 'FCO_MYCARD_OVR' using errcode = '22023'; end if;
  if v_ovr < 60 or char_length(v_name) not between 1 and 24 or char_length(v_note) > 200 or v_name ~ '[[:cntrl:]]'
     or coalesce(v_pos, '') not in ('ST', 'CF', 'LW', 'RW', 'CAM', 'LM', 'RM', 'CM', 'CDM', 'LWB', 'RWB', 'LB', 'RB', 'CB', 'GK')
     or coalesce(v_season, '') !~ '^[a-z0-9]{1,16}$' or coalesce(v_gold, '') !~ '^[0-9]{1,3}$' then raise exception 'FCO_MYCARD_INFO' using errcode = '22023'; end if;
  select * into q from public.fco_mycard_requests where user_id = uid and kind = p_kind and status <> 'done' for update;
  if q.id is not null and q.sent_at > now() - interval '5 seconds' then raise exception 'FCO_MYCARD_TOO_FAST' using errcode = 'P0001'; end if;
  if p_photo is not null then
    if char_length(p_photo) > 2000100 then raise exception 'FCO_MYCARD_PHOTO' using errcode = '22023'; end if;
    v_mime := substring(p_photo from '^data:(image/(?:webp|jpeg|png));base64,');
    if v_mime is null then raise exception 'FCO_MYCARD_PHOTO' using errcode = '22023'; end if;
    begin v_data := decode(substr(p_photo, strpos(p_photo, ',') + 1), 'base64');
    exception when others then raise exception 'FCO_MYCARD_PHOTO' using errcode = '22023'; end;
    -- Nội dung phải đúng là ảnh loại đã khai, không chỉ tin phần đầu chuỗi.
    v_head := encode(substr(v_data, 1, 12), 'hex');
    if octet_length(v_data) not between 100 and 1500000 or not (case v_mime when 'image/jpeg' then v_head like 'ffd8ff%' when 'image/png' then v_head like '89504e470d0a1a0a%'
         else v_head like '52494646________57454250' end) then raise exception 'FCO_MYCARD_PHOTO' using errcode = '22023'; end if;
  elsif q.id is null or not exists (select 1 from public.fco_mycard_photos where request_id = q.id) then raise exception 'FCO_MYCARD_PHOTO' using errcode = '22023'; end if;
  if q.id is null then
    insert into public.fco_mycard_requests(user_id, kind, name, ovr, pos, season, gold, note) values (uid, p_kind, v_name, v_ovr, v_pos, v_season, v_gold, v_note) returning id into rid;
    -- Ảnh của thẻ đã tạo xong trước đó không cần giữ nữa.
    delete from public.fco_mycard_photos f using public.fco_mycard_requests o where f.request_id = o.id and o.user_id = uid and o.kind = p_kind and o.status = 'done';
  else
    rid := q.id;
    update public.fco_mycard_requests set name = v_name, ovr = v_ovr, pos = v_pos, season = v_season, gold = v_gold, note = v_note, status = 'pending', reason = '', sent_at = now() where id = rid;
  end if;
  if v_data is not null then
    insert into public.fco_mycard_photos(request_id, mime, data) values (rid, v_mime, v_data) on conflict (request_id) do update set mime = excluded.mime, data = excluded.data;
  end if;
  return public.fco_mycard_me();
end;
$$;

create or replace function public.fco_mycard_photo_url(p_id bigint) returns text language sql stable security definer set search_path = '' as $$
  select 'data:' || f.mime || ';base64,' || replace(encode(f.data, 'base64'), E'\n', '') from public.fco_mycard_photos f where f.request_id = p_id
$$;
revoke all on function public.fco_mycard_photo_url(bigint) from public, anon, authenticated;

-- Ảnh của chính mình (xem lại khi sửa).
create or replace function public.fco_mycard_photo(p_id bigint) returns text language plpgsql stable security definer set search_path = '' as $$
declare uid uuid := public.fco_require_user();
begin
  if not exists (select 1 from public.fco_mycard_requests where id = p_id and user_id = uid) then return null; end if;
  return public.fco_mycard_photo_url(p_id);
end;
$$;

-- ===== Admin =====
create or replace function public.fco_admin_mycard_photo(p_id bigint) returns text language plpgsql security definer set search_path = '' as $$
begin
  perform public.fco_require_admin();
  return public.fco_mycard_photo_url(p_id);
end;
$$;
-- Số thông tin đang chờ tạo thẻ (huy hiệu ở trang Quản trị).
create or replace function public.fco_admin_mycard_pending() returns integer language plpgsql security definer set search_path = '' as $$
begin
  perform public.fco_require_admin();
  return (select count(*) from public.fco_mycard_requests where status = 'pending')::integer;
end;
$$;

-- Như 202612100021, thêm người có thông tin đang mở.
create or replace function public.fco_admin_mycard_list() returns jsonb language plpgsql security definer set search_path = '' as $$
declare e public.fco_mycard_event;
begin
  perform public.fco_require_admin();
  select * into e from public.fco_mycard_event where id = 1;
  return jsonb_build_object(
    'startsAt', floor(extract(epoch from e.starts_at) * 1000)::bigint,
    'endsAt', case when e.ends_at is null then null else floor(extract(epoch from e.ends_at) * 1000)::bigint end,
    'players', coalesce((select jsonb_agg(r.row || jsonb_build_object('id', r.id, 'name', r.name) order by (r.row ->> 'fc')::bigint desc, r.name)
      from (select u.id, coalesce(public.fco_login_name(u.email), u.email) as name, public.fco_mycard_row(u.id) as row
            from auth.users u
            where public.fco_mycard_fc(u.id) >= 10000 or public.fco_mycard_universal(u.id)
               or exists (select 1 from public.fco_mycard_uses m where m.user_id = u.id)
               or exists (select 1 from public.fco_mycard_requests q where q.user_id = u.id and q.status <> 'done')) r), '[]'::jsonb));
end;
$$;

-- Yêu cầu người chơi sửa thông tin, kèm lý do.
create or replace function public.fco_admin_mycard_return(p_id bigint, p_reason text) returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  perform public.fco_require_admin();
  if char_length(btrim(coalesce(p_reason, ''))) not between 1 and 200 then raise exception 'FCO_BAD_NOTE' using errcode = '22023'; end if;
  update public.fco_mycard_requests set status = 'returned', reason = btrim(p_reason) where id = p_id and status <> 'done';
  if not found then raise exception 'FCO_MYCARD_CLOSED' using errcode = 'P0001'; end if;
  return public.fco_admin_mycard_list();
end;
$$;

-- Như 202612160014, thêm đóng / mở lại thông tin của loại vé đó.
create or replace function public.fco_admin_mycard_use(p_user uuid, p_kind text, p_used boolean, p_ovr integer default null, p_note text default '')
returns jsonb language plpgsql security definer set search_path = '' as $$
declare admin_id uuid := public.fco_require_admin(); r jsonb; old public.fco_mycard_resets; used timestamptz;
begin
  if p_kind not in ('normal', 'universal') or p_used is null then raise exception 'Invalid option' using errcode = '22023'; end if;
  if not exists (select 1 from auth.users where id = p_user) then raise exception 'FCO_USER_NOT_FOUND' using errcode = 'P0001'; end if;
  if char_length(coalesce(p_note, '')) > 200 then raise exception 'FCO_BAD_NOTE' using errcode = '22023'; end if;
  perform pg_advisory_xact_lock(hashtextextended('fco_mycard:' || p_user::text, 0));
  select * into old from public.fco_mycard_resets where user_id = p_user for update;
  if not p_used then
    delete from public.fco_mycard_uses where user_id = p_user and kind = p_kind returning used_at into used;
    -- Trả lại vé thường: thanh tích luỹ về như trước lần bấm "Đã tạo thẻ" gần nhất.
    if p_kind = 'normal' and old.user_id is not null then
      if old.prev_reset_at is null then delete from public.fco_mycard_resets where user_id = p_user;
      else update public.fco_mycard_resets set reset_at = old.prev_reset_at, prev_reset_at = null where user_id = p_user; end if;
    end if;
    -- Mở lại thông tin đã đóng cùng lúc với lần tạo thẻ vừa trả (nếu người chơi chưa gửi thông tin mới).
    update public.fco_mycard_requests set status = 'pending', closed_at = null, closed_by = null
      where id = (select max(q.id) from public.fco_mycard_requests q where q.user_id = p_user and q.kind = p_kind)
        and status = 'done' and closed_at = used;
    return public.fco_admin_mycard_list();
  end if;
  r := public.fco_mycard_row(p_user);
  if p_kind = 'normal' and (r ->> 'maxOvr') is null then raise exception 'FCO_MYCARD_NO_TICKET' using errcode = 'P0001'; end if;
  if p_kind = 'universal' and not (r ->> 'universal')::boolean then raise exception 'FCO_MYCARD_NO_TICKET' using errcode = 'P0001'; end if;
  if p_kind = 'normal' and p_ovr is not null and p_ovr > (r ->> 'maxOvr')::integer then raise exception 'FCO_MYCARD_OVR' using errcode = '22023'; end if;
  insert into public.fco_mycard_uses (user_id, kind, ovr, note, used_by) values (p_user, p_kind, p_ovr, coalesce(trim(p_note), ''), admin_id)
  on conflict (user_id, kind) do update set ovr = excluded.ovr, note = excluded.note, used_at = now(), used_by = excluded.used_by;
  -- Vé thường đã dùng: bắt đầu mốc nạp mới từ bây giờ.
  if p_kind = 'normal' then
    insert into public.fco_mycard_resets (user_id, reset_at, prev_reset_at) values (p_user, now(), null)
    on conflict (user_id) do update set prev_reset_at = public.fco_mycard_resets.reset_at, reset_at = excluded.reset_at;
  end if;
  update public.fco_mycard_requests set status = 'done', reason = '', closed_at = now(), closed_by = admin_id where user_id = p_user and kind = p_kind and status <> 'done';
  return public.fco_admin_mycard_list();
end;
$$;

revoke all on function public.fco_mycard_submit(text, jsonb, text), public.fco_mycard_photo(bigint), public.fco_admin_mycard_photo(bigint), public.fco_admin_mycard_pending(),
  public.fco_admin_mycard_list(), public.fco_admin_mycard_return(bigint, text), public.fco_admin_mycard_use(uuid, text, boolean, integer, text) from public, anon;
grant execute on function public.fco_mycard_submit(text, jsonb, text), public.fco_mycard_photo(bigint), public.fco_admin_mycard_photo(bigint), public.fco_admin_mycard_pending(),
  public.fco_admin_mycard_list(), public.fco_admin_mycard_return(bigint, text), public.fco_admin_mycard_use(uuid, text, boolean, integer, text) to authenticated;

notify pgrst, 'reload schema';

commit;

-- Kết quả (chỉ đọc): phải là true.
select to_regprocedure('public.fco_mycard_submit(text, jsonb, text)') is not null and to_regprocedure('public.fco_admin_mycard_return(bigint, text)') is not null as "đã thêm mẫu điền thông tin Tạo thẻ";
