begin;

-- Sự kiện "Tạo thẻ cầu thủ của bạn" (người dùng 2026-12-25 "Thêm vào nhập thông tin team color"): mẫu điền thông tin có thêm team color CLB + quốc gia.
--   · club = khoá CLB trong game (vd. Madrid), nation = tên quốc gia; bản game cũ không gửi hai ô này thì để trống.
--   · fco_mycard_row trả teamColor = true để game biết máy chủ đã nhận được hai ô này.
-- Chạy sau 202612250003_fco_mycard_requests.sql (chạy lại 0003 thì chạy lại file này). Chạy lại được. Không cần Đồng bộ dữ liệu.

do $$ begin
  if to_regclass('public.fco_mycard_requests') is null then raise exception 'Chạy 202612250003_fco_mycard_requests.sql trước.'; end if;
end $$;

alter table public.fco_mycard_requests add column if not exists club text not null default '' check (char_length(club) <= 60);
alter table public.fco_mycard_requests add column if not exists nation text not null default '' check (char_length(nation) <= 40);

create or replace function public.fco_mycard_requests_of(p_uid uuid) returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', q.id, 'kind', q.kind, 'status', q.status, 'name', q.name, 'ovr', q.ovr, 'pos', q.pos, 'season', q.season,
      'gold', q.gold, 'note', q.note, 'club', q.club, 'nation', q.nation, 'reason', q.reason, 'at', floor(extract(epoch from q.sent_at) * 1000)::bigint,
      'photo', exists (select 1 from public.fco_mycard_photos f where f.request_id = q.id)) order by q.kind), '[]'::jsonb)
  from (select distinct on (kind) * from public.fco_mycard_requests where user_id = p_uid order by kind, id desc) q
$$;
revoke all on function public.fco_mycard_requests_of(uuid) from public, anon, authenticated;

create or replace function public.fco_mycard_row(p_uid uuid) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'fc', f.fc, 'maxOvr', public.fco_mycard_max_ovr(f.fc), 'tier', public.fco_account_tier(p_uid), 'universal', public.fco_mycard_universal(p_uid),
    'requests', public.fco_mycard_requests_of(p_uid), 'teamColor', true,
    'resetAt', (select floor(extract(epoch from r.reset_at) * 1000)::bigint from public.fco_mycard_resets r where r.user_id = p_uid),
    'normalUsed', (select jsonb_build_object('ovr', u.ovr, 'at', floor(extract(epoch from u.used_at) * 1000)::bigint) from public.fco_mycard_uses u where u.user_id = p_uid and u.kind = 'normal'),
    'universalUsed', (select jsonb_build_object('ovr', u.ovr, 'at', floor(extract(epoch from u.used_at) * 1000)::bigint) from public.fco_mycard_uses u where u.user_id = p_uid and u.kind = 'universal'))
  from (select public.fco_mycard_fc(p_uid) as fc) f
$$;
revoke all on function public.fco_mycard_row(uuid) from public, anon, authenticated;

-- Như 202612250003, thêm club + nation.
create or replace function public.fco_mycard_submit(p_kind text, p_info jsonb, p_photo text default null) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  uid uuid := public.fco_require_user(); r jsonb; q public.fco_mycard_requests; rid bigint; top integer;
  v_name text := btrim(coalesce(p_info->>'name', '')); v_note text := btrim(coalesce(p_info->>'note', '')); v_pos text := p_info->>'pos';
  v_season text := p_info->>'season'; v_gold text := p_info->>'gold'; v_ovr integer; v_mime text; v_data bytea; v_head text;
  v_club text := btrim(coalesce(p_info->>'club', '')); v_nation text := btrim(coalesce(p_info->>'nation', ''));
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
  if char_length(v_club) > 60 or char_length(v_nation) > 40 or v_club ~ '[[:cntrl:]]' or v_nation ~ '[[:cntrl:]]' then raise exception 'FCO_MYCARD_INFO' using errcode = '22023'; end if;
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
    insert into public.fco_mycard_requests(user_id, kind, name, ovr, pos, season, gold, note, club, nation) values (uid, p_kind, v_name, v_ovr, v_pos, v_season, v_gold, v_note, v_club, v_nation) returning id into rid;
    -- Ảnh của thẻ đã tạo xong trước đó không cần giữ nữa.
    delete from public.fco_mycard_photos f using public.fco_mycard_requests o where f.request_id = o.id and o.user_id = uid and o.kind = p_kind and o.status = 'done';
  else
    rid := q.id;
    update public.fco_mycard_requests set name = v_name, ovr = v_ovr, pos = v_pos, season = v_season, gold = v_gold, note = v_note, club = v_club, nation = v_nation, status = 'pending', reason = '', sent_at = now() where id = rid;
  end if;
  if v_data is not null then
    insert into public.fco_mycard_photos(request_id, mime, data) values (rid, v_mime, v_data) on conflict (request_id) do update set mime = excluded.mime, data = excluded.data;
  end if;
  return public.fco_mycard_me();
end;
$$;
revoke all on function public.fco_mycard_submit(text, jsonb, text) from public, anon;
grant execute on function public.fco_mycard_submit(text, jsonb, text) to authenticated;

notify pgrst, 'reload schema';

commit;

-- Kết quả (chỉ đọc): phải là true.
select count(*) = 2 as "đã thêm team color vào mẫu Tạo thẻ" from information_schema.columns where table_schema = 'public' and table_name = 'fco_mycard_requests' and column_name in ('club', 'nation');
