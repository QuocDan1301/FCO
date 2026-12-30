-- SỔ SƯU TẦM · ĐỔI BÀI BẢN MỚI (người dùng 2026-12-27), thay phần đổi 1 lấy 1 của 202612270011_fco_album.sql (chạy file đó trước):
--   · chỉ đổi lá dư (đang có từ 2 bản, luôn giữ lại 1 bản trong sổ);
--   · hai người đều phải xác nhận: người gửi đề nghị xác nhận khi gửi, chủ tin xác nhận lần hai thì bài mới sang tay;
--   · đăng tin tìm lá còn thiếu, có thể ghi hoặc không ghi trước lá mình đưa;
--   · đổi nhiều lá một lần: hai bên đưa số lá như nhau ở từng độ hiếm;
--   · lịch sử giao dịch lưu vĩnh viễn (fco_album_trade_log), người chơi xem của mình, admin tra bằng supabase/queries/doi-bai-suu-tam.sql.
-- Không giữ bài trước: lúc xác nhận lần hai máy chủ kiểm tra lại cả hai bên, thiếu lá dư thì không đổi.
-- Chạy lại được. Sau file này KHÔNG chạy lại 202612270011 (nếu lỡ chạy thì chạy lại file này).
begin;

update public.fco_album_config set rules = rules || '{"trade": {"daily": 10, "posts": 3, "offers": 10, "cards": 5, "days": 3}}' where id = 1;

-- Trả bài đang bị giữ ở lời đổi kiểu cũ rồi bỏ bảng + hàm cũ.
do $$
declare r record;
begin
  if to_regclass('public.fco_album_trades') is not null then
    for r in execute 'select user_id, give_card, count(*)::integer as n from public.fco_album_trades where status = ''open'' group by 1, 2' loop
      perform public.fco_album_add(r.user_id, r.give_card, r.n);
    end loop;
  end if;
end $$;
drop function if exists public.fco_album_trades(boolean), public.fco_album_trade_post(integer, integer), public.fco_album_trade_cancel(bigint), public.fco_album_trade_accept(bigint);
do $$ begin
  if to_regclass('public.fco_album_trades') is not null then
    execute 'drop function if exists public.fco_album_trade_json(public.fco_album_trades, uuid)';
    execute 'drop table public.fco_album_trades';
  end if;
end $$;

