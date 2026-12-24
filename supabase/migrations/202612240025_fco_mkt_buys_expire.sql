-- LỆNH ĐẶT MUA HOÀN LẠI MỖI KỲ GIÁ (người dùng 2026-12-24: "khi reset các lệnh mua sẽ được hoàn lại").
-- Giá cầu thủ đổi mỗi 2 giờ (0h, 2h, 4h… giờ VN). Từ đây tới giờ đổi giá, mọi lệnh đặt mua CHƯA KHỚP đặt từ kỳ trước tự huỷ và TRẢ LẠI ĐỦ BP đang giữ.
--   · Kỳ giá tính từ priceEpoch + pricePeriodMs của bộ dữ liệu, cùng công thức fco_inv_price: đổi chu kỳ giá trong game rồi Đồng bộ dữ liệu là lệnh theo luôn.
--   · Chạy trong fco_mkt_settle, là việc đầu tiên của mọi lượt mua / bán / hỏi chợ (game hỏi 30 giây một lần), nên lệnh kỳ cũ được dọn trước khi khớp lệnh mới.
--     Không ai trực tuyến thì dọn ngay khi có người vào.
--   · BP trả qua mục "refund" như lệnh lệch giá: game tự cộng, không cần bấm nhận.
--   · Mỗi lượt dọn tối đa 2.000 lệnh cũ nhất, dùng chỉ mục fco_mkt_orders_due (không quét cả bảng lệnh). Lệnh bán đang treo không đụng tới.
-- Chạy SAU 202612240014_fco_mkt_stale_buys.sql. Chạy lại được. Nếu sau này chạy lại 202612230002 thì chạy lại 202612240014 rồi file này.
-- Test: supabase/tests/fco-mkt-buys-expire.pglite.mjs, tests/mkt-buys-expire.test.ts.
begin;
set local lock_timeout = '15s';

-- Lúc bắt đầu kỳ giá hiện tại; null = chưa có bộ dữ liệu.
create or replace function public.fco_mkt_period_start(p_at timestamptz default now()) returns timestamptz
language sql stable security definer set search_path = '' as $$
  select to_timestamp(((r.epoch + floor((extract(epoch from p_at) * 1000 - r.epoch) / r.period) * r.period) / 1000)::double precision)
  from (select (i.rules->>'priceEpoch')::numeric as epoch, nullif((i.rules->>'pricePeriodMs')::numeric, 0) as period from public.fco_inventory i where i.id = 1) r
$$;
revoke all on function public.fco_mkt_period_start(timestamptz) from public, anon, authenticated;

create or replace function public.fco_mkt_expire_buys() returns integer
language plpgsql volatile security definer set search_path = '' as $$
declare since timestamptz := public.fco_mkt_period_start(); n integer;
begin
  if since is null then return 0; end if;
  with l as materialized (
    select id from public.fco_mkt_orders where status = 'open' and side = 'buy' and created_at < since order by created_at limit 2000 for update skip locked),
  c as (update public.fco_mkt_orders o set status = 'expired', closed_at = now() from l where o.id = l.id returning o.id, o.user_id, o.player_id, o.level, o.price)
  insert into public.fco_mkt_deliveries (user_id, bp, kind, order_id, title, detail)
  select user_id, price, 'refund', id, 'Trả BP lệnh mua · ' || public.fco_mkt_label(player_id, level),
    'Tới giờ đổi giá mà chưa khớp, lệnh tự hoàn lại · +' || public.fco_inv_money(price) || ' BP' from c;
  get diagnostics n = row_count;
  return n;
end;
$$;
revoke all on function public.fco_mkt_expire_buys() from public, anon, authenticated;

-- Vá thân hàm đang chạy (chịu CRLF) để giữ các bản vá trước.
do $$
declare def text := pg_get_functiondef('public.fco_mkt_settle()'::regprocedure); fixed text;
begin
  if position('fco_mkt_expire_buys' in def) > 0 then return; end if;
  fixed := regexp_replace(def, '(\mbegin\M)', '\1 perform public.fco_mkt_expire_buys();  /* 202612240025 */');
  if fixed = def then raise exception 'fco_mkt_settle đang chạy khác bản mong đợi, chưa đổi gì'; end if;
  execute fixed;
end $$;

notify pgrst, 'reload schema';
commit;

-- Kiểm tra (chỉ đọc): da_bat = true; ky_gia_bat_dau = giờ chẵn gần nhất; lenh_se_hoan = số lệnh kỳ cũ sẽ được trả BP trong lượt chợ kế tiếp.
select position('fco_mkt_expire_buys' in pg_get_functiondef('public.fco_mkt_settle()'::regprocedure)) > 0 as da_bat,
  to_char(public.fco_mkt_period_start() at time zone 'Asia/Ho_Chi_Minh', 'HH24:MI DD/MM') as ky_gia_bat_dau,
  (select count(*) from public.fco_mkt_orders where status = 'open' and side = 'buy' and created_at < public.fco_mkt_period_start()) as lenh_se_hoan;
