begin;

-- Đường chuyền siêu sao · TỰ CHỌN SIÊU SAO (Tuyển chọn cầu thủ bằng Huy Hiệu). Chạy SAU 202612040009_fco_dcss_quick_ms_auto.sql. Chạy lại được.
-- Người dùng 2026-12-04: "cơ chế tự chọn siêu sao giống với tuyển chọn siêu sao ở sự kiện cờ tỷ phú" → làm như fco_ctp_draft (202611220004_fco_ctp_draft.sql):
--   · Danh sách cầu thủ hợp lệ = CÙNG danh sách mùa / cấp thẻ của Cờ tỷ phú (chép từ fco_ctp_draft_pool sang fco_dcss_draft_pool; src/dcss-play.ts DCSS_DRAFT.levels = CTP_DRAFT.levels).
--   · Khác Cờ tỷ phú theo bảng hướng dẫn DCSS (ảnh mẫu): lượt mở 1 / 2 / 3 / từ 4 chọn đủ 10 / 8 / 7 / 5 cầu thủ khác nhau, tổng giá trị (giá thị trường hiện tại) ≤ 7.000.000.000 BP.
--   · Mỗi lần dùng 1 Huy Hiệu → nhận ngẫu nhiên 1 cầu thủ trong nhóm, tỷ lệ NGHỊCH VỚI GIÁ (như Cờ tỷ phú), cầu thủ vào kho máy chủ.
--   · Huy Hiệu ở cột fco_dcss_players.badges — nguồn là quà Shop mốc 10.500 điểm (máy chủ Shop CHƯA làm nên hiện chưa ai có huy hiệu).

do $$
begin
  if to_regclass('public.fco_ctp_draft_pool') is null or (select count(*) from public.fco_ctp_draft_pool) = 0 then
    raise exception 'Chưa có danh sách Tuyển chọn của Cờ tỷ phú (fco_ctp_draft_pool): chạy 202611220004_fco_ctp_draft.sql trước.';
  end if;
end $$;

create table if not exists public.fco_dcss_draft_pool (
  player_id integer primary key,
  level smallint not null check (level between 1 and 13)
);
alter table public.fco_dcss_draft_pool enable row level security;
revoke all on public.fco_dcss_draft_pool from anon, authenticated;
delete from public.fco_dcss_draft_pool;
insert into public.fco_dcss_draft_pool (player_id, level) select player_id, level from public.fco_ctp_draft_pool;

alter table public.fco_dcss_players
  add column if not exists badges integer not null default 0 check (badges >= 0),
  add column if not exists draft_count integer not null default 0 check (draft_count >= 0);

-- Hằng số (src/dcss-play.ts DCSS_DRAFT ghi cùng số — tests/dcss.test.ts so khớp).
create or replace function public.fco_dcss_draft_rules() returns jsonb language sql immutable set search_path = '' as $$
  select '{"cap": 7000000000, "sizes": [10, 8, 7, 5]}'::jsonb
$$;

-- Như 202612040007_fco_dcss_cards.sql, thêm số Huy Hiệu và số lần đã Tuyển chọn (quyết định số cầu thủ phải chọn).
create or replace function public.fco_dcss_view(p_uid uuid) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'points', coalesce(s.points, 0),
    'plays', coalesce(s.plays, 0),
    'firstDone', coalesce(s.first_done, false),
    'boards', greatest(0, public.fco_dcss_boards_earned(coalesce(s.points, 0)) - coalesce(s.boards_used, 0)),
    'board', s.board,
    'special', coalesce(s.special, 0),
    'x2', coalesce(s.x2, 0),
    'coupons', to_jsonb(coalesce(s.coupons, '{}'::integer[])),
    'cards', jsonb_build_object('chance', coalesce(s.card_chance, 0), 'luck', coalesce(s.card_luck, 0)),
    'missions', coalesce(s.missions, '[]'::jsonb),
    'wheel', jsonb_build_object(
      'plays', coalesce(s.paid_plays, 0),
      'claimed', coalesce((select jsonb_agg(5 * i order by i) from generate_series(1, 10) i where coalesce(s.wheel_claimed, 0) & (1 << (i - 1)) <> 0), '[]'::jsonb),
      'tickets', coalesce(s.wheel_tickets, 0),
      'spins', coalesce(s.wheel_spins, 0)),
    'pending', s.pending,
    'badges', coalesce(s.badges, 0),
    'draftOpened', coalesce(s.draft_count, 0))
  from (select 1) one left join public.fco_dcss_players s on s.user_id = p_uid