-- Tin tìm bài. give rỗng = "xem lá dư của tôi rồi đề nghị".
create table if not exists public.fco_album_posts (
  id bigserial primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  want integer[] not null,
  give integer[] not null default '{}',
  status text not null default 'open' check (status in ('open', 'done', 'cancelled')),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null
);
create index if not exists fco_album_posts_open on public.fco_album_posts (id desc) where status = 'open';
create index if not exists fco_album_posts_user on public.fco_album_posts (user_id, id desc);
-- Đề nghị gửi tới một tin: give = lá người gửi đưa, take = lá người gửi nhận. Nội dung không sửa được sau khi gửi.
create table if not exists public.fco_album_offers (
  id bigserial primary key,
  post_id bigint not null references public.fco_album_posts(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  give integer[] not null,
  take integer[] not null,
  status text not null default 'pending' check (status in ('pending', 'done', 'declined', 'cancelled', 'closed')),
  seen boolean not null default true,
  created_at timestamptz not null default now()
);
create index if not exists fco_album_offers_post on public.fco_album_offers (post_id, id desc);
create index if not exists fco_album_offers_user on public.fco_album_offers (user_id, id desc);
-- Lịch sử giao dịch đã xong; không gắn khoá ngoại để xoá tài khoản vẫn còn dấu vết.
create table if not exists public.fco_album_trade_log (
  id bigserial primary key,
  at timestamptz not null default now(),
  offer_id bigint not null,
  owner uuid not null,
  sender uuid not null,
  owner_gave integer[] not null,
  sender_gave integer[] not null
);
create index if not exists fco_album_trade_log_owner on public.fco_album_trade_log (owner, id desc);
create index if not exists fco_album_trade_log_sender on public.fco_album_trade_log (sender, id desc);
do $$
declare t text;
begin
  foreach t in array array['posts', 'offers', 'trade_log'] loop
    execute format('alter table public.fco_album_%s enable row level security', t);
    execute format('revoke all on public.fco_album_%s from public, anon, authenticated', t);
    execute format('revoke all on sequence public.fco_album_%s_id_seq from public, anon, authenticated', t);
  end loop;
end $$;

-- Khoá dòng người chơi + tạo dòng hôm nay (không còn bài bị giữ nên không phải trả bài hết hạn).
create or replace function public.fco_album_lock(p_uid uuid) returns void language plpgsql volatile security definer set search_path = '' as $$
begin
  insert into public.fco_album_players (user_id) values (p_uid) on conflict (user_id) do nothing;
  perform 1 from public.fco_album_players where user_id = p_uid for update;
  insert into public.fco_album_days (user_id, day) values (p_uid, public.fco_today()) on conflict (user_id, day) do nothing;
end;
$$;

-- Danh sách lá hợp lệ: không trống, không trùng, không quá giới hạn, đều thuộc trang đang mở.
create or replace function public.fco_album_ids_ok(p_ids integer[], p_max integer) returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce(cardinality(p_ids), 0) between 1 and p_max
    and (select count(distinct a.id) from public.fco_album_cards a join public.fco_album_pages p on p.id = a.page_id and p.active where a.id = any(p_ids)) = cardinality(p_ids)
$$;
-- Người chơi có dư (từ 2 bản) mọi lá trong danh sách.
create or replace function public.fco_album_spare_ok(p_uid uuid, p_ids integer[]) returns boolean language sql stable security definer set search_path = '' as $$
  select (select count(*) from public.fco_album_owned o where o.user_id = p_uid and o.card_id = any(p_ids) and o.n >= 2) = cardinality(p_ids)
$$;
-- Độ hiếm của các lá, xếp thứ tự: hai bên phải giống nhau.
create or replace function public.fco_album_mix(p_ids integer[]) returns integer[] language sql stable security definer set search_path = '' as $$
  select coalesce(array_agg(a.rarity order by a.rarity), '{}') from public.fco_album_cards a where a.id = any(p_ids)
$$;
-- Lá chủ tin có thể đưa lúc này.
create or replace function public.fco_album_pool(p public.fco_album_posts) returns integer[] language sql stable security definer set search_path = '' as $$
  select coalesce(array_agg(o.card_id order by a.rarity desc, a.id), '{}') from public.fco_album_owned o
    join public.fco_album_cards a on a.id = o.card_id join public.fco_album_pages g on g.id = a.page_id and g.active
    where o.user_id = p.user_id and o.n >= 2 and not (o.card_id = any(p.want)) and (cardinality(p.give) = 0 or o.card_id = any(p.give))
$$;
create or replace function public.fco_album_offer_ok(o public.fco_album_offers) returns boolean language sql stable security definer set search_path = '' as $$
  select o.status = 'pending' and exists (select 1 from public.fco_album_posts p where p.id = o.post_id and p.status = 'open' and p.expires_at > now()
    and o.give <@ p.want and o.take <@ public.fco_album_pool(p) and public.fco_album_spare_ok(o.user_id, o.give)
    and not public.fco_is_sub(o.user_id) and not public.fco_is_sub(p.user_id))
$$;

-- Trạng thái sổ: như 202612270011, "news" = đề nghị đang chờ mình xác nhận + đề nghị mình gửi vừa có kết quả.
create or replace function public.fco_album_view(p_uid uuid) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'open', c.open,
    'rules', c.rules,
    'packs', coalesce((select packs from public.fco_album_players where user_id = p_uid), 0),
    'opened', coalesce((select opened from public.fco_album_players where user_id = p_uid), 0),
    'sub', public.fco_is_sub(p_uid),
    'day', coalesce((select jsonb_build_object('free', d.free, 'missions', to_jsonb(d.missions), 'fc', d.fc, 'bp', d.bp, 'trades', d.trades)
      from public.fco_album_days d where d.user_id = p_uid and d.day = public.fco_today()), '{"free":0,"missions":[],"fc":0,"bp":0,"trades":0}'::jsonb),
    'progress', coalesce((select jsonb_object_agg(g.kind, g.n) from public.fco_grind_progress g
      where g.user_id = p_uid and g.period = 'day' and g.pkey = public.fco_today()), '{}'::jsonb),
    'pages', coalesce((select jsonb_agg(jsonb_build_object('id', p.id, 'name', p.name, 'reward', p.reward,
        'rewardText', case when p.reward is null then null else public.fco_inv_reward_text(p.reward) end,
        'claimed', exists (select 1 from public.fco_album_claims k where k.user_id = p_uid and k.page_id = p.id),
        'cards', coalesce((select jsonb_agg(jsonb_build_object('id', a.id, 'name', a.name, 'rarity', a.rarity, 'image', a.image) order by a.sort, a.id)
          from public.fco_album_cards a where a.page_id = p.id), '[]'::jsonb)) order by p.sort, p.id)
      from public.fco_album_pages p where p.active), '[]'::jsonb),
    'owned', coalesce((select jsonb_object_agg(o.card_id::text, o.n) from public.fco_album_owned o where o.user_id = p_uid and o.n > 0), '{}'::jsonb),
    'news', (select count(*) from public.fco_album_offers f join public.fco_album_posts q on q.id = f.post_id
        where q.user_id = p_uid and q.status = 'open' and q.expires_at > now() and f.status = 'pending' and public.fco_album_offer_ok(f))
      + (select count(*) from public.fco_album_offers f where f.user_id = p_uid and not f.seen))
  from public.fco_album_config c where c.id = 1
