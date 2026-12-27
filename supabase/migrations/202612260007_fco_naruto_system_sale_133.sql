-- Mùa NARUTO: hệ thống BÁN +1…+13 các cầu thủ có OVR +1 từ 133 trở xuống (người dùng 2026-12-26: "Mở bán cầu thủ mùa Naruto từ ovr 133 trở
-- xuống, trừ +14 đến +16"). 14 thẻ được bán: 4355–4362, 4372, 4373, 4378, 4380, 4385, 4386, kể cả 6 thẻ nhóm giá 3 (không dừng ở +4 như mùa khác).
-- 27 thẻ OVR +1 từ 134 trở lên hệ thống không bán ở cấp nào; +14…+16 không bán ở mọi cầu thủ như cũ.
-- THAY 202612260006_fco_naruto_no_system_sale.sql: chưa chạy 0006 thì bỏ qua, chỉ chạy file này; đã chạy rồi thì chạy file này sau nó.
-- Sau file này đừng chạy lại 202612120003, 202612220003, 202612260006. Cần 202612220003 trước. Không cần Đồng bộ dữ liệu. Chạy lại được.
begin;

delete from public.fco_mkt_no_system where label like 'NARUTO%';
insert into public.fco_mkt_no_system (label, first_id, last_id) values
  ('NARUTO1', 4346, 4354), ('NARUTO2', 4363, 4371), ('NARUTO3', 4374, 4377), ('NARUTO4', 4379, 4379), ('NARUTO5', 4381, 4384);

-- Như 202612220003, chỉ đổi ngoại lệ nhóm 3 từ +5: mọi thẻ NARUTO không nằm trong bảng chặn ở trên (trước là OVR +1 ≥ 133).
create or replace function public.fco_mkt_sys_offer(p_player integer, p_level integer) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare g integer; price bigint; m bigint := public.fco_mkt_minute(); q integer;
begin
  if public.fco_trade_locked(p_player) or public.fco_mkt_no_system(p_player) then return null; end if;
  select grp into g from public.fco_cat_players where id = p_player;
  if not found then return null; end if;
  if p_level >= 14 or (coalesce(g, 0) = 3 and p_level >= 5 and not (p_player between 4346 and 4386)) then return null; end if;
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

-- Kiểm tra sau khi chạy (14 dòng, cột l13 đều có giá, cột l14 rỗng):
-- select id, name, ovrs[1] ovr, public.fco_mkt_sys_offer(id, 1) l1, public.fco_mkt_sys_offer(id, 13) l13, public.fco_mkt_sys_offer(id, 14) l14
--   from public.fco_cat_players where id between 4346 and 4386 and not public.fco_mkt_no_system(id) order by id;
