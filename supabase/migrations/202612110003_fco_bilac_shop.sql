begin;

-- Shop quà tích lũy đặc biệt của Bi Lắc (người dùng 2026-12-11: "Thêm 1 khung quà tích lũy bên dưới quà mốc", theo ảnh mẫu).
-- · Mỗi ô có số điểm mở khoá (tổng điểm Bi Lắc) + bộ quà. Đổi 1 ô = trừ 1 lượt chọn quà của mốc vòng (mốc cao nhất, 1.250 điểm),
--   tức cùng bộ đếm với fco_bilac_claim ở mốc đó. Mỗi ô đổi được 1 lần (người dùng chọn).
-- · Bảng quà fco_bilac_shop để trống: người dùng gửi danh sách quà sau → migration khác thêm dòng (id, unlock_points, rewards).
-- · fco_bilac_config trả thêm 'shop' (kèm ô nào HLV đã đổi). Chạy lại được.

create table if not exists public.fco_bilac_shop (
  id integer primary key,
  unlock_points integer not null check (unlock_points >= 0),
  rewards jsonb not null check (jsonb_typeof(rewards) = 'array' and jsonb_array_length(rewards) > 0)
);
create table if not exists public.fco_bilac_shop_claims (
  user_id uuid not null references auth.users(id) on delete cascade,
  item_id integer not null references public.fco_bilac_shop(id) on delete cascade,
  claimed_at timestamptz not null default now(),
  primary key (user_id, item_id)
);
alter table public.fco_bilac_shop enable row level security;
alter table public.fco_bilac_shop_claims enable row level security;
revoke all on public.fco_bilac_shop, public.fco_bilac_shop_claims from anon, authenticated;

-- Danh sách ô shop cho một HLV (dùng nội bộ).
create or replace function public.fco_bilac_shop_view(p_uid uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', s.id, 'unlock', s.unlock_points, 'rewards', s.rewards,
    'claimed', exists (select 1 from public.fco_bilac_shop_claims c where c.user_id = p_uid and c.item_id = s.id)) order by s.unlock_points, s.id), '[]')
  from public.fco_bilac_shop s;
$$;
revoke all on function public.fco_bilac_shop_view(uuid) from public, anon, authenticated;

-- Như 202611070007, thêm 'shop'.
create or replace function public.fco_bilac_config() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare uid uuid := public.fco_require_user();
begin
  return jsonb_build_object(
    'symbols', (select jsonb_agg(jsonb_build_object('id', id, 'label', label) order by sort) from public.fco_bilac_symbols),
    'rows', (select jsonb_agg(jsonb_build_object('id', id, 'symbol', symbol, 'kind', kind, 'points', points, 'rewards', rewards) order by sort) from public.fco_bilac_rows),
    'milestones', (select coalesce(jsonb_agg(jsonb_build_object('points', points, 'options', coalesce(options, jsonb_build_array(rewards)), 'once', once) order by idx), '[]') from public.fco_bilac_milestones),
    'round', (select max(points) from public.fco_bilac_milestones),
    'prices', '[{"count":1,"price":20},{"count":10,"price":190},{"count":50,"price":900}]'::jsonb,
    'shop', public.fco_bilac_shop_view(uid));
end;
$$;

-- Đổi 1 ô shop: đủ điểm mở khoá, ô chưa đổi, còn lượt chọn quà ở mốc vòng → trừ 1 lượt mốc đó, cộng quà (FC vào ví, BP / gói vào kho máy chủ).
create or replace function public.fco_bilac_shop_buy(p_item integer) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := public.fco_require_user(); w public.fco_wallets; s public.fco_bilac_shop; m public.fco_bilac_milestones;
  reached bigint; done integer; claimed integer[]; fc bigint; granted jsonb;
begin
  w := public.fco_wallet_lock(uid);
  select * into s from public.fco_bilac_shop where id = p_item;
  if not found then raise exception 'FCO_BILAC_SHOP_UNKNOWN' using errcode = '22023'; end if;
  if w.bilac_points < s.unlock_points then raise exception 'FCO_BILAC_SHOP_LOCKED' using errcode = 'P0001'; end if;
  if exists (select 1 from public.fco_bilac_shop_claims where user_id = uid and item_id = s.id) then
    raise exception 'FCO_BILAC_SHOP_CLAIMED' using errcode = 'P0001'; end if;
  -- Mốc vòng = mốc điểm cao nhất (1.250); cách đếm lượt giống fco_bilac_claim.
  select * into m from public.fco_bilac_milestones order by points desc, idx desc limit 1;
  reached := case when w.bilac_points < m.points then 0 when m.once then 1 else 1 + (w.bilac_points - m.points) / m.points end;
  done := coalesce(w.bilac_claimed[m.idx + 1], 0);
  if done >= reached then raise exception 'FCO_BILAC_SHOP_NO_TURNS' using errcode = 'P0001'; end if;
  claimed := array(select case when i = m.idx + 1 then done + 1 else coalesce(w.bilac_claimed[i], 0) end
                   from generate_series(1, greatest(coalesce(array_upper(w.bilac_claimed, 1), 0), m.idx + 1)) i order by i);
  update public.fco_wallets set bilac_claimed = claimed where user_id = uid;
  insert into public.fco_bilac_shop_claims(user_id, item_id) values (uid, s.id);
  select coalesce(sum((r->>'fc')::bigint), 0) into fc from jsonb_array_elements(s.rewards) r where r ? 'fc';
  if fc > 0 then perform public.fco_apply_fc(uid, fc, 'bilac_milestone', jsonb_build_object('shop', s.id)); end if;
  granted := public.fco_inv_grant(uid, s.rewards, 'event', 'Bi Lắc · Shop quà tích lũy đặc biệt', public.fco_inv_reward_text(s.rewards));
  return jsonb_build_object('rewards', s.rewards, 'wallet', public.fco_wallet_json(uid), 'save', granted, 'shop', public.fco_bilac_shop_view(uid));
end;
$$;
revoke all on function public.fco_bilac_shop_buy(integer) from public, anon;
grant execute on function public.fco_bilac_shop_buy(integer) to authenticated;

commit;

-- Thêm quà sau này (ví dụ): insert into public.fco_bilac_shop(id, unlock_points, rewards) values
--   (1, 6250, '[{"pack":"<mã gói>","count":1},{"bp":230000000}]') on conflict (id) do update set unlock_points = excluded.unlock_points, rewards = excluded.rewards;