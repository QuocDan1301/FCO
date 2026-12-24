begin;

-- Chỉ số ẩn tự chọn (người dùng 2026-12-21): dòng "Chỉ số ẩn mới" có 3 ô — xám đậm (chỉ số ẩn thường) mở từ +5, bạc mở từ +8, vàng mở từ +11 (ô vàng = CSA vàng thêm ô "11" đã có).
-- Lưu trên thẻ: card.pick = {"n": mã chỉ số ẩn thường, "s": mã chỉ số ẩn bạc}; đổi miễn phí; thẻ tụt dưới mốc thì mất ô đó.
-- Luật giống src/trait-picks.ts: chỉ số thủ môn chỉ GK chọn (thường 19,20,21,23,43,48,49; bạc 2,5,7), cầu thủ khác không chọn chỉ số thủ môn.
--   fco_pick_card(card): bỏ ô không còn hợp lệ; fco_pick_clean(data): áp cho mọi thẻ có pick; trigger trên fco_game_saves như CSA vàng.
--   fco_inv_pick(uid thẻ, ô 'n' | 's', mã | null): chọn / bỏ chỉ số ẩn cho thẻ của mình.
-- Chạy lại được.

create or replace function public.fco_pick_card(p_card jsonb) returns jsonb language plpgsql stable set search_path = '' as $$
declare lv integer := coalesce((p_card->>'level')::integer, 0); pos text; g jsonb := '{}'::jsonb; v integer; k text; gk boolean;
  normal_all constant integer[] := array[1, 2, 5, 6, 7, 8, 9, 10, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 25, 27, 28, 29, 40, 41, 42, 43, 45, 46, 47, 48, 49];
  normal_gk constant integer[] := array[19, 20, 21, 23, 43, 48, 49];
  silver_all constant integer[] := array[2, 3, 5, 6, 7, 13, 20, 21, 28, 29, 30, 33, 38, 41, 42, 44, 46, 49, 50, 51];
  silver_gk constant integer[] := array[2, 5, 7];
begin
  if jsonb_typeof(p_card->'pick') is distinct from 'object' then return p_card - 'pick'; end if;
  select cp.pos into pos from public.fco_cat_players cp where cp.id = (p_card->>'playerId')::integer;
  gk := coalesce(pos, '') = 'GK';
  foreach k in array array['n', 's'] loop
    if jsonb_typeof(p_card->'pick'->k) is distinct from 'number' then continue; end if;
    v := (p_card->'pick'->>k)::numeric::integer;
    if k = 'n' and (lv < 5 or not (v = any(normal_all)) or gk <> (v = any(normal_gk))) then continue; end if;
    if k = 's' and (lv < 8 or not (v = any(silver_all)) or gk <> (v = any(silver_gk))) then continue; end if;
    g := g || jsonb_build_object(k, v);
  end loop;
  return case when g = '{}'::jsonb then p_card - 'pick' else jsonb_set(p_card, '{pick}', g) end;
end;
$$;

create or replace function public.fco_pick_clean(p_data jsonb) returns jsonb language sql stable set search_path = '' as $$
  select case when jsonb_typeof(p_data->'cards') = 'array' and jsonb_path_exists(p_data, '$.cards[*].pick')
    then p_data || jsonb_build_object('cards', (select coalesce(jsonb_agg(case when c ? 'pick' then public.fco_pick_card(c) else c end order by o), '[]'::jsonb)
                                                   from jsonb_array_elements(p_data->'cards') with ordinality x(c, o)))
    else p_data end
$$;

create or replace function public.fco_game_saves_pick_clean() returns trigger language plpgsql set search_path = '' as $$
begin
  if new.data is not null and jsonb_path_exists(new.data, '$.cards[*].pick') then new.data := public.fco_pick_clean(new.data); end if;
  return new;
end;
$$;
drop trigger if exists fco_game_saves_pick_clean on public.fco_game_saves;
create trigger fco_game_saves_pick_clean before insert or update of data on public.fco_game_saves for each row execute function public.fco_game_saves_pick_clean();
revoke all on function public.fco_pick_card(jsonb), public.fco_pick_clean(jsonb), public.fco_game_saves_pick_clean() from public, anon, authenticated;

create or replace function public.fco_inv_pick(p_uid text, p_slot text, p_trait integer) returns jsonb language plpgsql security definer set search_path = '' as $$
declare uid uuid := public.fco_require_user(); d jsonb := public.fco_inv_lock(uid); card jsonb; fixed jsonb; cards jsonb;
begin
  card := public.fco_inv_card(d, p_uid);
  if card is null then raise exception 'FCO_CARD_MISSING' using errcode = 'P0001'; end if;
  if p_slot is null or p_slot not in ('n', 's') then raise exception 'FCO_PICK_SLOT' using errcode = '22023'; end if;
  if p_trait is null then
    fixed := case when jsonb_typeof(card->'pick') = 'object' then jsonb_set(card, '{pick}', (card->'pick') - p_slot) else card end;
  else
    fixed := jsonb_set(card, '{pick}', (case when jsonb_typeof(card->'pick') = 'object' then card->'pick' else '{}'::jsonb end) || jsonb_build_object(p_slot, p_trait));
    -- Kiểm tra bằng đúng luật làm sạch: ô vừa đặt mà bị bỏ = không hợp lệ (chưa đủ cấp / mã lạ / sai nhóm GK).
    if (public.fco_pick_card(fixed)->'pick'->>p_slot) is distinct from p_trait::text then raise exception 'FCO_PICK_INVALID' using errcode = 'P0001'; end if;
  end if;
  fixed := public.fco_pick_card(fixed);
  select coalesce(jsonb_agg(case when c->>'uid' = p_uid then fixed else c end order by o), '[]') into cards from jsonb_array_elements(d->'cards') with ordinality x(c, o);
  return jsonb_build_object('card', fixed, 'save', public.fco_inv_store(uid, d || jsonb_build_object('cards', cards)));
end;
$$;
revoke all on function public.fco_inv_pick(text, text, integer) from public, anon;
grant execute on function public.fco_inv_pick(text, text, integer) to authenticated;

commit;
