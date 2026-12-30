-- SỔ SƯU TẦM (người dùng 2026-12-27): mở pack 10 lá bài, 5 độ hiếm Common / Uncommon / Rare / Epic / Legendary; mỗi người một
-- quyển sổ, đủ bài một trang chủ đề thì nhận quà trang đó (mỗi trang 1 lần); người chơi đổi bài lấy bài với nhau.
-- Lá bài sưu tầm KHÔNG phải thẻ cầu thủ: không ra sân, không đập, không bán.
-- File này chỉ dựng máy chủ, TẮT sẵn (fco_album_config.open = false): người chơi chưa dùng được, admin gọi thử được.
-- Trang + lá bài + quà nằm ở bảng fco_album_pages / fco_album_cards, thêm sau bằng migration riêng khi có ảnh.
-- Quà trang để trống (null) = "sẽ cập nhật": trang đủ bài vẫn chưa nhận được cho tới khi có quà.
-- Chạy lại được.
begin;

-- Cấu hình chung (1 dòng).
create table if not exists public.fco_album_config (
  id integer primary key default 1 check (id = 1),
  open boolean not null default false,
  rules jsonb not null
);
insert into public.fco_album_config (id, rules) values (1, '{
  "size": 10,
  "odds": [60, 25, 10.5, 3.5, 1],
  "lastOdds": [0, 0, 80, 16, 4],
  "free": 1,
  "fc": {"price": 100, "limit": 50},
  "bp": {"price": 50000000, "limit": 5},
  "missions": [
    {"id": "win3", "kind": "ranked_win", "need": 3, "packs": 1},
    {"id": "pen20", "kind": "penalty_hit", "need": 20, "packs": 1},
    {"id": "up10", "kind": "upgrade_ok", "need": 10, "packs": 1}
  ],
  "trade": {"daily": 10, "open": 5, "days": 3}
}') on conflict (id) do nothing;

create table if not exists public.fco_album_pages (
  id text primary key check (id ~ '^[a-z0-9-]{1,32}$'),
  name text not null,
  sort integer not null default 0,
  active boolean not null default true,
  reward jsonb check (reward is null or jsonb_typeof(reward) = 'array')
);
create table if not exists public.fco_album_cards (
  id integer primary key,
  page_id text not null references public.fco_album_pages(id),
  name text not null,
  rarity integer not null check (rarity between 1 and 5),
  sort integer not null default 0,
  image text
);
create index if not exists fco_album_cards_page on public.fco_album_cards (page_id);

create table if not exists public.fco_album_players (
  user_id uuid primary key references auth.users(id) on delete cascade,
  packs integer not null default 0 check (packs >= 0),
  opened integer not null default 0,
  updated_at timestamptz not null default now()
);
create table if not exists public.fco_album_days (
  user_id uuid not null references auth.users(id) on delete cascade,
  day date not null,
  free integer not null default 0,
  missions text[] not null default '{}',
  fc integer not null default 0,
  bp integer not null default 0,
  trades integer not null default 0,
  primary key (user_id, day)
);
create table if not exists public.fco_album_owned (
  user_id uuid not null references auth.users(id) on delete cascade,
  card_id integer not null references public.fco_album_cards(id),
  n integer not null default 0 check (n >= 0),
  first_at timestamptz not null default now(),
  primary key (user_id, card_id)
);
create table if not exists public.fco_album_claims (
  user_id uuid not null references auth.users(id) on delete cascade,
  page_id text not null references public.fco_album_pages(id),
  rewards jsonb not null,
  at timestamptz not null default now(),
  primary key (user_id, page_id)
);
-- Lá bài đem đổi được giữ lại (trừ khỏi sổ) từ lúc đăng tới khi đổi xong / huỷ / hết hạn.
create table if not exists public.fco_album_trades (
  id bigserial primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  give_card integer not null references public.fco_album_cards(id),
  want_card integer not null references public.fco_album_cards(id),
  status text not null default 'open' check (status in ('open', 'done', 'cancelled', 'expired')),
  taker uuid references auth.users(id) on delete set null,
  seen boolean not null default true,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  closed_at timestamptz,
  check (give_card <> want_card)
);
create index if not exists fco_album_trades_open on public.fco_album_trades (created_at desc) where status = 'open';
create index if not exists fco_album_trades_want on public.fco_album_trades (want_card) where status = 'open';
create index if not exists fco_album_trades_user on public.fco_album_trades (user_id, id desc);
-- Nhật ký mở pack (tra khi người chơi hỏi).
create table if not exists public.fco_album_log (
  id bigserial primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  packs integer not null,
  cards integer[] not null,
  at timestamptz not null default now()
);
create index if not exists fco_album_log_user on public.fco_album_log (user_id, id desc);

