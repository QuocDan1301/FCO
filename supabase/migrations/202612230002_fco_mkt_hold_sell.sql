-- TREO BÁN CHO 34 MÙA VỪA NÂNG OVR (người dùng 2026-12-23: "người đó không thể bán cho người chơi khác vì lệch giá").
--   Từ 202611180010 bán là xong ngay: chưa ai đặt mua thì hệ thống mua luôn. Với 34 mùa này hệ thống chỉ trả giá trước khi nâng (202612230001),
--   nên người bán không có cách nào chờ người chơi mua theo giá mới. Nay thẻ các mùa đó (bảng fco_mkt_sys_buy) treo được:
--   - Cửa sổ Bán gửi "hang": true → khớp ngay nếu có người đặt mua, không thì lệnh nằm trên chợ (cột hold) tới khi có người mua hoặc chủ huỷ.
--     Hệ thống không tự mua lệnh đang treo. Người mua luôn được thẻ rẻ nhất trước; bằng giá hệ thống thì mua của người chơi trước (fco_mkt_buy có sẵn).
--   - Không gửi "hang" → như cũ: hệ thống mua ngay theo giá trước khi nâng.
--   Mùa khác giữ nguyên luật bán là xong ngay. Acc phụ không treo được (FCO_SUB_MARKET). Thuế vẫn trừ lúc nhận BP.
-- Chạy SAU 202612230001_fco_mkt_sys_buy_old_price.sql. Chạy lại được.
begin;

do $$ begin
  if to_regclass('public.fco_mkt_sys_buy') is null then raise exception 'Chưa chạy 202612230001_fco_mkt_sys_buy_old_price.sql. Chạy file đó trước.'; end if;
end $$;

alter table public.fco_mkt_orders add column if not exists hold boolean not null default false;
-- fco_mkt_settle chạy mỗi lượt mua / bán: chỉ mục riêng để không phải đọc qua các lệnh đang treo.
create index if not exists fco_mkt_orders_due_system on public.fco_mkt_orders (created_at) where status = 'open' and side = 'sell' and not hold;

create or replace function public.fco_mkt_settle() returns void language plpgsql volatile security definer set search_path = '' as $$
declare r public.fco_mkt_orders; mr jsonb := public.fco_mkt_rules();
begin
  for r in select * from public.fco_mkt_orders where status = 'open' and side = 'sell' and not hold
      and created_at <= now() - make_interval(secs => (mr->>'systemAfterSec')::integer) order by created_at limit 300 for update skip locked loop
    perform public.fco_mkt_system_take(r);
  end loop;
end;
$$;
revoke all on function public.fco_mkt_settle() from public, anon, authenticated;

-- Vá fco_mkt_sell tại chỗ, giữ mọi bản vá cũ (acc phụ, thuế lúc nhận BP, phiếu).
do $$
declare def text; before text; p text[];
begin
  def := pg_get_functiondef('public.fco_mkt_sell(text, jsonb, integer)'::regprocedure);
  if position('202612230002' in def) > 0 then raise notice 'fco_mkt_sell đã sửa từ trước, bỏ qua'; return; end if;
  foreach p slice 1 in array array[
    ['took integer := 0;', 'took integer := 0; hung integer := 0; /* 202612230002: treo bán */'],
    ['else perform public.fco_mkt_system_take(o); took := took + 1; end if;',
     'elsif item->>''hang'' = ''true'' and exists (select 1 from public.fco_mkt_sys_buy sb where sb.player_id = o.player_id) then
      if public.fco_is_sub(uid) then raise exception ''FCO_SUB_MARKET'' using errcode = ''P0001''; end if;
      update public.fco_mkt_orders set hold = true where id = o.id; hung := hung + 1;
    else perform public.fco_mkt_system_take(o); took := took + 1; end if;'],
    ['|| case when took > 0 then', '|| case when hung > 0 then '' · Treo bán '' || hung || '' thẻ, chờ người mua'' else '''' end || case when took > 0 then'],
    ['''system'', took,', '''system'', took, ''hung'', hung,']
  ] loop
    before := def; def := replace(def, p[1], p[2]);
    if def = before then raise exception 'fco_mkt_sell đang chạy khác bản mong đợi (không thấy "%"), không sửa được', p[1]; end if;
  end loop;
  execute def;
end $$;

commit;

-- Kiểm tra sau khi chạy: cả hai cột phải là true.
-- select position('202612230002' in pg_get_functiondef('public.fco_mkt_sell(text, jsonb, integer)'::regprocedure)) > 0 as ban_moi,
--   position('not hold' in pg_get_functiondef('public.fco_mkt_settle()'::regprocedure)) > 0 as khong_tu_mua;
