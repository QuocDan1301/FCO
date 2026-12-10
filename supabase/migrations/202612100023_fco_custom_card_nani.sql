begin;

-- Thẻ riêng sự kiện "Tạo thẻ cầu thủ của bạn" (người dùng 2026-12-10: "Thêm cầu thủ này vào mùa EL rw ovr 133, đây là cầu thủ riêng dùng vé tạo").
-- Thẻ đầu tiên: 4836 Nani (mùa EL, RW, OVR 133 ở +1; ảnh ghép bằng scripts/add-custom-cards.py; danh sách bên game: src/custom-cards.ts).
-- Luật trên trang sự kiện:
--   · không giao dịch      → fco_trade_locks (fco_mkt_buy / fco_mkt_sell đã chặn theo fco_trade_locked);
--   · không ra từ gói      → game loại khỏi bể gói khi dựng bộ dữ liệu (Đồng bộ dữ liệu); không thêm vào fco_ctp_draft_pool;
--   · không lên BXH / LIVE → trigger trên fco_ranks (kỷ lục đập thẻ) và fco_plus8 (BXH đập +8), fco_stp_mission_upgrade không đăng LIVE;
--   · BP = 0 ở mọi cấp    → bảng giá game (player-prices.json) ghi 0, đồng bộ lên fco_cat_players;
--   · vẫn đá GLXH          → không chặn gì thêm.
-- Admin tặng thẻ: Quản trị → Tạo thẻ riêng → Tặng thẻ (fco_admin_mycard_grant) → quà {card, level} vào hàng chờ Quà từ Admin, game nhận
-- vào kho máy chủ (fco_inv_claim_gifts → fco_inv_grant, chỉ cấp thẻ có trong fco_custom_cards).
-- Sau khi chạy: Quản trị FC → Đồng bộ dữ liệu (cầu thủ, giá). Chạy sau 202612100022_fco_goat_open.sql. Chạy lại được.

create table if not exists public.fco_custom_cards (
  player_id integer primary key,
  label text not null default '',
  created_at timestamptz not null default now()
);
alter table public.fco_custom_cards enable row level security;
revoke all on public.fco_custom_cards from anon, authenticated;
insert into public.fco_custom_cards (player_id, label) values (4836, 'Nani · EL')
  on conflict (player_id) do update set label = excluded.label;

create or replace function public.fco_is_custom_card(p_player integer) returns boolean language sql stable security definer set search_path = '' as $$
  select p_player is not null and exists (select 1 from public.fco_custom_cards where player_id = p_player)
$$;
revoke all on function public.fco_is_custom_card(integer) from public, anon, authenticated;

-- BXH Đập +8 cần mùa của thẻ (dù thẻ riêng không lên bảng, giữ đủ dữ liệu như mọi thẻ).
insert into public.fco_player_tiers (player_id, tier) values (4836,'el')
  on conflict (player_id) do update set tier = excluded.tier;

-- Khóa giao dịch.
insert into public.fco_trade_locks (label, first_id, last_id) values ('MYCARD-4836', 4836, 4836)
  on conflict (label) do update set first_id = excluded.first_id, last_id = excluded.last_id;

-- BXH đập thẻ OVR (fco_ranks): kỷ lục bằng thẻ riêng không được ghi — sửa thì giữ kỷ lục cũ, dòng mới thì để trống kỷ lục.
create or replace function public.fco_ranks_skip_custom() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if public.fco_is_custom_card(new.best_player) then
    if tg_op = 'UPDATE' then
      new.best_ovr := old.best_ovr; new.best_player := old.best_player; new.best_level := old.best_level; new.best_at := old.best_at;
    else
      new.best_ovr := 0; new.best_player := null; new.best_level := null; new.best_at := null;
    end if;
  end if;
  return new;
end;
$$;
revoke all on function public.fco_ranks_skip_custom() from public, anon, authenticated;
drop trigger if exists fco_ranks_skip_custom on public.fco_ranks;
create trigger fco_ranks_skip_custom before insert or update on public.fco_ranks for each row execute function public.fco_ranks_skip_custom();