$$;

create or replace function public.fco_album_offer_json(o public.fco_album_offers, p_name text) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('id', o.id, 'post', o.post_id, 'name', p_name, 'give', to_jsonb(o.give), 'take', to_jsonb(o.take), 'ok', public.fco_album_offer_ok(o),
    'status', case when o.status = 'pending' and not exists (select 1 from public.fco_album_posts p where p.id = o.post_id and p.status = 'open' and p.expires_at > now())
      then 'closed' else o.status end, 'fresh', not o.seen, 'at', floor(extract(epoch from o.created_at) * 1000))
$$;
create or replace function public.fco_album_post_json(p public.fco_album_posts, p_uid uuid) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('id', p.id, 'name', public.fco_public_name(p.user_id), 'want', to_jsonb(p.want), 'any', cardinality(p.give) = 0,
    'pool', to_jsonb(public.fco_album_pool(p)), 'at', floor(extract(epoch from p.created_at) * 1000), 'until', floor(extract(epoch from p.expires_at) * 1000),
    'offers', case when p.user_id = p_uid then coalesce((select jsonb_agg(public.fco_album_offer_json(o, public.fco_public_name(o.user_id)) order by o.id desc)
      from public.fco_album_offers o where o.post_id = p.id and o.status = 'pending'), '[]'::jsonb) else '[]'::jsonb end,
    'sent', exists (select 1 from public.fco_album_offers o where o.post_id = p.id and o.user_id = p_uid and o.status = 'pending'))
$$;

