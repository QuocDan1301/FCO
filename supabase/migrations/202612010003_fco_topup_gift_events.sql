begin;

-- Mốc QUÀ nạp tích luỹ có SỰ KIỆN RIÊNG, tách khỏi mốc FC khuyến mãi (người dùng 2026-12-01: "mốc quà tích lũy riêng biệt với mốc khuyến mãi",
-- chọn "Sự kiện riêng"). Trước đây (202611250004) hai loại mốc dùng chung một sự kiện nạp tích luỹ: cùng giờ bắt đầu / kết thúc, cùng tổng tiền.
--   · fco_topup_events thêm cột kind: 'fc' = sự kiện khuyến mãi FC (mọi sự kiện cũ), 'gift' = sự kiện quà mốc.
--   · fco_topup_event_now() chỉ còn lấy sự kiện 'fc'; hàm mới fco_topup_gift_event_now() lấy sự kiện 'gift'. Quà mốc (tự trao khi duyệt đơn /
--     nạp bill, nút Nhận, trang nạp của người chơi) tính tổng tiền nạp trong khung giờ của sự kiện QUÀ. Hai loại chạy độc lập: có thể chỉ chạy
--     một loại, chạy cùng lúc, hoặc lệch giờ nhau. Các sự kiện cùng loại không được trùng giờ (như cũ); khác loại thì được.
--   · Admin: Quản lý nạp có thêm khung "Sự kiện quà mốc" (fco_admin_topup_gift_events / _save / _end).
--   · Sau khi chạy: quà mốc TẮT cho tới khi admin tạo sự kiện quà mốc (sự kiện đang chạy chỉ còn là sự kiện FC). Quà đã trao giữ nguyên.
-- Vá thẳng các hàm đang chạy (pg_get_functiondef). Chạy SAU 202611250004_fco_topup_gift_tiers.sql. Chạy lại được.

alter table public.fco_topup_events add column if not exists kind text not null default 'fc' check (kind in ('fc', 'gift'));

create or replace function public.fco_topup_gift_event_now() returns public.fco_topup_events
language sql stable security definer set search_path = '' as $$
  select e.* from public.fco_topup_events e
  where e.kind = 'gift' and e.starts_at <= now() and now() < e.ends_at + make_interval(days => public.fco_topup_claim_days())
  order by e.starts_at desc limit 1
$$;
revoke all on function public.fco_topup_gift_event_now() from public, anon, authenticated;

do $$
declare def text; f text;
begin
  -- 1. Sự kiện FC: chỉ sự kiện kind = 'fc'.
  def := pg_get_functiondef('public.fco_topup_event_now()'::regprocedure);
  if position('e.kind = ''fc''' in def) = 0 then
    if position('where e.starts_at <= now()' in def) = 0 then raise exception 'fco_topup_event_now đang chạy khác bản mong đợi, không vá được'; end if;
    execute replace(def, 'where e.starts_at <= now()', 'where e.kind = ''fc'' and e.starts_at <= now()');
  end if;

  -- 2. Quà mốc dùng sự kiện quà.
  foreach f in array array['public.fco_topup_gift_award(uuid)', 'public.fco_topup_gift_claim(bigint)', 'public.fco_topup_gifts_me()'] loop
    def := pg_get_functiondef(f::regprocedure);
    if position('fco_topup_gift_event_now()' in def) = 0 then
      if position('public.fco_topup_event_now()' in def) = 0 then raise exception '% đang chạy khác bản mong đợi, không vá được', f; end if;
      execute replace(def, 'public.fco_topup_event_now()', 'public.fco_topup_gift_event_now()');
    end if;
  end loop;
  def := pg_get_functiondef('public.fco_admin_topup_gift_tiers()'::regprocedure);
  if position('where kind = ''gift''' in def) = 0 then
    if position('select * into e from public.fco_topup_events order by starts_at desc limit 1;' in def) = 0 then raise exception 'fco_admin_topup_gift_tiers đang chạy khác bản mong đợi, không vá được'; end if;
    execute replace(def, 'select * into e from public.fco_topup_events order by starts_at desc limit 1;', 'select * into e from public.fco_topup_events where kind = ''gift'' order by starts_at desc limit 1;');
  end if;

  -- 3. Bảng sự kiện FC trong Quản lý nạp: chỉ liệt kê / sửa / kết thúc sự kiện FC; trùng giờ chỉ xét sự kiện FC.
  def := pg_get_functiondef('public.fco_admin_topup_events()'::regprocedure);
  if position('where kind = ''fc''' in def) = 0 then
    if position('from (select * from public.fco_topup_events order by starts_at desc limit 10) e' in def) = 0 then raise exception 'fco_admin_topup_events đang chạy khác bản mong đợi, không vá được'; end if;
    execute replace(def, 'from (select * from public.fco_topup_events order by starts_at desc limit 10) e', 'from (select * from public.fco_topup_events where kind = ''fc'' order by starts_at desc limit 10) e');
  end if;
  def := pg_get_functiondef('public.fco_admin_topup_event_save(bigint, text, timestamptz, timestamptz)'::regprocedure);
  if position('e.kind = ''fc''' in def) = 0 then
    if position('from public.fco_topup_events e where e.id is distinct from p_id and' in def) = 0 or position('where id = p_id;' in def) = 0 then
      raise exception 'fco_admin_topup_event_save đang chạy khác bản mong đợi, không vá được';
    end if;
    execute replace(replace(def, 'from public.fco_topup_events e where e.id is distinct from p_id and', 'from public.fco_topup_events e where e.kind = ''fc'' and e.id is distinct from p_id and'),
      'where id = p_id;', 'where id = p_id and kind = ''fc'';');
  end if;
  -- Công cụ dò cộng trùng FC khuyến mãi: đơn cũ không ghi mã sự kiện thì đoán theo giờ — chỉ đoán trong sự kiện FC.
  def := pg_get_functiondef('public.fco_topup_duplicate_bonus(timestamptz)'::regprocedure);
  if position('e.kind = ''fc''' in def) = 0 and position('from public.fco_topup_events e where e.starts_at <= l.created_at' in def) > 0 then
    execute replace(def, 'from public.fco_topup_events e where e.starts_at <= l.created_at', 'from public.fco_topup_events e where e.kind = ''fc'' and e.starts_at <= l.created_at');
  end if;
  def := pg_get_functiondef('public.fco_admin_topup_event_end(bigint)'::regprocedure);
  if position('kind = ''fc''' in def) = 0 then
    if position('where id = p_id for update;' in def) = 0 then raise exception 'fco_admin_topup_event_end đang chạy khác bản mong đợi, không vá được'; end if;
    execute replace(def, 'where id = p_id for update;', 'where id = p_id and kind = ''fc'' for update;');
  end if;