-- BXH Đập +8 nhiều nhất (fco_plus8): bỏ lượt +8 của thẻ riêng (mọi đường ghi: đập trên máy chủ, ghép bản lưu cũ…).
create or replace function public.fco_plus8_skip_custom() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if public.fco_is_custom_card(new.player_id) then return null; end if;
  return new;
end;
$$;
revoke all on function public.fco_plus8_skip_custom() from public, anon, authenticated;
drop trigger if exists fco_plus8_skip_custom on public.fco_plus8;
create trigger fco_plus8_skip_custom before insert on public.fco_plus8 for each row execute function public.fco_plus8_skip_custom();

-- Như 202611150006_fco_grind_missions.sql; thêm: thẻ riêng không đăng dòng LIVE (nhiệm vụ / đếm lượt đập vẫn tính).
create or replace function public.fco_stp_mission_upgrade(p_uid uuid, p_player integer, p_level integer) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare ovr integer := public.fco_inv_ovr(p_player, p_level);
begin
  insert into public.fco_stp_missions(user_id, day, mission)
  select p_uid, public.fco_today(), d.id from public.fco_stp_mission_defs d
  where d.kind = 'upgrade' and p_level >= d.level and public.fco_inv_name(p_player) = any(d.names)
  on conflict do nothing;
  -- BXH "Đập +8 nhiều nhất" (202611140005): đập thành công lên đúng +8 → ghi cầu thủ (mỗi cầu thủ một lần / HLV).
  -- Thẻ riêng bị trigger fco_plus8_skip_custom bỏ qua.
  if p_level = 8 then
    perform public.fco_rank_round_tick();  -- 202611140018: hết vòng thì chốt trước khi ghi lượt +8 mới
    insert into public.fco_plus8(user_id, player_id) values (p_uid, p_player) on conflict do nothing;
  end if;
  -- 202611150006: nhiệm vụ cày (ngày / tuần) đếm mọi lần đập thành công.
  perform public.fco_grind_bump(p_uid, 'upgrade_ok', 1);
  if ovr > public.fco_live_min_ovr() and not public.fco_is_custom_card(p_player) then
    perform public.fco_live_post(p_uid, 'upgrade', '🔥 Chúc mừng HLV ' || public.fco_public_name(p_uid) || ' đập thành công ' || public.fco_inv_name(p_player)
      || ' lên +' || p_level || ' · OVR ' || ovr || '!');
  end if;
end;
$$;

