-- THẺ CÓ TỪ TRƯỚC KHI NÂNG OVR: KHÔNG GIAO DỊCH VỚI NGƯỜI CHƠI (người dùng 2026-12-23: "Chặn ko cho giao dịch với người mua").
--   34 mùa vừa nâng OVR (bảng fco_mkt_sys_buy của 202612230001), thẻ nhận TRƯỚC mốc fco_mkt_old_cut: chỉ bán được cho hệ thống, theo giá trước khi nâng.
--   Kể cả đang có người đặt mua giá mới cũng không khớp. Đập thẻ không làm mới mốc nhận nên thẻ cũ vẫn là thẻ cũ.
--   Thẻ các mùa đó nhận SAU mốc (mở gói, mua hệ thống, quà…): mua bán bình thường theo giá mới.
-- Mốc = lúc chạy file này lần đầu. Chạy lúc game đang TẠM DỪNG, sau 202612230001, trước khi Đồng bộ dữ liệu. Chạy lại được (giữ mốc cũ).
-- 202612230002 (treo bán) không cần nữa: chưa chạy thì bỏ qua file đó; đã chạy thì file này tắt treo bán và trả thẻ đang treo về cho chủ.
begin;

do $$ begin
  if to_regclass('public.fco_mkt_sys_buy') is null then raise exception 'Chưa chạy 202612230001_fco_mkt_sys_buy_old_price.sql. Chạy file đó trước.'; end if;
end $$;

create table if not exists public.fco_mkt_old_cut_at (id integer primary key check (id = 1), at_ms bigint not null);
alter table public.fco_mkt_old_cut_at enable row level security;
revoke all on public.fco_mkt_old_cut_at from public, anon, authenticated;
insert into public.fco_mkt_old_cut_at (id, at_ms) values (1, public.fco_now_ms()) on conflict (id) do nothing;

-- Game đọc mốc để hiện đúng giá ở cửa sổ Bán.
create or replace function public.fco_mkt_old_cut() returns bigint language sql stable security definer set search_path = '' as $$
  select at_ms from public.fco_mkt_old_cut_at where id = 1
$$;
revoke all on function public.fco_mkt_old_cut() from public, anon;
grant execute on function public.fco_mkt_old_cut() to authenticated;

create or replace function public.fco_mkt_old_card(p_card jsonb) returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce((p_card->>'received')::numeric, 0) < (select at_ms from public.fco_mkt_old_cut_at where id = 1)
    and exists (select 1 from public.fco_mkt_sys_buy b where b.player_id = (p_card->>'playerId')::integer)
$$;
revoke all on function public.fco_mkt_old_card(jsonb) from public, anon, authenticated;

-- Như 202612230001, trần giá cũ chỉ áp cho thẻ cũ.
create or replace function public.fco_mkt_system_take(r public.fco_mkt_orders) returns void language plpgsql volatile security definer set search_path = '' as $$
declare
  ref bigint := public.fco_inv_price(r.player_id, r.level);
  old bigint := case when public.fco_mkt_old_card(r.card) then (select b.prices[r.level] from public.fco_mkt_sys_buy b where b.player_id = r.player_id) end;
  at bigint := least(r.price, case when ref > 0 then ref end, case when old > 0 then old end);
  due boolean := r.tax is null;
  fee bigint := case when r.tax is null then 0 else floor(at * r.tax / 100)::bigint end;
begin
  update public.fco_mkt_orders set status = 'system', closed_at = now(), fill_price = at where id = r.id and status = 'open';
  if not found then return; end if;
  insert into public.fco_mkt_deliveries (user_id, bp, kind, order_id, title, detail, tax_due) values (r.user_id, at - fee, 'sell', r.id,
    'Nhận BP · ' || public.fco_mkt_label(r.player_id, r.level), 'Hệ thống mua ngay · Giá '
      || public.fco_inv_money(at) || ' BP' || case when at = old then ' (giá trước khi nâng OVR)' when at < r.price then ' (giá tham chiếu; treo ' || public.fco_inv_money(r.price) || ' BP)' else '' end
      || case when due then '' else ' · Phí ' || public.fco_inv_num(r.tax) || '%: ' || public.fco_inv_money(fee) || ' BP · +' || public.fco_inv_money(at - fee) || ' BP' end, due);
end;
$$;
revoke all on function public.fco_mkt_system_take(public.fco_mkt_orders) from public, anon, authenticated;

-- Vá fco_mkt_sell tại chỗ: thẻ cũ không tìm lệnh đặt mua của người chơi; tắt nhánh treo bán nếu 202612230002 đã chạy.
do $$
declare def text := pg_get_functiondef('public.fco_mkt_sell(text, jsonb, integer)'::regprocedure); before text := def;
begin
  if position('fco_mkt_old_card' in def) > 0 then raise notice 'fco_mkt_sell đã sửa từ trước, bỏ qua'; return; end if;
  def := replace(def, 'and price >= asked and user_id <> uid', 'and price >= asked and not public.fco_mkt_old_card(o.card) and user_id <> uid');
  if def = before then raise exception 'fco_mkt_sell đang chạy khác bản mong đợi (không thấy dòng tìm lệnh mua), không sửa được'; end if;
  def := replace(def, 'elsif item->>''hang'' = ''true'' and exists', 'elsif false and exists');
  execute def;
end $$;

-- Thẻ đang treo bán (chỉ có khi đã chạy 202612230002): huỷ lệnh, trả thẻ qua mục chờ nhận.
do $$ begin
  if exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'fco_mkt_orders' and column_name = 'hold') then
    execute $q$
      with x as (update public.fco_mkt_orders set status = 'cancelled', closed_at = now(), hold = false
                 where status = 'open' and side = 'sell' and hold returning id, user_id, player_id, level, card)
      insert into public.fco_mkt_deliveries (user_id, card, bp, kind, order_id, title, detail)
      select user_id, card, 0, 'refund', id, 'Trả thẻ treo bán · ' || public.fco_mkt_label(player_id, level), 'Mùa vừa nâng OVR không còn treo bán' from x $q$;
  end if;
end $$;

notify pgrst, 'reload schema';
commit;

-- Kiểm tra sau khi chạy (moc = lúc vừa chạy, chan = true):
-- select to_timestamp(public.fco_mkt_old_cut() / 1000.0) as moc, position('fco_mkt_old_card' in pg_get_functiondef('public.fco_mkt_sell(text, jsonb, integer)'::regprocedure)) > 0 as chan;
-- Lỡ mở game giữa lúc chạy file này và lúc Đồng bộ dữ liệu thì dời mốc về sau lúc đồng bộ:
-- update public.fco_mkt_old_cut_at set at_ms = public.fco_now_ms() where id = 1;