do $$
declare t text;
begin
  foreach t in array array['config', 'pages', 'cards', 'players', 'days', 'owned', 'claims', 'trades', 'log'] loop
    execute format('alter table public.fco_album_%s enable row level security', t);
    execute format('revoke all on public.fco_album_%s from public, anon, authenticated', t);
  end loop;
end $$;
revoke all on sequence public.fco_album_trades_id_seq, public.fco_album_log_id_seq from public, anon, authenticated;

-- Người gọi: đã đăng nhập; lúc tắt chỉ admin dùng thử được.
create or replace function public.fco_album_user() returns uuid language plpgsql stable security definer set search_path = '' as $$
declare uid uuid := public.fco_require_user();
begin
  if not coalesce((select open from public.fco_album_config where id = 1), false)
     and not exists (select 1 from public.fco_admins where user_id = uid) then
    raise exception 'FCO_ALBUM_CLOSED' using errcode = 'P0001';
  end if;
  return uid;
end;
$$;

create or replace function public.fco_album_rules() returns jsonb language sql stable security definer set search_path = '' as $$
  select rules from public.fco_album_config where id = 1
$$;

-- Khoá dòng người chơi (mọi lệnh đổi sổ đều khoá dòng này trước), tạo sẵn dòng của hôm nay, trả bài của lời đổi đã hết hạn.
create or replace function public.fco_album_lock(p_uid uuid) returns void language plpgsql volatile security definer set search_path = '' as $$
declare r record;
begin
  insert into public.fco_album_players (user_id) values (p_uid) on conflict (user_id) do nothing;
  perform 1 from public.fco_album_players where user_id = p_uid for update;
  insert into public.fco_album_days (user_id, day) values (p_uid, public.fco_today()) on conflict (user_id, day) do nothing;
  for r in update public.fco_album_trades set status = 'expired', closed_at = now()
      where user_id = p_uid and status = 'open' and expires_at <= now() returning give_card loop
    perform public.fco_album_add(p_uid, r.give_card, 1);
  end loop;
end;
$$;

-- Cộng / trừ bài. Trừ quá số đang có → lỗi.
create or replace function public.fco_album_add(p_uid uuid, p_card integer, p_n integer) returns void language plpgsql volatile security definer set search_path = '' as $$
begin
  if p_n > 0 then
    insert into public.fco_album_owned as o (user_id, card_id, n) values (p_uid, p_card, p_n)
      on conflict (user_id, card_id) do update set n = o.n + excluded.n;
  else
    update public.fco_album_owned set n = n + p_n where user_id = p_uid and card_id = p_card and n + p_n >= 0;
    if not found then raise exception 'FCO_ALBUM_NO_CARD' using errcode = 'P0001'; end if;
  end if;
end;
$$;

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
    'news', (select count(*) from public.fco_album_trades t where t.user_id = p_uid and t.status = 'done' and not t.seen))
  from public.fco_album_config c where c.id = 1
$$;

create or replace function public.fco_album_state() returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare uid uuid := public.fco_album_user();
begin
  perform public.fco_album_lock(uid);
  return jsonb_build_object('state', public.fco_album_view(uid));
end;
$$;

