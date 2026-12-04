begin;

-- Đường chuyền siêu sao · TỰ CHỌN SIÊU SAO: Ô GIỮA = G. Bale ML (thẻ 4684, mùa ML) LUÔN CÓ, tỷ lệ cố định 10 % mỗi lần dùng Huy Hiệu
-- (người dùng 2026-12-04: "cầu thủ ở chính giữa hệ thống tự chọn này là G.Bale ML", chọn "Luôn có, cố định 10%"). Chạy SAU 202612040012_fco_dcss_draft_cap_10b.sql. Chạy lại được.
--   · Mỗi lần tuyển chọn: 10 % ra G. Bale ML +1 (cấp +1: TÔI chọn — người dùng không nói cấp; ảnh ô giữa là thẻ không ghi cấp); 90 % còn lại như cũ: 1 người trong nhóm
--     đã chọn, tỷ lệ nghịch giá. G. Bale ML không tính vào trần 10.000M và không phải chọn.
--   · Bảng tỷ lệ trả về ('chances') có thêm dòng G. Bale ML ('featured': true, chance 0,1); tỷ lệ các người khác nhân 0,9.
--   · fco_dcss_draft_rules() thêm 'featured' (giữ trần 10.000M, 10 / 8 / 7 / 5 người) — khớp src/dcss-play.ts DCSS_DRAFT (tests/dcss.test.ts so khớp).

do $$
begin
  if not exists (select 1 from public.fco_cat_players where id = 4684) then
    raise exception 'Máy chủ chưa có thẻ G. Bale ML (4684): đưa bản game mới lên → Quản trị FC → Đồng bộ dữ liệu, rồi chạy lại migration này.';
  end if;
end $$;

create or replace function public.fco_dcss_draft_rules() returns jsonb language sql immutable set search_path = '' as $$
  select '{"cap": 10000000000, "sizes": [10, 8, 7, 5], "featured": {"playerId": 4684, "level": 1, "chance": 0.1}}'::jsonb
$$;
revoke all on function public.fco_dcss_draft_rules() from public, anon;

-- Như 202612040010_fco_dcss_draft.sql, thêm lượt 10 % G. Bale ML.
create or replace function public.fco_dcss_draft(p_players integer[]) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := public.fco_require_user(); st public.fco_dcss_players; rules jsonb := public.fco_dcss_draft_rules(); sizes jsonb := rules->'sizes';
  need integer; n integer := coalesce(array_length(p_players, 1), 0);
  total numeric := 0; inv_sum double precision := 0; r double precision; acc double precision := 0; picked integer; lvl integer; rec record;
  d jsonb; card jsonb; chances jsonb := '[]'; feat jsonb := rules->'featured'; fchance double precision := (feat->>'chance')::double precision; fprice bigint;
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
  -- Ô giữa: G. Bale ML luôn có, tỷ lệ cố định (10 %); phần còn lại (90 %) chia cho nhóm đã chọn theo tỷ lệ nghịch giá.
  fprice := public.fco_inv_price((feat->>'playerId')::integer, (feat->>'level')::integer);
  chances := jsonb_build_array(jsonb_build_object('playerId', (feat->>'playerId')::integer, 'level', (feat->>'level')::integer, 'price', coalesce(fprice, 0), 'chance', fchance, 'featured', true));
  if random() < fchance then
    picked := (feat->>'playerId')::integer; lvl := (feat->>'level')::integer;
  end if;
  r := random() * inv_sum;
  for rec in select * from _dcss_draft order by player_id loop
    acc := acc + 1.0 / rec.price;
    chances := chances || jsonb_build_object('playerId', rec.player_id, 'level', rec.level, 'price', rec.price, 'chance', round(((1 - fchance) / rec.price / inv_sum)::numeric, 6));
    if picked is null and r < acc then picked := rec.player_id; lvl := rec.level; end if;
  end loop;
  if picked is null then select player_id, level into picked, lvl from _dcss_draft order by price limit 1; end if;
  update public.fco_dcss_players set badges = badges - 1, draft_count = draft_count + 1, updated_at = now() where user_id = uid;
  d := public.fco_inv_lock(uid);
  card := public.fco_inv_new_card(picked, lvl);
  d := d || jsonb_build_object('cards', jsonb_build_array(card) || coalesce(d->'cards', '[]'));
  d := public.fco_inv_history(d, 'event', 'Đường chuyền siêu sao · Tự chọn siêu sao (lượt ' || (st.draft_count + 1) || ')',
    public.fco_inv_name(picked) || case when picked = (feat->>'playerId')::integer then ' ML' else '' end || ' +' || lvl || ' · OVR ' || public.fco_inv_ovr(picked, lvl) || ' · chọn từ ' || need || ' cầu thủ, tổng ' || public.fco_inv_money(total::bigint) || ' BP');
  return jsonb_build_object('card', card, 'playerId', picked, 'level', lvl, 'chances', chances, 'total', total::bigint,
    'state', public.fco_dcss_view(uid), 'wallet', public.fco_wallet_json(uid), 'save', public.fco_inv_store(uid, d));
end;
$$;

revoke all on function public.fco_dcss_draft(integer[]) from public, anon;
grant execute on function public.fco_dcss_draft(integer[]) to authenticated;

commit;
