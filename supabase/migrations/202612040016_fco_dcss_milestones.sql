begin;

-- Đường chuyền siêu sao · NHẬN QUÀ MỐC TỪ 100 ĐIỂM (người dùng 2026-12-04: "các mốc từ 100 điểm thì không bấm nhận được").
-- Chạy SAU 202612040014_fco_dcss_draft_bale_ml.sql (cần cột badges của 202612040010_fco_dcss_draft.sql). Chạy lại được.
-- Luật (fco_dcss_ms_rules, khớp src/dcss-milestones.ts — tests/dcss.test.ts so khớp); 1 vòng = 1.500 điểm, mọi mốc tính lại mỗi vòng:
--   · 18 mốc "chọn 1 trong 3" (100 → 1.350): mỗi lần tổng điểm chạm mốc (mỗi vòng 1 lần) được 1 lượt chọn ở chính mốc đó; lượt chưa dùng để dành sang vòng sau.
--   · Mốc 750 / 1.500: mỗi vòng 1 lượt mở thưởng. Mở thưởng: tỷ lệ nhận thẻ cầu thủ EL 1 %, chưa trúng thì +1 % mỗi lần mở sau, tối đa 10 %
--     (trúng thì về lại 1 % — TÔI chọn, bảng hướng dẫn không nói). Không trúng thẻ: mốc 750 → 1 lượt chọn 1 trong 3 quà mốc 750;
--     mốc 1.500 → 1 lượt chọn quà dùng ở Shop quà tích lũy đặc biệt.
--   · Shop: ô i đổi được 1 lần mỗi goal điểm tích lũy (floor(tổng điểm / goal) − số lần đã đổi), mỗi lần tốn 1 lượt chọn quà của mốc 1.500.
--     Ô 10.500 thứ hai = Huy Hiệu Nâng Cấp (dùng ở Tự chọn siêu sao).
--   · Quà vào kho máy chủ (gói / BP / phiếu / thẻ cầu thủ), Thẻ Cơ Hội / Khí Vận và Huy Hiệu cộng vào fco_dcss_players.

