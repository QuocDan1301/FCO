-- THẺ CÓ TỪ TRƯỚC KHI NÂNG OVR: BÁN ĐƯỢC CHO NGƯỜI CHƠI KHÁC, NHƯNG THEO GIÁ CŨ (người dùng 2026-12-26). Thay luật "chỉ bán cho hệ thống" của 202612230003.
--   Bán thẻ cũ: có người chơi đang đặt mua thì khớp với người đặt giá cao nhất, giá khớp = giá trước khi nâng OVR; người mua được trả lại phần BP giữ dư.
--   Không ai đặt mua thì hệ thống mua ngay theo giá cũ như trước. Người bán nhận cùng một số BP ở cả hai trường hợp.
--   Thẻ cũ sang tay VẪN là thẻ cũ (giữ nguyên mốc nhận): người mua bán lại cũng chỉ được giá cũ, không mua giá cũ rồi bán giá mới ăn chênh lệch được.
--   Thẻ nhận sau mốc và các mùa không nâng OVR: không đổi gì.
-- Cần 202612230003 (hoặc 202612240026) trước. Chạy lại được. Không cần Đồng bộ dữ liệu.
begin;

do $$ begin
  if to_regprocedure('public.fco_mkt_old_card(jsonb)') is null then raise exception 'Chưa chạy 202612230003_fco_mkt_old_cards_system_only.sql. Chạy file đó trước.'; end if;
end $$;

-- Giá bán của thẻ cũ (không bao giờ cao hơn giá hiện tại); null = không phải thẻ cũ.
create or replace function public.fco_mkt_old_price(p_card jsonb) returns bigint language sql stable security definer set search_path = '' as $$
  select least(b.prices[(p_card->>'level')::integer], nullif(greatest(public.fco_inv_price(b.player_id, (p_card->>'level')::integer), 0), 0))
  from public.fco_mkt_sys_buy b
  where b.player_id = (p_card->>'playerId')::integer and b.prices[(p_card->>'level')::integer] > 0 and public.fco_mkt_old_card(p_card)
$$;
revoke all on function public.fco_mkt_old_price(jsonb) from public, anon, authenticated;

-- Như 202612090005, thêm: thẻ cũ khớp đúng giá cũ (nằm dưới khung ±10% của giá mới nên không kẹp khung) và giữ mốc nhận.
create or replace function public.fco_mkt_fill(p_sell public.fco_mkt_orders, p_buy public.fco_mkt_orders, p_at bigint) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare
  old bigint := public.fco_mkt_old_price(p_sell.card);
  at bigint := coalesce(old, public.fco_mkt_clamp(p_sell.player_id, p_sell.level, p_at)); fee bigint; label text := public.fco_mkt_label(p_sell.player_id, p_sell.level);
  due boolean := p_sell.tax is null; note text := case when old is null then '' else ' (giá trước khi nâng OVR)' end;
begin
  -- Giá khớp luôn trong khung ±sellBand% của giá tham chiếu lúc khớp (lệnh cũ không vượt khung khi giá đã đổi).
  if at > p_buy.price then raise exception 'FCO_BAD_PRICE' using errcode = 'P0001'; end if;
  fee := case when due then 0 else floor(at * p_sell.tax / 100)::bigint end;
  update public.fco_mkt_orders set status = 'filled', closed_at = now(), fill_price = at, counterparty = p_buy.user_id where id = p_sell.id;
  update public.fco_mkt_orders set status = 'filled', closed_at = now(), fill_price = at, counterparty = p_sell.user_id where id = p_buy.id;
  insert into public.fco_mkt_deliveries (user_id, card, bp, kind, order_id, title, detail, tax_due) values
    (p_buy.user_id, (p_sell.card - 'received') || jsonb_build_object('received', case when old is null then to_jsonb(public.fco_now_ms()) else coalesce(p_sell.card->'received', '0'::jsonb) end, 'fromMarket', true), 0, 'buy', p_buy.id,
      'Nhận thẻ · ' || label, 'Khớp lệnh mua · OVR ' || public.fco_inv_ovr(p_sell.player_id, p_sell.level) || ' · Giá ' || public.fco_inv_money(at) || ' BP'
        || case when old is null then '' else ' (thẻ có từ trước khi nâng OVR, bán lại cũng theo giá cũ)' end, false),
    (p_sell.user_id, null, at - fee, 'sell', p_sell.id,
      'Nhận BP · ' || label, 'Khớp lệnh bán · Giá ' || public.fco_inv_money(at) || ' BP' || note || case when due then '' else ' · Phí ' || public.fco_inv_num(p_sell.tax) || '%: '
        || public.fco_inv_money(fee) || ' BP · +' || public.fco_inv_money(at - fee) || ' BP' end, due);
  if p_buy.price > at then
    insert into public.fco_mkt_deliveries (user_id, bp, kind, order_id, title, detail) values (p_buy.user_id, p_buy.price - at, 'refund', p_buy.id,
      'Trả BP giữ dư · ' || label, 'Khớp giá ' || public.fco_inv_money(at) || ' BP thấp hơn giá đặt ' || public.fco_inv_money(p_buy.price) || ' BP · +' || public.fco_inv_money(p_buy.price - at) || ' BP');
  end if;
end;
$$;
revoke all on function public.fco_mkt_fill(public.fco_mkt_orders, public.fco_mkt_orders, bigint) from public, anon, authenticated;

-- Vá fco_mkt_sell tại chỗ: thẻ cũ được tìm lệnh đặt mua, so theo giá cũ. Giữ chữ fco_mkt_old_card trong chú thích để chạy lại 202612230003 không vá chồng.
do $$
declare def text := pg_get_functiondef('public.fco_mkt_sell(text, jsonb, integer)'::regprocedure); before text := def;
begin
  if position('fco_mkt_old_price' in def) > 0 then raise notice 'fco_mkt_sell đã sửa từ trước, bỏ qua'; return; end if;
  def := replace(def, 'and price >= asked and not public.fco_mkt_old_card(o.card) and user_id <> uid',
    'and price >= coalesce(public.fco_mkt_old_price(o.card), asked) /* 202612260004: fco_mkt_old_card khớp giá cũ */ and user_id <> uid');
  if def = before then raise exception 'fco_mkt_sell đang chạy khác bản mong đợi (không thấy dòng chặn thẻ cũ của 202612230003), không sửa được'; end if;
  execute def;
end $$;

notify pgrst, 'reload schema';
commit;

-- Kiểm tra sau khi chạy (ban_duoc = true):
-- select position('fco_mkt_old_price' in pg_get_functiondef('public.fco_mkt_sell(text, jsonb, integer)'::regprocedure)) > 0 as ban_duoc;