-- Bảng đổi bài: tin của mình (kèm đề nghị nhận được), tin người khác, đề nghị đã gửi, lịch sử giao dịch của mình.
create or replace function public.fco_album_trades(p_mark boolean default true) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare uid uuid := public.fco_album_user(); mine jsonb; others jsonb; sent jsonb; history jsonb;
begin
  perform public.fco_album_lock(uid);
  select coalesce(jsonb_agg(public.fco_album_post_json(p, uid) order by p.id desc), '[]'::jsonb) into mine
    from public.fco_album_posts p where p.user_id = uid and p.status = 'open' and p.expires_at > now();
  -- Tối đa 60 tin: tin mình có lá dư để đưa đứng trước, rồi mới nhất.
  select coalesce(jsonb_agg(public.fco_album_post_json(p, uid) order by x.can desc, p.id desc), '[]'::jsonb) into others from (
    select q.id, exists (select 1 from public.fco_album_owned o where o.user_id = uid and o.n >= 2 and o.card_id = any(q.want)) as can
      from public.fco_album_posts q where q.status = 'open' and q.expires_at > now() and q.user_id <> uid and not public.fco_is_sub(q.user_id)
      order by can desc, q.id desc limit 60) x join public.fco_album_posts p on p.id = x.id;
  select coalesce(jsonb_agg(public.fco_album_offer_json(o, public.fco_public_name(p.user_id)) order by o.id desc), '[]'::jsonb) into sent
    from (select * from public.fco_album_offers where user_id = uid order by id desc limit 20) o join public.fco_album_posts p on p.id = o.post_id;
  select coalesce(jsonb_agg(jsonb_build_object('id', l.id, 'name', coalesce(public.fco_public_name(case when l.owner = uid then l.sender else l.owner end), 'Tài khoản đã xoá'),
      'gave', to_jsonb(case when l.owner = uid then l.owner_gave else l.sender_gave end), 'got', to_jsonb(case when l.owner = uid then l.sender_gave else l.owner_gave end),
      'at', floor(extract(epoch from l.at) * 1000)) order by l.id desc), '[]'::jsonb) into history
    from (select * from public.fco_album_trade_log where owner = uid or sender = uid order by id desc limit 50) l;
  if coalesce(p_mark, true) then update public.fco_album_offers set seen = true where user_id = uid and not seen; end if;
  return jsonb_build_object('mine', mine, 'others', others, 'sent', sent, 'history', history, 'state', public.fco_album_view(uid));
end;
$$;

create or replace function public.fco_album_post(p_want integer[], p_give integer[] default '{}') returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare uid uuid := public.fco_album_user(); r jsonb := public.fco_album_rules()->'trade'; g integer[] := coalesce(p_give, '{}');
begin
  if public.fco_is_sub(uid) then raise exception 'FCO_SUB_ACCOUNT' using errcode = 'P0001'; end if;
  perform public.fco_album_lock(uid);
  if not public.fco_album_ids_ok(p_want, (r->>'cards')::integer) or p_want && g
     or (cardinality(g) > 0 and not public.fco_album_ids_ok(g, (r->>'cards')::integer)) then raise exception 'FCO_ALBUM_BAD' using errcode = '22023'; end if;
  if not public.fco_album_spare_ok(uid, g) then raise exception 'FCO_ALBUM_SPARE' using errcode = 'P0001'; end if;
  if cardinality(g) > 0 and not (public.fco_album_mix(p_want) && public.fco_album_mix(g)) then raise exception 'FCO_ALBUM_RARITY' using errcode = 'P0001'; end if;
  if (select count(*) from public.fco_album_posts where user_id = uid and status = 'open' and expires_at > now()) >= (r->>'posts')::integer then
    raise exception 'FCO_ALBUM_TRADE_OPEN' using errcode = 'P0001';
  end if;
  insert into public.fco_album_posts (user_id, want, give, expires_at) values (uid, p_want, g, now() + make_interval(days => (r->>'days')::integer));
  return public.fco_album_trades(false);
end;
$$;

