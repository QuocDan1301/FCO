-- SỔ SƯU TẦM: mua pack bằng TFC (người dùng 2026-12-30): "Chỉ có thể dùng TFC để mua pack, 1 pack giá 100TFC".
--   · fco_album_buy chỉ nhận 'tfc'; bỏ hẳn mua bằng FC và BP. Pack miễn phí + nhiệm vụ mỗi ngày giữ nguyên.
--   · Giá + giới hạn ở fco_album_config.rules->'tfc' (100 TFC một pack, tối đa 50 pack mỗi ngày như mua bằng FC trước đây).
--   · Mỗi lần mua ghi một dòng sổ cái fco_tfc_ledger (lý do 'album') và một dòng Lịch sử của người chơi.
-- Chạy SAU 202612300001_fco_tfc.sql và 202612270011 → 202612270013 (Sổ sưu tầm). Chạy lại được.
begin;

do $$
begin
  if to_regprocedure('public.fco_apply_tfc(uuid, bigint, text, jsonb, uuid)') is null then raise exception 'Chạy 202612300001_fco_tfc.sql trước'; end if;
  if not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'fco_album_pages' and column_name = 'secret') then
    raise exception 'Chạy 202612270011, 202612270012, 202612270013 (Sổ sưu tầm) trước'; end if;
end $$;

alter table public.fco_album_days add column if not exists tfc integer not null default 0;
update public.fco_album_config set rules = (rules - 'fc' - 'bp') || '{"tfc": {"price": 100, "limit": 50}}' where id = 1;

create or replace function public.fco_album_buy(p_with text, p_count integer) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare uid uuid := public.fco_album_user(); r jsonb := public.fco_album_rules()->'tfc'; bought integer; cost bigint; d jsonb; rec jsonb;
begin
  if p_with is distinct from 'tfc' then raise exception 'FCO_ALBUM_BAD' using errcode = '22023'; end if;
  if p_count is null or p_count < 1 or p_count > 50 then raise exception 'FCO_BAD_COUNT' using errcode = '22023'; end if;
  cost := (r->>'price')::bigint * p_count;
  perform public.fco_wallet_lock(uid);
  d := public.fco_inv_lock(uid);
  perform public.fco_album_lock(uid);
  select tfc into bought from public.fco_album_days where user_id = uid and day = public.fco_today();
  if coalesce(bought, 0) + p_count > (r->>'limit')::integer then raise exception 'FCO_ALBUM_LIMIT' using errcode = 'P0001'; end if;
  perform public.fco_apply_tfc(uid, -cost, 'album', jsonb_build_object('packs', p_count));
  update public.fco_album_days set tfc = tfc + p_count where user_id = uid and day = public.fco_today();
  update public.fco_album_players set packs = packs + p_count, updated_at = now() where user_id = uid;
  if public.fco_inv_server_owned(uid) then
    rec := public.fco_inv_store(uid, public.fco_inv_history(d, 'event', 'Sổ sưu tầm · mua ' || p_count || ' pack', '−' || public.fco_inv_money(cost) || ' TFC'));
  end if;
  return jsonb_build_object('got', p_count, 'state', public.fco_album_view(uid), 'wallet', public.fco_wallet_json(uid), 'save', rec);
end;
$$;
revoke all on function public.fco_album_buy(text, integer) from public, anon;
grant execute on function public.fco_album_buy(text, integer) to authenticated;

-- Số pack đã mua hôm nay trả về game: thêm "tfc" (vá trên thân hàm đang chạy).
do $$
declare def text := pg_get_functiondef('public.fco_album_view(uuid)'::regprocedure); fixed text;
begin
  if position('d.tfc' in def) = 0 then
    fixed := replace(replace(def, '''bp'', d.bp,', '''bp'', d.bp, ''tfc'', d.tfc,'), '"bp":0,', '"bp":0,"tfc":0,');
    if position('d.tfc' in fixed) = 0 or position('"tfc":0' in fixed) = 0 then raise exception 'không thấy phần day trong fco_album_view, không vá được'; end if;
    execute fixed;
  end if;
end $$;

notify pgrst, 'reload schema';
commit;