-- Như 202611130015_fco_vqtg_fix_null_bp.sql; thêm quà {card, level}: chỉ cấp thẻ riêng (fco_custom_cards), cấp 1–13.
create or replace function public.fco_inv_grant(p_uid uuid, p_rewards jsonb, p_type text, p_title text, p_detail text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare d jsonb; r jsonb; bp bigint := 0;
begin
  if not public.fco_inv_server_owned(p_uid) then return null; end if;
  d := public.fco_inv_lock(p_uid);
  for r in select value from jsonb_array_elements(coalesce(p_rewards, '[]')) loop
    if r ? 'jackpot' or r ? 'fc' then continue; end if;
    if r ? 'bp' then bp := bp + coalesce((r->>'bp')::bigint, 0);
    elsif r ? 'pack' then d := public.fco_inv_set_stock(d, r->>'pack', public.fco_inv_stock(d, r->>'pack') + coalesce((r->>'count')::bigint, 0));
    elsif r ? 'voucher' then d := public.fco_inv_set_voucher(d, (r->>'voucher')::integer, public.fco_inv_voucher(d, (r->>'voucher')::integer) + coalesce((r->>'count')::bigint, 0));
    elsif r ? 'card' and jsonb_typeof(r->'card') = 'number' and public.fco_is_custom_card((r->>'card')::integer) then
      d := d || jsonb_build_object('cards', jsonb_build_array(public.fco_inv_new_card((r->>'card')::integer,
        greatest(1, least(13, coalesce(case when jsonb_typeof(r->'level') = 'number' then (r->>'level')::integer end, 1))))) || coalesce(d->'cards', '[]'));
    end if;
  end loop;
  d := d || jsonb_build_object('balance', coalesce((d->>'balance')::bigint, 0) + bp);
  d := public.fco_inv_history(d, p_type, p_title, p_detail);
  return public.fco_inv_store(p_uid, d);
end;
$$;

-- Như 202611100013_fco_inventory_server.sql; thêm dòng "Thẻ <tên> +<cấp>" cho quà thẻ riêng.
create or replace function public.fco_inv_reward_text(p_rewards jsonb) returns text language sql stable security definer set search_path = '' as $$
  select coalesce(string_agg(t, ', ' order by k, n), '') from (
    select 0 as k, 0 as n, case when r->>'jackpot' = 'special' then 'Giải Đặc Biệt' else 'Giải Phụ' end || coalesce(' ' || public.fco_inv_money((r->>'fc')::bigint) || ' FC', '') as t
      from jsonb_array_elements(p_rewards) r where r ? 'jackpot'
    union all
    select 1, min(o), coalesce((select name from public.fco_cat_packs where id = p), p) || case when sum(c) > 1 then ' x ' || sum(c) else '' end
      from (select r->>'pack' as p, (r->>'count')::bigint as c, o from jsonb_array_elements(p_rewards) with ordinality x(r, o) where r ? 'pack') s group by p
    union all
    select 2, 0, public.fco_inv_money(sum((r->>'fc')::bigint)::bigint) || ' FC' from jsonb_array_elements(p_rewards) r where r ? 'fc' and not r ? 'jackpot' having count(*) > 0
    union all
    select 3, 0, public.fco_inv_money(sum((r->>'bp')::bigint)::bigint) || ' BP' from jsonb_array_elements(p_rewards) r where r ? 'bp' having count(*) > 0
    union all
    select 4, o, 'Thẻ ' || public.fco_inv_name((r->>'card')::integer) || ' +' || coalesce(r->>'level', '1')
      from jsonb_array_elements(p_rewards) with ordinality x(r, o) where r ? 'card' and jsonb_typeof(r->'card') = 'number'
  ) parts
$$;

-- Admin tặng thẻ riêng cho một tài khoản (kho máy chủ): quà chờ trong fco_admin_gifts, game tự nhận trong ≤ 60 giây khi online.
create or replace function public.fco_admin_mycard_grant(p_user uuid, p_player integer, p_level integer default 1, p_note text default '') returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  admin_id uuid := public.fco_require_admin();
  note text := left(trim(coalesce(p_note, '')), 200);
  gift_id bigint;
begin
  if not exists (select 1 from auth.users where id = p_user) then raise exception 'FCO_USER_NOT_FOUND' using errcode = 'P0001'; end if;
  if not public.fco_is_custom_card(p_player) then raise exception 'FCO_NOT_CUSTOM_CARD' using errcode = '22023'; end if;
  if p_level is null or p_level < 1 or p_level > 13 then raise exception 'FCO_BAD_LEVEL' using errcode = '22023'; end if;
  if not public.fco_inv_server_owned(p_user) then raise exception 'FCO_INVENTORY_LOCAL' using errcode = 'P0001'; end if;
  insert into public.fco_admin_gifts(user_id, rewards, note, actor)
    values (p_user, jsonb_build_array(jsonb_build_object('card', p_player, 'level', p_level)), note, admin_id) returning id into gift_id;
  return jsonb_build_object('id', gift_id);
end;
$$;
revoke all on function public.fco_admin_mycard_grant(uuid, integer, integer, text) from public, anon;
grant execute on function public.fco_admin_mycard_grant(uuid, integer, integer, text) to authenticated;

commit;