-- Nhận pack miễn phí: p_source = 'free' hoặc mã nhiệm vụ trong ngày.
create or replace function public.fco_album_claim_pack(p_source text) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare uid uuid := public.fco_album_user(); rules jsonb := public.fco_album_rules(); d public.fco_album_days; m jsonb; k integer;
begin
  perform public.fco_album_lock(uid);
  select * into d from public.fco_album_days where user_id = uid and day = public.fco_today();
  if p_source = 'free' then
    k := (rules->>'free')::integer - d.free;
    if k <= 0 then raise exception 'FCO_ALBUM_CLAIMED' using errcode = 'P0001'; end if;
    update public.fco_album_days set free = free + k where user_id = uid and day = d.day;
  else
    select value into m from jsonb_array_elements(rules->'missions') where value->>'id' = p_source;
    if m is null then raise exception 'FCO_ALBUM_BAD' using errcode = '22023'; end if;
    if p_source = any(d.missions) then raise exception 'FCO_ALBUM_CLAIMED' using errcode = 'P0001'; end if;
    if coalesce((select n from public.fco_grind_progress where user_id = uid and kind = m->>'kind' and period = 'day' and pkey = d.day), 0) < (m->>'need')::integer then
      raise exception 'FCO_ALBUM_MISSION' using errcode = 'P0001';
    end if;
    k := (m->>'packs')::integer;
    update public.fco_album_days set missions = missions || p_source where user_id = uid and day = d.day;
  end if;
  update public.fco_album_players set packs = packs + k, updated_at = now() where user_id = uid;
  return jsonb_build_object('got', k, 'state', public.fco_album_view(uid));
end;
$$;

-- Mua pack bằng FC / BP, có giới hạn mỗi ngày. Thứ tự khoá: ví → kho → sổ.
create or replace function public.fco_album_buy(p_with text, p_count integer) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare uid uuid := public.fco_album_user(); r jsonb; bought integer; cost bigint; d jsonb; rec jsonb;
begin
  if p_with is null or p_with not in ('fc', 'bp') then raise exception 'FCO_ALBUM_BAD' using errcode = '22023'; end if;
  if p_count is null or p_count < 1 or p_count > 50 then raise exception 'FCO_BAD_COUNT' using errcode = '22023'; end if;
  r := public.fco_album_rules()->p_with;
  cost := (r->>'price')::bigint * p_count;
  perform public.fco_wallet_lock(uid);
  if p_with = 'bp' then d := public.fco_inv_lock(uid); end if;
  perform public.fco_album_lock(uid);
  select case p_with when 'fc' then fc else bp end into bought from public.fco_album_days where user_id = uid and day = public.fco_today();
  if bought + p_count > (r->>'limit')::integer then raise exception 'FCO_ALBUM_LIMIT' using errcode = 'P0001'; end if;
  if p_with = 'fc' then
    perform public.fco_apply_fc(uid, -cost, 'album', jsonb_build_object('packs', p_count));
    update public.fco_album_days set fc = fc + p_count where user_id = uid and day = public.fco_today();
  else
    if not public.fco_inv_server_owned(uid) then raise exception 'FCO_NO_SAVE' using errcode = 'P0001'; end if;
    if coalesce((d->>'balance')::bigint, 0) < cost then raise exception 'FCO_NOT_ENOUGH_BP' using errcode = 'P0001'; end if;
    d := d || jsonb_build_object('balance', (d->>'balance')::bigint - cost);
    d := public.fco_inv_history(d, 'event', 'Sổ sưu tầm · mua ' || p_count || ' pack', '−' || public.fco_inv_money(cost) || ' BP');
    rec := public.fco_inv_store(uid, d);
    update public.fco_album_days set bp = bp + p_count where user_id = uid and day = public.fco_today();
  end if;
  update public.fco_album_players set packs = packs + p_count, updated_at = now() where user_id = uid;
  return jsonb_build_object('got', p_count, 'state', public.fco_album_view(uid), 'wallet', public.fco_wallet_json(uid), 'save', rec);
end;
$$;