create or replace function public.fco_album_post_cancel(p_id bigint) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare uid uuid := public.fco_album_user();
begin
  perform public.fco_album_lock(uid);
  update public.fco_album_posts set status = 'cancelled' where id = p_id and user_id = uid and status = 'open';
  if not found then raise exception 'FCO_ALBUM_TRADE_GONE' using errcode = 'P0001'; end if;
  update public.fco_album_offers set status = 'closed', seen = false where post_id = p_id and status = 'pending';
  return public.fco_album_trades(false);
end;
$$;

-- Xác nhận lần 1: người gửi chọn đúng lá mình đưa và lá mình nhận.
create or replace function public.fco_album_offer(p_post bigint, p_give integer[], p_take integer[]) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare uid uuid := public.fco_album_user(); r jsonb := public.fco_album_rules()->'trade'; p public.fco_album_posts;
begin
  if public.fco_is_sub(uid) then raise exception 'FCO_SUB_ACCOUNT' using errcode = 'P0001'; end if;
  perform public.fco_album_lock(uid);
  select * into p from public.fco_album_posts where id = p_post and status = 'open' and expires_at > now();
  if not found then raise exception 'FCO_ALBUM_TRADE_GONE' using errcode = 'P0001'; end if;
  if p.user_id = uid then raise exception 'FCO_ALBUM_TRADE_SELF' using errcode = 'P0001'; end if;
  if not public.fco_album_ids_ok(p_give, (r->>'cards')::integer) or not public.fco_album_ids_ok(p_take, (r->>'cards')::integer) or not (p_give <@ p.want) then
    raise exception 'FCO_ALBUM_BAD' using errcode = '22023';
  end if;
  if public.fco_album_mix(p_give) <> public.fco_album_mix(p_take) then raise exception 'FCO_ALBUM_RARITY' using errcode = 'P0001'; end if;
  if not public.fco_album_spare_ok(uid, p_give) then raise exception 'FCO_ALBUM_SPARE' using errcode = 'P0001'; end if;
  if not (p_take <@ public.fco_album_pool(p)) then raise exception 'FCO_ALBUM_OFFER_STALE' using errcode = 'P0001'; end if;
  if exists (select 1 from public.fco_album_offers where post_id = p.id and user_id = uid and status = 'pending') then raise exception 'FCO_ALBUM_OFFER_SENT' using errcode = 'P0001'; end if;
  if (select count(*) from public.fco_album_offers o join public.fco_album_posts q on q.id = o.post_id and q.status = 'open' and q.expires_at > now()
      where o.user_id = uid and o.status = 'pending') >= (r->>'offers')::integer then raise exception 'FCO_ALBUM_OFFER_MAX' using errcode = 'P0001'; end if;
  insert into public.fco_album_offers (post_id, user_id, give, take) values (p.id, uid, p_give, p_take);
  return public.fco_album_trades(false);
end;
$$;

create or replace function public.fco_album_offer_cancel(p_id bigint) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare uid uuid := public.fco_album_user();
begin
  perform public.fco_album_lock(uid);
  update public.fco_album_offers set status = 'cancelled' where id = p_id and user_id = uid and status = 'pending';
  if not found then raise exception 'FCO_ALBUM_TRADE_GONE' using errcode = 'P0001'; end if;
  return public.fco_album_trades(false);
end;
$$;