do $$
declare rules jsonb := '{"round":1500,"pity":{"base":0.01,"step":0.01,"max":0.1},"picks":{"100":[[{"pack":"dcssm-100-1","count":1},{"bp":8000000}],[{"pack":"dcssm-100-2","count":1},{"bp":8000000}],[{"pack":"dcssm-100-3","count":1},{"bp":8000000}]],"150":[[{"pack":"dcssm-150-1","count":1},{"bp":10000000}],[{"pack":"dcssm-150-2","count":1},{"bp":10000000}],[{"pack":"dcssm-150-3","count":1},{"bp":10000000}]],"200":[[{"pack":"dcssm-200-1","count":1},{"card":"chance","count":1},{"voucher":30,"count":1},{"bp":12000000}],[{"pack":"dcssm-200-2","count":1},{"card":"chance","count":1},{"voucher":30,"count":1},{"bp":12000000}],[{"pack":"dcssm-200-3","count":1},{"card":"chance","count":1},{"voucher":30,"count":1},{"bp":12000000}]],"250":[[{"pack":"dcssm-250-1","count":1},{"bp":16000000}],[{"pack":"dcssm-250-2","count":1},{"bp":16000000}],[{"pack":"dcssm-250-3","count":1},{"bp":16000000}]],"300":[[{"pack":"dcssm-300-1","count":1},{"bp":20000000}],[{"pack":"dcssm-300-2","count":1},{"bp":20000000}],[{"pack":"dcssm-300-3","count":1},{"bp":20000000}]],"350":[[{"pack":"dcssm-350-1","count":1},{"bp":24000000}],[{"pack":"dcssm-350-2","count":1},{"bp":24000000}],[{"pack":"dcssm-350-3","count":1},{"bp":24000000}]],"400":[[{"pack":"dcssm-400-1","count":1},{"bp":28000000}],[{"pack":"dcssm-400-2","count":1},{"bp":28000000}],[{"pack":"dcssm-400-3","count":1},{"bp":28000000}]],"450":[[{"pack":"dcssm-450-1","count":1},{"bp":32000000}],[{"pack":"dcssm-450-2","count":1},{"bp":32000000}],[{"pack":"dcssm-450-3","count":1},{"bp":32000000}]],"500":[[{"pack":"dcssm-500-1","count":1},{"card":"luck","count":1},{"voucher":30,"count":1},{"bp":40000000}],[{"pack":"dcssm-500-2","count":1},{"card":"luck","count":1},{"voucher":30,"count":1},{"bp":40000000}],[{"pack":"dcssm-500-3","count":1},{"card":"luck","count":1},{"voucher":30,"count":1},{"bp":40000000}]],"600":[[{"pack":"dcssm-600-1","count":1},{"bp":60000000}],[{"pack":"dcssm-600-2","count":1},{"bp":60000000}],[{"pack":"dcssm-600-3","count":1},{"bp":60000000}]],"700":[[{"pack":"dcssm-700-1","count":1},{"bp":80000000}],[{"pack":"dcssm-700-2","count":1},{"bp":80000000}],[{"pack":"dcssm-700-3","count":1},{"bp":80000000}]],"800":[[{"pack":"dcssm-800-1","count":1},{"bp":120000000}],[{"pack":"dcssm-800-2","count":1},{"bp":120000000}],[{"pack":"dcssm-800-3","count":1},{"bp":120000000}]],"850":[[{"pack":"dcssm-850-1","count":1},{"bp":160000000}],[{"pack":"dcssm-850-2","count":1},{"bp":160000000}],[{"pack":"dcssm-850-3","count":1},{"bp":160000000}]],"900":[[{"pack":"dcssm-900-1","count":1},{"bp":200000000}],[{"pack":"dcssm-900-2","count":1},{"bp":200000000}],[{"pack":"dcssm-900-3","count":1},{"bp":200000000}]],"950":[[{"pack":"dcssm-950-1","count":1},{"bp":220000000}],[{"pack":"dcssm-950-2","count":1},{"bp":220000000}],[{"pack":"dcssm-950-3","count":1},{"bp":220000000}]],"1000":[[{"pack":"dcssm-1000-1","count":1},{"bp":240000000}],[{"pack":"dcssm-1000-2","count":1},{"bp":240000000}],[{"pack":"dcssm-1000-3","count":1},{"bp":240000000}]],"1100":[[{"pack":"dcssm-1100-1","count":1},{"bp":260000000}],[{"pack":"dcssm-1100-2","count":1},{"bp":260000000}],[{"pack":"dcssm-1100-3","count":1},{"bp":260000000}]],"1350":[[{"pack":"dcssm-1350-1","count":1},{"bp":320000000}],[{"pack":"dcssm-1350-2","count":1},{"bp":320000000}],[{"pack":"dcssm-1350-3","count":1},{"bp":320000000}]]},"mid":{"points":750,"random":[{"player":4107,"level":1},{"player":4095,"level":1},{"player":4093,"level":1}],"pick":[[{"pack":"dcssm-750-1","count":1},{"bp":100000000}],[{"pack":"dcssm-750-2","count":1},{"bp":100000000}],[{"pack":"dcssm-750-3","count":1},{"bp":100000000}]]},"end":{"points":1500,"random":[{"player":4085,"level":1},{"player":4086,"level":1},{"player":4127,"level":1},{"player":4139,"level":1}]},"shop":[{"goal":1500,"rewards":[{"pack":"dcssm-s1500-1","count":1},{"voucher":30,"count":1},{"bp":360000000}]},{"goal":1500,"rewards":[{"pack":"dcssm-s1500-2","count":1},{"voucher":30,"count":1},{"bp":360000000}]},{"goal":1500,"rewards":[{"pack":"dcssm-s1500-3","count":1},{"voucher":30,"count":1},{"bp":360000000}]},{"goal":1500,"rewards":[{"pack":"dcssm-s1500-4","count":1},{"voucher":30,"count":1},{"bp":360000000}]},{"goal":7500,"rewards":[{"pack":"dcssm-s7500-1","count":1},{"voucher":35,"count":1},{"bp":400000000}]},{"goal":10500,"rewards":[{"pack":"dcssm-s10500-1","count":1},{"voucher":35,"count":1},{"bp":440000000}]},{"goal":10500,"rewards":[{"badge":1},{"voucher":35,"count":1},{"bp":440000000}]},{"goal":15000,"rewards":[{"pack":"dcssm-s15000-1","count":1},{"voucher":40,"count":1},{"bp":520000000}]},{"goal":15000,"rewards":[{"pack":"dcssm-s15000-2","count":1},{"voucher":40,"count":1},{"bp":520000000}]},{"goal":22500,"rewards":[{"pack":"dcssm-s22500-1","count":1},{"voucher":40,"count":1},{"bp":560000000}]},{"goal":30000,"rewards":[{"pack":"dcssm-s30000-1","count":1},{"voucher":40,"count":1},{"bp":600000000}]},{"goal":37500,"rewards":[{"pack":"dcssm-s37500-1","count":1},{"voucher":40,"count":1},{"bp":620000000}]},{"goal":45000,"rewards":[{"pack":"dcssm-s45000-1","count":1},{"voucher":40,"count":1},{"bp":640000000}]},{"goal":45000,"rewards":[{"pack":"dcssm-s45000-2","count":1},{"voucher":40,"count":1},{"bp":640000000}]},{"goal":52500,"rewards":[{"pack":"dcssm-s52500-1","count":1},{"voucher":40,"count":1},{"bp":700000000}]},{"goal":52500,"rewards":[{"pack":"dcssm-s52500-2","count":1},{"voucher":40,"count":1},{"bp":700000000}]}]}'::jsonb; need integer; have integer;
begin
  select count(distinct p), count(distinct c.id) into need, have
    from jsonb_path_query(rules, 'strict $.**.pack') j(v) cross join lateral (select v #>> '{}' as p) x left join public.fco_cat_packs c on c.id = x.p;
  if have < need then
    raise exception 'Máy chủ thiếu % gói dcssm-*: đưa bản game mới lên → Quản trị FC → Đồng bộ dữ liệu, rồi chạy lại migration này.', need - have;
  end if;
  select count(distinct p), count(distinct c.id) into need, have
    from jsonb_path_query(rules, 'strict $.**.player') j(v) cross join lateral (select (v #>> '{}')::integer as p) x left join public.fco_cat_players c on c.id = x.p;
  if have < need then
    raise exception 'Máy chủ thiếu % thẻ cầu thủ EL của quà mốc: Quản trị FC → Đồng bộ dữ liệu, rồi chạy lại migration này.', need - have;
  end if;
end $$;

alter table public.fco_dcss_players
  add column if not exists ms_picked jsonb not null default '{}',
  add column if not exists mid_used integer not null default 0 check (mid_used >= 0),
  add column if not exists mid_tokens integer not null default 0 check (mid_tokens >= 0),
  add column if not exists mid_pity integer not null default 0 check (mid_pity >= 0),
  add column if not exists end_used integer not null default 0 check (end_used >= 0),
  add column if not exists end_pity integer not null default 0 check (end_pity >= 0),
  add column if not exists shop_tokens integer not null default 0 check (shop_tokens >= 0),
  add column if not exists shop_done jsonb not null default '{}';

create or replace function public.fco_dcss_ms_rules() returns jsonb language sql immutable set search_path = '' as $$
  select '{"round":1500,"pity":{"base":0.01,"step":0.01,"max":0.1},"picks":{"100":[[{"pack":"dcssm-100-1","count":1},{"bp":8000000}],[{"pack":"dcssm-100-2","count":1},{"bp":8000000}],[{"pack":"dcssm-100-3","count":1},{"bp":8000000}]],"150":[[{"pack":"dcssm-150-1","count":1},{"bp":10000000}],[{"pack":"dcssm-150-2","count":1},{"bp":10000000}],[{"pack":"dcssm-150-3","count":1},{"bp":10000000}]],"200":[[{"pack":"dcssm-200-1","count":1},{"card":"chance","count":1},{"voucher":30,"count":1},{"bp":12000000}],[{"pack":"dcssm-200-2","count":1},{"card":"chance","count":1},{"voucher":30,"count":1},{"bp":12000000}],[{"pack":"dcssm-200-3","count":1},{"card":"chance","count":1},{"voucher":30,"count":1},{"bp":12000000}]],"250":[[{"pack":"dcssm-250-1","count":1},{"bp":16000000}],[{"pack":"dcssm-250-2","count":1},{"bp":16000000}],[{"pack":"dcssm-250-3","count":1},{"bp":16000000}]],"300":[[{"pack":"dcssm-300-1","count":1},{"bp":20000000}],[{"pack":"dcssm-300-2","count":1},{"bp":20000000}],[{"pack":"dcssm-300-3","count":1},{"bp":20000000}]],"350":[[{"pack":"dcssm-350-1","count":1},{"bp":24000000}],[{"pack":"dcssm-350-2","count":1},{"bp":24000000}],[{"pack":"dcssm-350-3","count":1},{"bp":24000000}]],"400":[[{"pack":"dcssm-400-1","count":1},{"bp":28000000}],[{"pack":"dcssm-400-2","count":1},{"bp":28000000}],[{"pack":"dcssm-400-3","count":1},{"bp":28000000}]],"450":[[{"pack":"dcssm-450-1","count":1},{"bp":32000000}],[{"pack":"dcssm-450-2","count":1},{"bp":32000000}],[{"pack":"dcssm-450-3","count":1},{"bp":32000000}]],"500":[[{"pack":"dcssm-500-1","count":1},{"card":"luck","count":1},{"voucher":30,"count":1},{"bp":40000000}],[{"pack":"dcssm-500-2","count":1},{"card":"luck","count":1},{"voucher":30,"count":1},{"bp":40000000}],[{"pack":"dcssm-500-3","count":1},{"card":"luck","count":1},{"voucher":30,"count":1},{"bp":40000000}]],"600":[[{"pack":"dcssm-600-1","count":1},{"bp":60000000}],[{"pack":"dcssm-600-2","count":1},{"bp":60000000}],[{"pack":"dcssm-600-3","count":1},{"bp":60000000}]],"700":[[{"pack":"dcssm-700-1","count":1},{"bp":80000000}],[{"pack":"dcssm-700-2","count":1},{"bp":80000000}],[{"pack":"dcssm-700-3","count":1},{"bp":80000000}]],"800":[[{"pack":"dcssm-800-1","count":1},{"bp":120000000}],[{"pack":"dcssm-800-2","count":1},{"bp":120000000}],[{"pack":"dcssm-800-3","count":1},{"bp":120000000}]],"850":[[{"pack":"dcssm-850-1","count":1},{"bp":160000000}],[{"pack":"dcssm-850-2","count":1},{"bp":160000000}],[{"pack":"dcssm-850-3","count":1},{"bp":160000000}]],"900":[[{"pack":"dcssm-900-1","count":1},{"bp":200000000}],[{"pack":"dcssm-900-2","count":1},{"bp":200000000}],[{"pack":"dcssm-900-3","count":1},{"bp":200000000}]],"950":[[{"pack":"dcssm-950-1","count":1},{"bp":220000000}],[{"pack":"dcssm-950-2","count":1},{"bp":220000000}],[{"pack":"dcssm-950-3","count":1},{"bp":220000000}]],"1000":[[{"pack":"dcssm-1000-1","count":1},{"bp":240000000}],[{"pack":"dcssm-1000-2","count":1},{"bp":240000000}],[{"pack":"dcssm-1000-3","count":1},{"bp":240000000}]],"1100":[[{"pack":"dcssm-1100-1","count":1},{"bp":260000000}],[{"pack":"dcssm-1100-2","count":1},{"bp":260000000}],[{"pack":"dcssm-1100-3","count":1},{"bp":260000000}]],"1350":[[{"pack":"dcssm-1350-1","count":1},{"bp":320000000}],[{"pack":"dcssm-1350-2","count":1},{"bp":320000000}],[{"pack":"dcssm-1350-3","count":1},{"bp":320000000}]]},"mid":{"points":750,"random":[{"player":4107,"level":1},{"player":4095,"level":1},{"player":4093,"level":1}],"pick":[[{"pack":"dcssm-750-1","count":1},{"bp":100000000}],[{"pack":"dcssm-750-2","count":1},{"bp":100000000}],[{"pack":"dcssm-750-3","count":1},{"bp":100000000}]]},"end":{"points":1500,"random":[{"player":4085,"level":1},{"player":4086,"level":1},{"player":4127,"level":1},{"player":4139,"level":1}]},"shop":[{"goal":1500,"rewards":[{"pack":"dcssm-s1500-1","count":1},{"voucher":30,"count":1},{"bp":360000000}]},{"goal":1500,"rewards":[{"pack":"dcssm-s1500-2","count":1},{"voucher":30,"count":1},{"bp":360000000}]},{"goal":1500,"rewards":[{"pack":"dcssm-s1500-3","count":1},{"voucher":30,"count":1},{"bp":360000000}]},{"goal":1500,"rewards":[{"pack":"dcssm-s1500-4","count":1},{"voucher":30,"count":1},{"bp":360000000}]},{"goal":7500,"rewards":[{"pack":"dcssm-s7500-1","count":1},{"voucher":35,"count":1},{"bp":400000000}]},{"goal":10500,"rewards":[{"pack":"dcssm-s10500-1","count":1},{"voucher":35,"count":1},{"bp":440000000}]},{"goal":10500,"rewards":[{"badge":1},{"voucher":35,"count":1},{"bp":440000000}]},{"goal":15000,"rewards":[{"pack":"dcssm-s15000-1","count":1},{"voucher":40,"count":1},{"bp":520000000}]},{"goal":15000,"rewards":[{"pack":"dcssm-s15000-2","count":1},{"voucher":40,"count":1},{"bp":520000000}]},{"goal":22500,"rewards":[{"pack":"dcssm-s22500-1","count":1},{"voucher":40,"count":1},{"bp":560000000}]},{"goal":30000,"rewards":[{"pack":"dcssm-s30000-1","count":1},{"voucher":40,"count":1},{"bp":600000000}]},{"goal":37500,"rewards":[{"pack":"dcssm-s37500-1","count":1},{"voucher":40,"count":1},{"bp":620000000}]},{"goal":45000,"rewards":[{"pack":"dcssm-s45000-1","count":1},{"voucher":40,"count":1},{"bp":640000000}]},{"goal":45000,"rewards":[{"pack":"dcssm-s45000-2","count":1},{"voucher":40,"count":1},{"bp":640000000}]},{"goal":52500,"rewards":[{"pack":"dcssm-s52500-1","count":1},{"voucher":40,"count":1},{"bp":700000000}]},{"goal":52500,"rewards":[{"pack":"dcssm-s52500-2","count":1},{"voucher":40,"count":1},{"bp":700000000}]}]}'::jsonb
$$;
revoke all on function public.fco_dcss_ms_rules() from public, anon, authenticated;

-- Phát một bộ quà mốc: gói / BP / phiếu / thẻ cầu thủ vào kho (1 dòng lịch sử), Thẻ Cơ Hội / Khí Vận / Huy Hiệu vào fco_dcss_players. Trả bản kho mới.
create or replace function public.fco_dcss_ms_give(p_uid uuid, p_rewards jsonb, p_title text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare d jsonb; r jsonb; bp bigint := 0; card jsonb; names text[] := '{}'; chance integer := 0; luck integer := 0; badge integer := 0; txt text;
begin
  d := public.fco_inv_lock(p_uid);
  for r in select value from jsonb_array_elements(coalesce(p_rewards, '[]')) loop
    if r ? 'bp' then bp := bp + (r->>'bp')::bigint;
    elsif r ? 'pack' then d := public.fco_inv_set_stock(d, r->>'pack', public.fco_inv_stock(d, r->>'pack') + coalesce((r->>'count')::bigint, 1));
    elsif r ? 'voucher' then d := public.fco_inv_set_voucher(d, (r->>'voucher')::integer, public.fco_inv_voucher(d, (r->>'voucher')::integer) + coalesce((r->>'count')::bigint, 1));
    elsif r ? 'player' then
      card := public.fco_inv_new_card((r->>'player')::integer, (r->>'level')::integer);
      d := d || jsonb_build_object('cards', jsonb_build_array(card) || coalesce(d->'cards', '[]'));
      names := names || (public.fco_inv_name((r->>'player')::integer) || ' +' || (r->>'level') || ' · OVR ' || public.fco_inv_ovr((r->>'player')::integer, (r->>'level')::integer));
    elsif r ? 'card' then
      if r->>'card' = 'chance' then chance := chance + coalesce((r->>'count')::integer, 1); else luck := luck + coalesce((r->>'count')::integer, 1); end if;
    elsif r ? 'badge' then badge := badge + (r->>'badge')::integer;
    end if;
  end loop;
  if chance + luck + badge > 0 then
    update public.fco_dcss_players set card_chance = card_chance + chance, card_luck = card_luck + luck, badges = badges + badge, updated_at = now() where user_id = p_uid;
  end if;
  d := d || jsonb_build_object('balance', coalesce((d->>'balance')::bigint, 0) + bp);
  txt := concat_ws(', ',
    nullif(array_to_string(names, ', '), ''),
    nullif(public.fco_inv_reward_text(coalesce((select jsonb_agg(x) from jsonb_array_elements(p_rewards) x where x ? 'pack' or x ? 'bp'), '[]')), ''),
    (select string_agg('Phiếu giảm giá thuế các mùa ' || (x->>'voucher') || '%', ', ') from jsonb_array_elements(p_rewards) x where x ? 'voucher'),
    case when chance > 0 then 'Thẻ Cơ Hội' || case when chance > 1 then ' x ' || chance else '' end end,
    case when luck > 0 then 'Thẻ Khí Vận' || case when luck > 1 then ' x ' || luck else '' end end,
    case when badge > 0 then 'Huy Hiệu Nâng Cấp' || case when badge > 1 then ' x ' || badge else '' end end);
  d := public.fco_inv_history(d, 'event', p_title, coalesce(txt, ''));
  return public.fco_inv_store(p_uid, d);
end;
$$;
revoke all on function public.fco_dcss_ms_give(uuid, jsonb, text) from public, anon, authenticated;

-- Như 202612040010_fco_dcss_draft.sql, thêm 'ms' = tiến độ quà mốc từ 100 điểm.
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
    'draftOpened', coalesce(s.draft_count, 0),
    'ms', jsonb_build_object(
      'picked', coalesce(s.ms_picked, '{}'::jsonb),
      'midUsed', coalesce(s.mid_used, 0), 'midTokens', coalesce(s.mid_tokens, 0), 'midPity', coalesce(s.mid_pity, 0),
      'endUsed', coalesce(s.end_used, 0), 'endPity', coalesce(s.end_pity, 0),
      'shopTokens', coalesce(s.shop_tokens, 0), 'shop', coalesce(s.shop_done, '{}'::jsonb)))
  from (select 1) one left join public.fco_dcss_players s on s.user_id = p_uid
$$;
revoke all on function public.fco_dcss_view(uuid) from public, anon, authenticated;

-- Chọn quà ở một mốc "chọn 1 trong 3" (p_points = 100 … 1.350) hoặc ở mốc 750 (p_points = 750, dùng lượt chọn quà của mốc 750). p_option = 0 / 1 / 2.
create or replace function public.fco_dcss_ms_pick(p_points integer, p_option integer) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := public.fco_require_user(); st public.fco_dcss_players; rules jsonb := public.fco_dcss_ms_rules(); opts jsonb; mid boolean; avail bigint; granted jsonb;
begin
  if not public.fco_dcss_open() then raise exception 'FCO_EVENT_CLOSED' using errcode = 'P0001'; end if;
  mid := p_points = (rules->'mid'->>'points')::integer;
  opts := case when mid then rules->'mid'->'pick' else rules->'picks'->(p_points::text) end;
  if opts is null or p_option is null or p_option < 0 or p_option >= jsonb_array_length(opts) then raise exception 'FCO_DCSS_MS_BAD' using errcode = '22023'; end if;
  perform public.fco_wallet_lock(uid);
  select * into st from public.fco_dcss_players where user_id = uid for update;
  if not found then raise exception 'FCO_DCSS_MS_LOCKED' using errcode = 'P0001'; end if;
  if mid then
    if st.mid_tokens < 1 then raise exception 'FCO_DCSS_MS_LOCKED' using errcode = 'P0001'; end if;
    update public.fco_dcss_players set mid_tokens = mid_tokens - 1, updated_at = now() where user_id = uid;
  else
    avail := public.fco_dcss_ms_hits(p_points, (rules->>'round')::integer, st.points) - coalesce((st.ms_picked->>(p_points::text))::bigint, 0);
    if avail < 1 then raise exception 'FCO_DCSS_MS_LOCKED' using errcode = 'P0001'; end if;
    update public.fco_dcss_players set ms_picked = ms_picked || jsonb_build_object(p_points::text, coalesce((ms_picked->>(p_points::text))::bigint, 0) + 1), updated_at = now()
      where user_id = uid;
  end if;
  granted := public.fco_dcss_ms_give(uid, opts->p_option, 'Đường chuyền siêu sao · Quà mốc ' || p_points || ' điểm (lựa chọn ' || (p_option + 1) || ')');
  return jsonb_build_object('points', p_points, 'option', p_option, 'rewards', opts->p_option,
    'state', public.fco_dcss_view(uid), 'wallet', public.fco_wallet_json(uid), 'save', granted);
end;
$$;

-- Mở thưởng mốc 750 ('mid') / 1.500 ('end'): 1 lượt mỗi vòng. Trúng (1 % + 1 % mỗi lần trượt trước đó, tối đa 10 %) → 1 thẻ cầu thủ EL ngẫu nhiên trong danh sách;
-- trượt → +1 lượt chọn quà (mốc 750: chọn 1 trong 3 tại mốc 750; mốc 1.500: dùng ở Shop).
create or replace function public.fco_dcss_ms_spin(p_kind text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := public.fco_require_user(); st public.fco_dcss_players; rules jsonb := public.fco_dcss_ms_rules(); g jsonb; pity integer; used integer;
  chance double precision; hit boolean; rw jsonb; granted jsonb;
begin
  if not public.fco_dcss_open() then raise exception 'FCO_EVENT_CLOSED' using errcode = 'P0001'; end if;
  if p_kind is null or p_kind not in ('mid', 'end') then raise exception 'FCO_DCSS_MS_BAD' using errcode = '22023'; end if;
  g := rules->p_kind;
  perform public.fco_wallet_lock(uid);
  select * into st from public.fco_dcss_players where user_id = uid for update;
  if not found then raise exception 'FCO_DCSS_NO_SPIN' using errcode = 'P0001'; end if;
  used := case when p_kind = 'mid' then st.mid_used else st.end_used end;
  pity := case when p_kind = 'mid' then st.mid_pity else st.end_pity end;
  if public.fco_dcss_ms_hits((g->>'points')::integer, (rules->>'round')::integer, st.points) - used < 1 then raise exception 'FCO_DCSS_NO_SPIN' using errcode = 'P0001'; end if;
  chance := least((rules->'pity'->>'max')::double precision, (rules->'pity'->>'base')::double precision + (rules->'pity'->>'step')::double precision * pity);
  hit := random() < chance;
  if hit then
    rw := (g->'random')->(floor(random() * jsonb_array_length(g->'random')))::integer;
    pity := 0;
  else
    pity := pity + 1;
  end if;
  if p_kind = 'mid' then
    update public.fco_dcss_players set mid_used = mid_used + 1, mid_pity = pity, mid_tokens = mid_tokens + case when hit then 0 else 1 end, updated_at = now() where user_id = uid;
  else
    update public.fco_dcss_players set end_used = end_used + 1, end_pity = pity, shop_tokens = shop_tokens + case when hit then 0 else 1 end, updated_at = now() where user_id = uid;
  end if;
  if hit then
    granted := public.fco_dcss_ms_give(uid, jsonb_build_array(rw), 'Đường chuyền siêu sao · Mở thưởng mốc ' || (g->>'points') || ' điểm');
  end if;
  return jsonb_build_object('kind', p_kind, 'hit', hit, 'chance', chance, 'reward', rw,
    'state', public.fco_dcss_view(uid), 'wallet', public.fco_wallet_json(uid), 'save', granted);
end;
$$;

-- Đổi ô p_index (0 … 15) của Shop quà tích lũy đặc biệt bằng 1 lượt chọn quà (mốc 1.500).
create or replace function public.fco_dcss_ms_shop(p_index integer) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := public.fco_require_user(); st public.fco_dcss_players; rules jsonb := public.fco_dcss_ms_rules(); item jsonb; granted jsonb;
begin
  if not public.fco_dcss_open() then raise exception 'FCO_EVENT_CLOSED' using errcode = 'P0001'; end if;
  if p_index is null or p_index < 0 or p_index >= jsonb_array_length(rules->'shop') then raise exception 'FCO_DCSS_MS_BAD' using errcode = '22023'; end if;
  item := rules->'shop'->p_index;
  perform public.fco_wallet_lock(uid);
  select * into st from public.fco_dcss_players where user_id = uid for update;
  if not found or st.shop_tokens < 1 then raise exception 'FCO_DCSS_NO_PICK' using errcode = 'P0001'; end if;
  if st.points / (item->>'goal')::integer - coalesce((st.shop_done->>(p_index::text))::bigint, 0) < 1 then raise exception 'FCO_DCSS_MS_LOCKED' using errcode = 'P0001'; end if;
  update public.fco_dcss_players set shop_tokens = shop_tokens - 1,
    shop_done = shop_done || jsonb_build_object(p_index::text, coalesce((shop_done->>(p_index::text))::bigint, 0) + 1), updated_at = now() where user_id = uid;
  granted := public.fco_dcss_ms_give(uid, item->'rewards', 'Đường chuyền siêu sao · Shop quà tích lũy (ô ' || (p_index + 1) || ', mỗi ' || (item->>'goal') || ' điểm)');
  return jsonb_build_object('index', p_index, 'rewards', item->'rewards',
    'state', public.fco_dcss_view(uid), 'wallet', public.fco_wallet_json(uid), 'save', granted);
end;
$$;

revoke all on function public.fco_dcss_ms_pick(integer, integer), public.fco_dcss_ms_spin(text), public.fco_dcss_ms_shop(integer) from public, anon;
grant execute on function public.fco_dcss_ms_pick(integer, integer), public.fco_dcss_ms_spin(text), public.fco_dcss_ms_shop(integer) to authenticated;

commit;