-- Bốc 1 lá: chọn độ hiếm theo trọng số (bỏ độ hiếm chưa có lá nào), rồi chọn đều trong độ hiếm đó.
create or replace function public.fco_album_draw(p_odds jsonb) returns integer language plpgsql volatile security definer set search_path = '' as $$
declare total double precision; r double precision; w record; pick integer; out integer;
begin
  select sum(x.w) into total from (select (e.value)::text::double precision as w, e.ordinality as k from jsonb_array_elements(p_odds) with ordinality e) x
    where exists (select 1 from public.fco_album_cards a join public.fco_album_pages p on p.id = a.page_id and p.active where a.rarity = x.k);
  if coalesce(total, 0) > 0 then
    r := random() * total;
    for w in select x.k, x.w from (select (e.value)::text::double precision as w, e.ordinality as k from jsonb_array_elements(p_odds) with ordinality e) x
        where x.w > 0 and exists (select 1 from public.fco_album_cards a join public.fco_album_pages p on p.id = a.page_id and p.active where a.rarity = x.k) order by x.k loop
      pick := w.k; r := r - w.w;
      exit when r < 0;
    end loop;
  end if;
  select a.id into out from public.fco_album_cards a join public.fco_album_pages p on p.id = a.page_id and p.active
    where pick is null or a.rarity = pick order by random() limit 1;
  if out is null then raise exception 'FCO_ALBUM_EMPTY' using errcode = 'P0001'; end if;
  return out;
end;
$$;

-- Mở 1–10 pack. Lá cuối của mỗi pack chắc chắn từ Rare trở lên (lastOdds). Trả {cards:[{id,isNew}]} theo thứ tự từng pack.
create or replace function public.fco_album_open(p_count integer) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare uid uuid := public.fco_album_user(); rules jsonb := public.fco_album_rules(); size integer := (rules->>'size')::integer;
  c integer; ids integer[] := '{}'; have integer[]; out jsonb := '[]';
begin
  if p_count is null or p_count < 1 or p_count > 10 then raise exception 'FCO_BAD_COUNT' using errcode = '22023'; end if;
  perform public.fco_album_lock(uid);
  update public.fco_album_players set packs = packs - p_count, opened = opened + p_count, updated_at = now() where user_id = uid and packs >= p_count;
  if not found then raise exception 'FCO_ALBUM_NO_PACK' using errcode = 'P0001'; end if;
  select coalesce(array_agg(card_id), '{}') into have from public.fco_album_owned where user_id = uid and n > 0;
  for i in 1 .. p_count * size loop
    c := public.fco_album_draw(case when i % size = 0 then rules->'lastOdds' else rules->'odds' end);
    out := out || jsonb_build_array(jsonb_build_object('id', c, 'isNew', not (c = any(have))));
    ids := ids || c; have := have || c;
  end loop;
  perform public.fco_album_add(uid, x.c, x.n) from (select u as c, count(*)::integer as n from unnest(ids) u group by u) x;
  insert into public.fco_album_log (user_id, packs, cards) values (uid, p_count, ids);
  return jsonb_build_object('cards', out, 'state', public.fco_album_view(uid));
end;
$$;

-- Nhận quà trang đã đủ bài (mỗi trang 1 lần, không trừ bài).
create or replace function public.fco_album_claim_page(p_page text) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare uid uuid := public.fco_album_user(); p public.fco_album_pages; fc bigint; grants jsonb; rec jsonb;
begin
  perform public.fco_wallet_lock(uid);
  perform public.fco_inv_lock(uid);
  perform public.fco_album_lock(uid);
  select * into p from public.fco_album_pages where id = p_page and active;
  if not found then raise exception 'FCO_ALBUM_BAD' using errcode = '22023'; end if;
  if p.reward is null or jsonb_array_length(p.reward) = 0 then raise exception 'FCO_ALBUM_NO_REWARD' using errcode = 'P0001'; end if;
  if exists (select 1 from public.fco_album_claims where user_id = uid and page_id = p.id) then raise exception 'FCO_ALBUM_CLAIMED' using errcode = 'P0001'; end if;
  if not exists (select 1 from public.fco_album_cards where page_id = p.id)
     or exists (select 1 from public.fco_album_cards a where a.page_id = p.id
       and not exists (select 1 from public.fco_album_owned o where o.user_id = uid and o.card_id = a.id and o.n > 0)) then
    raise exception 'FCO_ALBUM_NOT_FULL' using errcode = 'P0001';
  end if;
  if not public.fco_inv_server_owned(uid) then raise exception 'FCO_NO_SAVE' using errcode = 'P0001'; end if;
  insert into public.fco_album_claims (user_id, page_id, rewards) values (uid, p.id, p.reward);
  select coalesce(sum((r->>'fc')::bigint), 0) into fc from jsonb_array_elements(p.reward) r where r ? 'fc';
  if fc > 0 then perform public.fco_apply_fc(uid, fc, 'album_win', jsonb_build_object('page', p.id)); end if;
  grants := coalesce((select jsonb_agg(r) from jsonb_array_elements(p.reward) r where not r ? 'fc'), '[]'::jsonb);
  rec := public.fco_inv_grant(uid, grants, 'event', 'Sổ sưu tầm · đủ bài trang ' || p.name, public.fco_inv_reward_text(p.reward));
  return jsonb_build_object('rewards', p.reward, 'state', public.fco_album_view(uid), 'wallet', public.fco_wallet_json(uid), 'save', rec);