end;
$$;

-- 4. Sự kiện quà mốc (admin): danh sách 10 đợt gần nhất kèm số người / lượt đã nhận quà, tạo / sửa, kết thúc (chưa bắt đầu thì xoá).
create or replace function public.fco_admin_topup_gift_events() returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  perform public.fco_require_admin();
  return jsonb_build_object('claimDays', public.fco_topup_claim_days(), 'now', (extract(epoch from now()) * 1000)::bigint,
    'events', coalesce((select jsonb_agg(jsonb_build_object('id', e.id, 'title', e.title,
        'startsAt', (extract(epoch from e.starts_at) * 1000)::bigint, 'endsAt', (extract(epoch from e.ends_at) * 1000)::bigint,
        'claims', (select count(*) from public.fco_topup_gift_claims c where c.event_id = e.id),
        'players', (select count(distinct c.user_id) from public.fco_topup_gift_claims c where c.event_id = e.id),
        'bonusFc', 0) order by e.starts_at desc)
      from (select * from public.fco_topup_events where kind = 'gift' order by starts_at desc limit 10) e), '[]'::jsonb));
end;
$$;

create or replace function public.fco_admin_topup_gift_event_save(p_id bigint, p_title text, p_starts timestamptz, p_ends timestamptz) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare new_title text := left(coalesce(nullif(trim(p_title), ''), 'Quà nạp tích luỹ'), 60);
begin
  perform public.fco_require_admin();
  if p_starts is null or p_ends is null or p_ends <= p_starts then raise exception 'FCO_TOPUP_EVENT_BAD' using errcode = '22023'; end if;
  if exists (select 1 from public.fco_topup_events e where e.kind = 'gift' and e.id is distinct from p_id and e.starts_at < p_ends and p_starts < e.ends_at) then
    raise exception 'FCO_TOPUP_EVENT_OVERLAP' using errcode = 'P0001';
  end if;
  if p_id is null then insert into public.fco_topup_events (title, starts_at, ends_at, kind) values (new_title, p_starts, p_ends, 'gift');
  else
    update public.fco_topup_events set title = new_title, starts_at = p_starts, ends_at = p_ends where id = p_id and kind = 'gift';
    if not found then raise exception 'FCO_TOPUP_EVENT_BAD' using errcode = '22023'; end if;
  end if;
  return public.fco_admin_topup_gift_events();
end;
$$;

create or replace function public.fco_admin_topup_gift_event_end(p_id bigint) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare e public.fco_topup_events;
begin
  perform public.fco_require_admin();
  select * into e from public.fco_topup_events where id = p_id and kind = 'gift' for update;
  if not found then raise exception 'FCO_TOPUP_EVENT_BAD' using errcode = '22023'; end if;
  if e.starts_at > now() then delete from public.fco_topup_events where id = p_id;
  elsif e.ends_at > now() then update public.fco_topup_events set ends_at = now() where id = p_id;
  end if;
  return public.fco_admin_topup_gift_events();
end;
$$;

revoke all on function public.fco_admin_topup_gift_events(), public.fco_admin_topup_gift_event_save(bigint, text, timestamptz, timestamptz),
  public.fco_admin_topup_gift_event_end(bigint) from public, anon;
grant execute on function public.fco_admin_topup_gift_events(), public.fco_admin_topup_gift_event_save(bigint, text, timestamptz, timestamptz),
  public.fco_admin_topup_gift_event_end(bigint) to authenticated;

commit;
