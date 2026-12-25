-- Vào trang nạp vẫn bị out khỏi game (người dùng 2026-12-25). Đặt lại toàn bộ luật phiên của 202612240030 và bịt hai chỗ hở:
--   1. File gộp 202612240026 (hoặc 202612030002) chạy SAU 0030 thì đè lại ba hàm bản cũ → đăng nhập trang nạp lại đẩy game ra. File này đặt lại bản đúng.
--   2. Tab trang nạp còn mở bản cũ tự khai là game → đẩy game thật ra. Nay máy chủ nhận trang nạp theo địa chỉ (fco_page_origin), không phụ thuộc bản nào.
-- 1 tài khoản vẫn chỉ CHƠI trên 1 thiết bị. Gồm luôn 0030. Chạy lại được, không quét bảng lớn. SAU file này đừng chạy lại 0026.
-- Chạy xong hiện một bảng nhỏ cho biết trước đó máy chủ có bị file cũ đè hay không.

begin;

select set_config('fco.session_before', case when pg_get_functiondef('public.fco_require_account()'::regprocedure) like '%FCO_PAGE_SESSION%'
    and pg_get_functiondef('public.fco_session_superseded()'::regprocedure) like '%fco_session_status%'
    and pg_get_functiondef('public.fco_session_claim()'::regprocedure) like '%fco_session_marks%' then 'ĐÚNG luật mới (0030)' else 'BỊ FILE CŨ ĐÈ — đây là nguyên nhân bị out' end, false);

create table if not exists public.fco_session_marks (
  session_id uuid primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('game', 'page')),
  game_since timestamptz,             -- lúc phiên này bắt đầu tính là đang chơi (null khi là 'page')
  replaced boolean not null default false,  -- bị đóng vì vào game ở nơi khác
  at timestamptz not null default now()
);
create index if not exists fco_session_marks_user on public.fco_session_marks(user_id);
alter table public.fco_session_marks enable row level security;
revoke all on public.fco_session_marks from public, anon, authenticated;

-- Phiên đang gọi: 'ok' (đang chơi / chưa đăng nhập), 'page', 'other' (đã vào game ở nơi khác), 'closed' (phiên bị đóng vì lý do khác). Chỉ đọc.
create or replace function public.fco_session_status() returns text
language plpgsql stable security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  sid uuid := nullif(auth.jwt() ->> 'session_id', '')::uuid;
  born timestamptz; mine timestamptz; m public.fco_session_marks;
begin
  if uid is null or sid is null then return 'ok'; end if;
  select s.created_at into born from auth.sessions s where s.id = sid and s.user_id = uid;
  select * into m from public.fco_session_marks k where k.session_id = sid and k.user_id = uid;
  if born is null then return case when m.replaced then 'other' else 'closed' end; end if;
  if m.kind = 'page' then return 'page'; end if;
  mine := coalesce(m.game_since, born);
  if exists (
    select 1 from auth.sessions s left join public.fco_session_marks k on k.session_id = s.id
    where s.user_id = uid and s.id <> sid
      and case when k.session_id is null then s.created_at < now() - interval '2 minutes' else k.kind = 'game' end
      and (coalesce(k.game_since, s.created_at), s.id) > (mine, sid)
  ) then return 'other'; end if;
  return 'ok';
end;
$$;

-- Giữ tên hàm cũ cho game bản cũ đang mở.
create or replace function public.fco_session_superseded() returns boolean
language sql stable set search_path = '' as $$ select public.fco_session_status() in ('other', 'closed') $$;

-- Hàm đang được gọi có thuộc ba trang nạp / quản lý nạp / Quản trị không. PostgREST ghi đường dẫn vào request.path, người gọi không sửa được.
-- Không có đường dẫn (chạy trong SQL Editor, test) thì cho qua. Trang nào cần gọi hàm mới thì thêm tên vào đây.
create or replace function public.fco_page_fn() returns boolean
language sql stable set search_path = '' as $$
  select f = '' or f like 'fco\_admin\_%' or f like 'fco\_topup\_%' or f like 'fco\_session\_%'
    or f in ('fco_wallet', 'fco_my_fc_stats', 'fco_maintenance_state', 'fco_inventory_state', 'fco_upgrade_rates', 'fco_pack_odds')
  from (select regexp_replace(rtrim(coalesce(current_setting('request.path', true), ''), '/'), '^.*/', '') as f) x
$$;

-- Yêu cầu tới từ địa chỉ của trang nạp (trình duyệt tự gửi Origin, trang web không sửa được). Ở đó không có game, nên phiên của nó luôn là 'page'
-- kể cả khi tab trang nạp còn mở bản cũ (bản cũ gọi fco_session_claim như game). Đổi địa chỉ trang nạp thì sửa ở đây.
create or replace function public.fco_page_origin() returns boolean
language sql stable set search_path = '' as $$
  select o = 'https://napthe.tfcvip.com' or o ~ '^https://([a-z0-9-]+-)?fco-nap\.[a-z0-9-]+\.workers\.dev$'
  from (select lower(coalesce(nullif(current_setting('request.headers', true), '')::json->>'origin', '')) as o) x
$$;