end;
$$;

-- ĐỔI BÀI LẤY BÀI: không kèm FC / BP, hai lá phải cùng độ hiếm, chỉ đổi được lá đang có từ 2 bản.
create or replace function public.fco_album_trade_json(t public.fco_album_trades, p_uid uuid) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('id', t.id, 'give', t.give_card, 'want', t.want_card, 'status', t.status, 'mine', t.user_id = p_uid,
    'name', public.fco_public_name(t.user_id), 'taker', case when t.taker is null then null else public.fco_public_name(t.taker) end,
    'at', floor(extract(epoch from t.created_at) * 1000), 'until', floor(extract(epoch from t.expires_at) * 1000), 'fresh', t.status = 'done' and not t.seen)
$$;

create or replace function public.fco_album_trades(p_mark boolean default true) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare uid uuid := public.fco_album_user(); mine jsonb; others jsonb;
begin
  perform public.fco_album_lock(uid);
  select coalesce(jsonb_agg(public.fco_album_trade_json(t, uid) order by (t.status = 'open') desc, t.id desc), '[]'::jsonb) into mine
    from (select * from public.fco_album_trades where user_id = uid order by (status = 'open') desc, id desc limit 20) t;
  -- Tối đa 100 lời đổi: ưu tiên lời đổi có thể đổi ngay, rồi lá mình chưa có, rồi mới nhất.
  select coalesce(jsonb_agg(public.fco_album_trade_json(t, uid) order by x.rn), '[]'::jsonb) into others from (
    select q.id, row_number() over (order by (coalesce(w.n, 0) >= 2) desc, (coalesce(g.n, 0) = 0) desc, q.id desc) as rn
      from public.fco_album_trades q
      left join public.fco_album_owned w on w.user_id = uid and w.card_id = q.want_card
      left join public.fco_album_owned g on g.user_id = uid and g.card_id = q.give_card
      where q.status = 'open' and q.expires_at > now() and q.user_id <> uid order by rn limit 100) x
    join public.fco_album_trades t on t.id = x.id;
  if coalesce(p_mark, true) then update public.fco_album_trades set seen = true where user_id = uid and not seen; end if;
  return jsonb_build_object('mine', mine, 'others', others, 'state', public.fco_album_view(uid));
end;
$$;

create or replace function public.fco_album_trade_post(p_give integer, p_want integer) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare uid uuid := public.fco_album_user(); r jsonb := public.fco_album_rules()->'trade'; a public.fco_album_cards; b public.fco_album_cards;
begin
  if public.fco_is_sub(uid) then raise exception 'FCO_SUB_ACCOUNT' using errcode = 'P0001'; end if;
  perform public.fco_album_lock(uid);
  select c.* into a from public.fco_album_cards c join public.fco_album_pages p on p.id = c.page_id and p.active where c.id = p_give;
  select c.* into b from public.fco_album_cards c join public.fco_album_pages p on p.id = c.page_id and p.active where c.id = p_want;
  if a.id is null or b.id is null or a.id = b.id then raise exception 'FCO_ALBUM_BAD' using errcode = '22023'; end if;
  if a.rarity <> b.rarity then raise exception 'FCO_ALBUM_RARITY' using errcode = 'P0001'; end if;
  if (select count(*) from public.fco_album_trades where user_id = uid and status = 'open') >= (r->>'open')::integer then
    raise exception 'FCO_ALBUM_TRADE_OPEN' using errcode = 'P0001';
  end if;
  if coalesce((select n from public.fco_album_owned where user_id = uid and card_id = a.id), 0) < 2 then raise exception 'FCO_ALBUM_SPARE' using errcode = 'P0001'; end if;
  perform public.fco_album_add(uid, a.id, -1);
  insert into public.fco_album_trades (user_id, give_card, want_card, expires_at) values (uid, a.id, b.id, now() + make_interval(days => (r->>'days')::integer));
  return public.fco_album_trades(false);