$$;

-- Tuyển chọn: p_players = đúng N cầu thủ khác nhau trong danh sách hợp lệ (N theo số lần đã mở), tổng giá ≤ 7 tỷ BP; trừ 1 Huy Hiệu,
-- nhận ngẫu nhiên 1 người (tỷ lệ nghịch giá) vào kho máy chủ.
create or replace function public.fco_dcss_draft(p_players integer[]) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := public.fco_require_user(); st public.fco_dcss_players; rules jsonb := public.fco_dcss_draft_rules(); sizes jsonb := rules->'sizes';
  need integer; n integer := coalesce(array_length(p_players, 1), 0);
  total numeric := 0; inv_sum double precision := 0; r double precision; acc double precision := 0; picked integer; lvl integer; rec record;
  d jsonb; card jsonb; chances jsonb := '[]';
begin
  if not public.fco_dcss_open() then raise exception 'FCO_EVENT_CLOSED' using errcode = 'P0001'; end if;
  perform public.fco_wallet_lock(uid);
  select * into st from public.fco_dcss_players where user_id = uid for update;
  if not found or st.badges < 1 then raise exception 'FCO_DCSS_NO_BADGE' using errcode = 'P0001'; end if;
  need := (sizes->>least(st.draft_count, jsonb_array_length(sizes) - 1))::integer;
  if n <> need or (select count(distinct x) from unnest(p_players) x) <> need then raise exception 'FCO_DCSS_DRAFT_SIZE' using errcode = '22023'; end if;
  create temp table if not exists _dcss_draft (player_id integer, level integer, price bigint) on commit drop;
  delete from _dcss_draft;
  insert into _dcss_draft select x, p.level, public.fco_inv_price(x, p.level) from unnest(p_players) x left join public.fco_dcss_draft_pool p on p.player_id = x;
  if exists (select 1 from _dcss_draft where level is null) then raise exception 'FCO_DCSS_DRAFT_PLAYER' using errcode = '22023'; end if;
  if exists (select 1 from _dcss_draft where coalesce(price, 0) <= 0) then raise exception 'FCO_DCSS_DRAFT_PRICE' using errcode = 'P0001'; end if;
  select sum(price), sum(1.0 / price) into total, inv_sum from _dcss_draft;
  if total > (rules->>'cap')::bigint then raise exception 'FCO_DCSS_DRAFT_CAP' using errcode = 'P0001'; end if;
  r := random() * inv_sum;
  for rec in select * from _dcss_draft order by player_id loop
    acc := acc + 1.0 / rec.price;
    chances := chances || jsonb_build_object('playerId', rec.player_id, 'level', rec.level, 'price', rec.price, 'chance', round((1.0 / rec.price / inv_sum)::numeric, 6));
    if picked is null and r < acc then picked := rec.player_id; lvl := rec.level; end if;
  end loop;
  if picked is null then select player_id, level into picked, lvl from _dcss_draft order by price limit 1; end if;
  update public.fco_dcss_players set badges = badges - 1, draft_count = draft_count + 1, updated_at = now() where user_id = uid;
  d := public.fco_inv_lock(uid);
  card := public.fco_inv_new_card(picked, lvl);
  d := d || jsonb_build_object('cards', jsonb_build_array(card) || coalesce(d->'cards', '[]'));
  d := public.fco_inv_history(d, 'event', 'Đường chuyền siêu sao · Tự chọn siêu sao (lượt ' || (st.draft_count + 1) || ')',
    public.fco_inv_name(picked) || ' +' || lvl || ' · OVR ' || public.fco_inv_ovr(picked, lvl) || ' · chọn từ ' || need || ' cầu thủ, tổng ' || public.fco_inv_money(total::bigint) || ' BP');
  return jsonb_build_object('card', card, 'playerId', picked, 'level', lvl, 'chances', chances, 'total', total::bigint,
    'state', public.fco_dcss_view(uid), 'wallet', public.fco_wallet_json(uid), 'save', public.fco_inv_store(uid, d));
end;
$$;

revoke all on function public.fco_dcss_draft_rules(), public.fco_dcss_draft(integer[]) from public, anon;
grant execute on function public.fco_dcss_draft(integer[]) to authenticated;

commit;