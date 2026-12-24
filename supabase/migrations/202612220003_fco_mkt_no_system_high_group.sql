begin;

-- KẾT QUẢ CUỐI: hệ thống không bán NHÓM 3 từ +5 và mọi cầu thủ từ +14 (nhóm 2 đã mở bán lại, xem dưới);
-- ngoại lệ: mùa NARUTO (id 4346–4386) có OVR +1 từ 133 trở lên vẫn bán +1…+13 dù nhóm 3.
-- Ban đầu: hệ thống KHÔNG BÁN cầu thủ nhóm giá 2 và 3 từ +5 trở lên, ở mọi mùa (người dùng 2026-12-22: "Hệ thống không bán các cầu thủ ở nhóm 3
-- và nhóm 2 từ mức thẻ +5 trở lên ở tất cả mùa thẻ"). Nhóm 2 / 3 vẫn được hệ thống bán +1 (không giới hạn) và +2…+4 (theo fco_mkt_sys_qty);
-- nhóm 1 giữ nguyên mọi cấp. Từ +5, thẻ nhóm 2 / 3 chỉ mua được từ người chơi khác (treo bán / đặt mua trên TTCN).
-- Mọi đường mua của hệ thống (fco_mkt_buy, fco_mkt_bulk_buy, sổ lệnh fco_mkt_depth, fco_mkt_quotes) đều hỏi fco_mkt_sys_offer:
-- trả null là không có dòng hệ thống. Game: systemSaleMaxLevel / HIGH_GROUP_SYSTEM_MAX_LEVEL = 4 (src/market.ts).
-- Thêm (người dùng 2026-12-22: "mức thẻ từ +14 đến +16 ở tất cả các cầu thủ đều không bán"): hệ thống không bán +14…+16 ở MỌI nhóm, mọi mùa.
-- Sửa (người dùng 2026-12-22: "Mở bán nhóm 2"): nhóm 2 hệ thống bán lại +5…+13 như trước; chỉ NHÓM 3 bị chặn từ +5.
-- Thêm (người dùng 2026-12-22: "Mùa Naruto ovr +1 từ 133 sẽ mở bán từ +1 đến +13"): thẻ NARUTO (4346–4386) có ovrs[1] ≥ 133 không bị
-- chặn nhóm 3 (23 thẻ nhóm 3 được mở; T. Courtois 132 vẫn chặn). +14…+16 vẫn không bán.
-- Như 202611180002_fco_market_supply_group3.sql, thêm dòng chặn cấp ≥ 5 của nhóm 3 và cấp ≥ 14 của mọi cầu thủ. Chạy lại được.

create or replace function public.fco_mkt_sys_offer(p_player integer, p_level integer) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare g integer; o1 integer; price bigint; m bigint := public.fco_mkt_minute(); q integer;
begin
  if public.fco_trade_locked(p_player) or public.fco_mkt_no_system(p_player) then return null; end if;
  select grp, ovrs[1] into g, o1 from public.fco_cat_players where id = p_player;
  if not found then return null; end if;
  if p_level >= 14 or (coalesce(g, 0) = 3 and p_level >= 5 and not (p_player between 4346 and 4386 and coalesce(o1, 0) >= 133)) then return null; end if;
  price := public.fco_inv_price(p_player, p_level);
  if price is null or price <= 0 then return null; end if;
  if p_level = 1 then return jsonb_build_object('price', price, 'left', null); end if;
  if coalesce(g, 0) in (1, 2, 3) then
    q := public.fco_mkt_sys_qty(p_player, p_level, m);
    return jsonb_build_object('price', price, 'left', greatest(0, q - coalesce((select sold from public.fco_mkt_sys_sold where player_id = p_player and level = p_level and minute = m), 0)));
  end if;
  return null;
end;
$$;
revoke all on function public.fco_mkt_sys_offer(integer, integer) from public, anon, authenticated;

commit;

-- Kiểm tra sau khi chạy (mỗi nhóm lấy 1 cầu thủ; nhóm 3 cột l5 phải rỗng, nhóm 1 / 2 có giá ở l13; cột l14 mọi nhóm rỗng):
-- select grp, min(id) id, public.fco_mkt_sys_offer(min(id), 4) l4, public.fco_mkt_sys_offer(min(id), 5) l5,
--   public.fco_mkt_sys_offer(min(id), 13) l13, public.fco_mkt_sys_offer(min(id), 14) l14
--   from public.fco_cat_players where grp in (1, 2, 3) group by grp order by grp;
-- NARUTO nhóm 3: OVR +1 ≥ 133 thì l13 có giá, Courtois (132) thì l5 rỗng:
-- select id, name, ovrs[1], public.fco_mkt_sys_offer(id, 5) l5, public.fco_mkt_sys_offer(id, 13) l13, public.fco_mkt_sys_offer(id, 14) l14
--   from public.fco_cat_players where id between 4346 and 4386 and grp = 3 order by id;