-- Xác nhận lần 2 (chủ tin): p_ok = true thì đổi ngay, false thì từ chối. Khoá hai người theo thứ tự mã để không khoá chéo.
create or replace function public.fco_album_offer_answer(p_id bigint, p_ok boolean) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare uid uuid := public.fco_album_user(); other uuid; o public.fco_album_offers; p public.fco_album_posts; w integer[]; g integer[]; c integer; daily integer := (public.fco_album_rules()->'trade'->>'daily')::integer;
begin
  select f.user_id into other from public.fco_album_offers f join public.fco_album_posts q on q.id = f.post_id where f.id = p_id and q.user_id = uid;
  if other is null or p_ok is null then raise exception 'FCO_ALBUM_TRADE_GONE' using errcode = 'P0001'; end if;
  perform public.fco_album_lock(least(uid, other));
  perform public.fco_album_lock(greatest(uid, other));
  select * into o from public.fco_album_offers where id = p_id for update;
  select * into p from public.fco_album_posts where id = o.post_id for update;
  if o.status <> 'pending' or p.status <> 'open' or p.expires_at <= now() then raise exception 'FCO_ALBUM_TRADE_GONE' using errcode = 'P0001'; end if;
  if not p_ok then
    update public.fco_album_offers set status = 'declined', seen = false where id = o.id;
    return public.fco_album_trades(false);
  end if;
  if public.fco_is_sub(uid) then raise exception 'FCO_SUB_ACCOUNT' using errcode = 'P0001'; end if;
  if not public.fco_album_offer_ok(o) or public.fco_album_mix(o.give) <> public.fco_album_mix(o.take) then raise exception 'FCO_ALBUM_OFFER_STALE' using errcode = 'P0001'; end if;
  if (select trades from public.fco_album_days where user_id = uid and day = public.fco_today()) >= daily then raise exception 'FCO_ALBUM_TRADE_DAILY' using errcode = 'P0001'; end if;
  if (select trades from public.fco_album_days where user_id = other and day = public.fco_today()) >= daily then raise exception 'FCO_ALBUM_TRADE_OTHER' using errcode = 'P0001'; end if;
  foreach c in array o.give loop perform public.fco_album_add(other, c, -1); perform public.fco_album_add(uid, c, 1); end loop;
  foreach c in array o.take loop perform public.fco_album_add(uid, c, -1); perform public.fco_album_add(other, c, 1); end loop;
  update public.fco_album_days set trades = trades + 1 where user_id in (uid, other) and day = public.fco_today();
  update public.fco_album_offers set status = 'done', seen = false where id = o.id;
  insert into public.fco_album_trade_log (offer_id, owner, sender, owner_gave, sender_gave) values (o.id, uid, other, o.take, o.give);
  -- Bỏ các lá đã đổi khỏi tin; tìm đủ hoặc hết lá đưa thì đóng tin.
  select coalesce(array_agg(x), '{}') into w from unnest(p.want) x where not (x = any(o.give));
  select coalesce(array_agg(x), '{}') into g from unnest(p.give) x where not (x = any(o.take));
  if cardinality(w) = 0 or (cardinality(p.give) > 0 and cardinality(g) = 0) then
    update public.fco_album_posts set status = 'done' where id = p.id;
    update public.fco_album_offers set status = 'closed', seen = false where post_id = p.id and status = 'pending';
  else
    update public.fco_album_posts set want = w, give = g where id = p.id;
  end if;
  return public.fco_album_trades(false);
end;
$$;

revoke all on function public.fco_album_lock(uuid), public.fco_album_view(uuid), public.fco_album_ids_ok(integer[], integer), public.fco_album_spare_ok(uuid, integer[]), public.fco_album_mix(integer[]),
  public.fco_album_pool(public.fco_album_posts), public.fco_album_offer_ok(public.fco_album_offers), public.fco_album_offer_json(public.fco_album_offers, text),
  public.fco_album_post_json(public.fco_album_posts, uuid) from public, anon, authenticated;
revoke all on function public.fco_album_trades(boolean), public.fco_album_post(integer[], integer[]), public.fco_album_post_cancel(bigint), public.fco_album_offer(bigint, integer[], integer[]),
  public.fco_album_offer_cancel(bigint), public.fco_album_offer_answer(bigint, boolean) from public, anon;
grant execute on function public.fco_album_trades(boolean), public.fco_album_post(integer[], integer[]), public.fco_album_post_cancel(bigint), public.fco_album_offer(bigint, integer[], integer[]),
  public.fco_album_offer_cancel(bigint), public.fco_album_offer_answer(bigint, boolean) to authenticated;

commit;

notify pgrst, 'reload schema';
