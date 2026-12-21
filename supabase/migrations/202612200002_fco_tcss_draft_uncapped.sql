begin;

-- TUYỂN CHỌN SIÊU SAO: thẻ chọn được NGOÀI TRẦN tổng giá trị (người dùng 2026-12-20: "Thêm Frank Rijkaard vào tuyển chọn cầu thủ" — "mùa EL").
-- F. Rijkaard EL (4106, +1) đã nằm trong danh sách (mọi thẻ EL 4085–4176, 202612180005_fco_tcss.sql) nhưng giá +1 ≈ 18.400M BP > trần 7.000M nên
-- không nhóm nào hợp lệ. Nay: cột uncapped của fco_tcss_draft_pool; thẻ uncapped không cộng vào tổng (vẫn kiểm trần cho phần còn lại),
-- tỷ lệ ra vẫn nghịch với giá thật (rất hiếm). Game: TCSS_DRAFT.uncapped trong src/TcssPick.tsx.
-- fco_tcss_draft chép từ 202612180005 (chưa file nào sửa sau đó), chỉ đổi 3 chỗ: bảng tạm có cột uncapped, đọc cột đó, tổng bỏ thẻ uncapped.
-- Chạy SAU 202612180005_fco_tcss.sql. Chạy lại được.

alter table public.fco_tcss_draft_pool add column if not exists uncapped boolean not null default false;
insert into public.fco_tcss_draft_pool (player_id, level, uncapped) values (4106, 1, true)
on conflict (player_id) do update set level = excluded.level, uncapped = true;

create or replace function public.fco_tcss_draft(p_players integer[]) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  uid uuid := public.fco_require_user(); st public.fco_tcss_players; rules jsonb := public.fco_tcss_rules()->'draft'; sizes jsonb := rules->'sizes';
  need integer; n integer := coalesce(array_length(p_players, 1), 0);
  total numeric := 0; inv_sum double precision := 0; r double precision; acc double precision := 0; picked integer; lvl integer; rec record;
  d jsonb; card jsonb; chances jsonb := '[]';
begin
  if not public.fco_tcss_open() then raise exception 'FCO_EVENT_CLOSED' using errcode = 'P0001'; end if;
  perform public.fco_wallet_lock(uid);
  perform public.fco_tcss_sync(uid);
  select * into st from public.fco_tcss_players where user_id = uid for update;
  if st.badges < 1 then raise exception 'FCO_TCSS_NO_BADGE' using errcode = 'P0001'; end if;
  need := (sizes->>least(st.draft_count, jsonb_array_length(sizes) - 1))::integer;
  if n <> need or (select count(distinct x) from unnest(p_players) x) <> need then raise exception 'FCO_DCSS_DRAFT_SIZE' using errcode = '22023'; end if;
  drop table if exists _tcss_draft;
  create temp table _tcss_draft (player_id integer, level integer, price bigint, uncapped boolean) on commit drop;
  delete from _tcss_draft where true; -- pg_safeupdate chặn DELETE không WHERE (202612210002_fco_tcss_draft_itm.sql)
  insert into _tcss_draft select x, p.level, public.fco_inv_price(x, p.level), coalesce(p.uncapped, false) from unnest(p_players) x left join public.fco_tcss_draft_pool p on p.player_id = x;
  if exists (select 1 from _tcss_draft where level is null) then raise exception 'FCO_DCSS_DRAFT_PLAYER' using errcode = '22023'; end if;
  if exists (select 1 from _tcss_draft where coalesce(price, 0) <= 0) then raise exception 'FCO_DCSS_DRAFT_PRICE' using errcode = 'P0001'; end if;
  -- Thẻ ngoài trần (uncapped) không cộng vào tổng giá trị nhóm; tỷ lệ ra vẫn theo giá thật.
  select coalesce(sum(price) filter (where not uncapped), 0), sum(1.0 / price) into total, inv_sum from _tcss_draft;
  if total > (rules->>'cap')::bigint then raise exception 'FCO_TCSS_DRAFT_CAP' using errcode = 'P0001'; end if;
  r := random() * inv_sum;
  for rec in select * from _tcss_draft order by player_id loop
    acc := acc + 1.0 / rec.price;
    chances := chances || jsonb_build_object('playerId', rec.player_id, 'level', rec.level, 'price', rec.price, 'chance', round((1.0 / rec.price / inv_sum)::numeric, 6));
    if picked is null and r < acc then picked := rec.player_id; lvl := rec.level; end if;
  end loop;
  if picked is null then select player_id, level into picked, lvl from _tcss_draft order by price limit 1; end if;
  update public.fco_tcss_players set badges = badges - 1, draft_count = draft_count + 1, updated_at = now() where user_id = uid;
  d := public.fco_inv_lock(uid);
  card := public.fco_inv_new_card(picked, lvl);
  d := d || jsonb_build_object('cards', jsonb_build_array(card) || coalesce(d->'cards', '[]'));
  d := public.fco_inv_history(d, 'event', 'Tuyển chọn siêu sao · Tuyển chọn (lần ' || (st.draft_count + 1) || ')',
    public.fco_inv_name(picked) || ' +' || lvl || ' · OVR ' || public.fco_inv_ovr(picked, lvl) || ' · chọn từ ' || need || ' cầu thủ, tổng ' || public.fco_inv_money(total::bigint) || ' BP');
  insert into public.fco_tcss_log (user_id, kind, data) values (uid, 'pick', jsonb_build_object('playerId', picked, 'level', lvl, 'total', total::bigint, 'size', need));
  return jsonb_build_object('card', card, 'playerId', picked, 'level', lvl, 'chances', chances, 'total', total::bigint,
    'state', public.fco_tcss_view(uid), 'wallet', public.fco_wallet_json(uid), 'save', public.fco_inv_store(uid, d));
end;
$$;

revoke all on function public.fco_tcss_draft(integer[]) from public, anon;
grant execute on function public.fco_tcss_draft(integer[]) to authenticated;

notify pgrst, 'reload schema';

commit;