-- Như 202612030002, thêm lý do (hint) và chặn phiên 'page' gọi hàm chơi.
create or replace function public.fco_require_account() returns uuid language plpgsql stable set search_path = '' as $$
declare uid uuid := auth.uid(); st text;
begin
  if uid is null then raise exception 'Authentication required' using errcode = '42501'; end if;
  if exists (select 1 from auth.users where id = uid and banned_until > now()) then raise exception 'FCO_ACCOUNT_LOCKED' using errcode = '42501'; end if;
  st := public.fco_session_status();
  if st in ('other', 'closed') then raise exception 'FCO_OTHER_DEVICE' using errcode = '42501', hint = st; end if;
  if st = 'page' and not public.fco_page_fn() then raise exception 'FCO_PAGE_SESSION' using errcode = '42501'; end if;
  return uid;
end;
$$;

-- Game gọi khi đăng nhập / mở game: khai phiên này là 'game' rồi đóng các phiên game cũ của tài khoản. Phiên 'page' được giữ.
create or replace function public.fco_session_claim() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  sid uuid := nullif(auth.jwt() ->> 'session_id', '')::uuid;
  st text; born timestamptz; closed integer := 0;
begin
  if uid is null then raise exception 'Authentication required' using errcode = '42501'; end if;
  if sid is null then return jsonb_build_object('ok', true, 'closed', 0); end if;
  if public.fco_page_origin() then return public.fco_session_page() || jsonb_build_object('closed', 0); end if;
  st := public.fco_session_status();
  if st in ('other', 'closed') then raise exception 'FCO_OTHER_DEVICE' using errcode = '42501', hint = st; end if;
  select s.created_at into born from auth.sessions s where s.id = sid and s.user_id = uid;
  insert into public.fco_session_marks as k (session_id, user_id, kind, game_since) values (sid, uid, 'game', born)
    on conflict (session_id) do update set kind = 'game', game_since = now() where k.kind = 'page';
  with gone as (
    delete from auth.sessions s where s.user_id = uid and s.id <> sid
      and case when exists (select 1 from public.fco_session_marks k where k.session_id = s.id)
            then exists (select 1 from public.fco_session_marks k where k.session_id = s.id and k.kind = 'game')
            else s.created_at < now() - interval '2 minutes' end
    returning s.id, s.created_at
  ), noted as (
    insert into public.fco_session_marks as k (session_id, user_id, kind, game_since, replaced) select g.id, uid, 'game', g.created_at, true from gone g
      on conflict (session_id) do update set replaced = true
    returning 1
  ) select count(*) into closed from noted;
  -- Dọn dấu của phiên đã mất từ lâu (token của nó hết hạn hẳn, không ai hỏi lý do nữa).
  delete from public.fco_session_marks k where k.user_id = uid and k.session_id <> sid and k.at < now() - interval '7 days'
    and not exists (select 1 from auth.sessions s where s.id = k.session_id);
  return jsonb_build_object('ok', true, 'closed', closed);
end;
$$;

-- Trang nạp / quản lý nạp / Quản trị gọi khi mở: khai phiên này là 'page'. Phiên đã là 'game' (cùng trình duyệt với game) thì giữ nguyên.
create or replace function public.fco_session_page() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  sid uuid := nullif(auth.jwt() ->> 'session_id', '')::uuid;
begin
  if uid is null then raise exception 'Authentication required' using errcode = '42501'; end if;
  if sid is null then return jsonb_build_object('ok', true); end if;
  if not exists (select 1 from auth.sessions s where s.id = sid and s.user_id = uid) then
    raise exception 'FCO_OTHER_DEVICE' using errcode = '42501', hint = public.fco_session_status();
  end if;
  insert into public.fco_session_marks (session_id, user_id, kind) values (sid, uid, 'page') on conflict (session_id) do nothing;
  -- Phiên của trang nạp lỡ bị bản cũ khai là game: trả về đúng loại.
  if public.fco_page_origin() then update public.fco_session_marks set kind = 'page', game_since = null where session_id = sid and user_id = uid and kind = 'game'; end if;
  return jsonb_build_object('ok', true);
end;
$$;

revoke all on function public.fco_session_status(), public.fco_session_superseded(), public.fco_page_fn(), public.fco_page_origin(), public.fco_session_claim(), public.fco_session_page() from public, anon;
grant execute on function public.fco_session_status(), public.fco_session_superseded(), public.fco_page_fn(), public.fco_page_origin(), public.fco_session_claim(), public.fco_session_page() to authenticated;

notify pgrst, 'reload schema';

commit;

-- CHỈ ĐỌC: kết quả.
select current_setting('fco.session_before', true) as "luật phiên TRƯỚC khi chạy",
  case when pg_get_functiondef('public.fco_require_account()'::regprocedure) like '%FCO_PAGE_SESSION%'
    and pg_get_functiondef('public.fco_session_superseded()'::regprocedure) like '%fco_session_status%'
    and pg_get_functiondef('public.fco_session_claim()'::regprocedure) like '%fco_session_marks%' and to_regprocedure('public.fco_page_origin()') is not null then 'ĐÚNG' else 'CHƯA ĐÚNG' end as "luật phiên BÂY GIỜ",
  (select count(*) from public.fco_session_marks where kind = 'page') as "số phiên trang nạp / Quản trị đã nhận ra",
  (select count(*) from public.fco_session_marks where kind = 'game') as "số phiên game";