end;
$$;

create or replace function public.fco_album_trade_cancel(p_id bigint) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare uid uuid := public.fco_album_user(); g integer;
begin
  perform public.fco_album_lock(uid);
  update public.fco_album_trades set status = 'cancelled', closed_at = now() where id = p_id and user_id = uid and status = 'open' returning give_card into g;
  if g is null then raise exception 'FCO_ALBUM_TRADE_GONE' using errcode = 'P0001'; end if;
  perform public.fco_album_add(uid, g, 1);
  return public.fco_album_trades(false);
end;
$$;

-- Nhận lời đổi: đưa 1 bản lá họ cần (đang có từ 2 bản), nhận ngay lá họ đem đổi. Khoá hai người theo thứ tự mã để không khoá chéo.
create or replace function public.fco_album_trade_accept(p_id bigint) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare uid uuid := public.fco_album_user(); other uuid; t public.fco_album_trades; r jsonb := public.fco_album_rules()->'trade'; got jsonb;
begin
  if public.fco_is_sub(uid) then raise exception 'FCO_SUB_ACCOUNT' using errcode = 'P0001'; end if;
  select user_id into other from public.fco_album_trades where id = p_id;
  if other is null then raise exception 'FCO_ALBUM_TRADE_GONE' using errcode = 'P0001'; end if;
  if other = uid then raise exception 'FCO_ALBUM_TRADE_SELF' using errcode = 'P0001'; end if;
  perform public.fco_album_lock(least(uid, other));
  perform public.fco_album_lock(greatest(uid, other));
  select * into t from public.fco_album_trades where id = p_id for update;
  if t.status <> 'open' then raise exception 'FCO_ALBUM_TRADE_GONE' using errcode = 'P0001'; end if;
  if (select trades from public.fco_album_days where user_id = uid and day = public.fco_today()) >= (r->>'daily')::integer then
    raise exception 'FCO_ALBUM_TRADE_DAILY' using errcode = 'P0001';
  end if;
  if coalesce((select n from public.fco_album_owned where user_id = uid and card_id = t.want_card), 0) < 2 then raise exception 'FCO_ALBUM_SPARE' using errcode = 'P0001'; end if;
  perform public.fco_album_add(uid, t.want_card, -1);
  perform public.fco_album_add(uid, t.give_card, 1);
  perform public.fco_album_add(other, t.want_card, 1);
  update public.fco_album_trades set status = 'done', taker = uid, seen = false, closed_at = now() where id = t.id;
  update public.fco_album_days set trades = trades + 1 where user_id = uid and day = public.fco_today();
  got := public.fco_album_trades(false);
  return got || jsonb_build_object('got', t.give_card);
end;
$$;

revoke all on function public.fco_album_user(), public.fco_album_rules(), public.fco_album_lock(uuid), public.fco_album_add(uuid, integer, integer), public.fco_album_view(uuid),
  public.fco_album_draw(jsonb), public.fco_album_trade_json(public.fco_album_trades, uuid) from public, anon, authenticated;
revoke all on function public.fco_album_state(), public.fco_album_claim_pack(text), public.fco_album_buy(text, integer), public.fco_album_open(integer),
  public.fco_album_claim_page(text), public.fco_album_trades(boolean), public.fco_album_trade_post(integer, integer), public.fco_album_trade_cancel(bigint),
  public.fco_album_trade_accept(bigint) from public, anon;
grant execute on function public.fco_album_state(), public.fco_album_claim_pack(text), public.fco_album_buy(text, integer), public.fco_album_open(integer),
  public.fco_album_claim_page(text), public.fco_album_trades(boolean), public.fco_album_trade_post(integer, integer), public.fco_album_trade_cancel(bigint),
  public.fco_album_trade_accept(bigint) to authenticated;

commit;

notify pgrst, 'reload schema';
