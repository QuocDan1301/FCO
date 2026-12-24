begin;

-- LỆNH ĐẶT MUA THEO GIÁ MỚI (người dùng 2026-12-24: "tiền đặt mua cầu thủ cũng không theo giá mới").
-- Nguyên nhân: lệnh đặt mua không hết hạn và giữ nguyên giá lúc đặt. Đổi bảng giá / nâng OVR xong, lệnh cũ vẫn đứng trong sổ lệnh với giá cũ:
-- thấp hơn khung ±10% giá mới thì không ai bán khớp được, mà BP của người đặt vẫn bị giữ.
-- Từ đây: mỗi lần admin Đồng bộ dữ liệu (fco_inventory.synced_at đổi), lệnh đặt mua có giá lệch quá 12% giá hiện tại (khung đặt giá 10% + 2% dao động)
-- tự huỷ và TRẢ LẠI ĐỦ BP đang giữ; người chơi tự đặt lại theo giá mới. Không tự nâng giá lệnh vì như vậy là trừ thêm BP của người chơi.
--   · BP trả qua mục "refund" như lệnh hết hạn trước đây: game tự cộng, không cần bấm nhận.
--   · Chạy trong fco_mkt_settle (mọi thao tác chợ đều gọi); chưa có lần đồng bộ mới thì chỉ đọc 1 dòng.
--   · Lệnh bán không đụng tới (bán là xong ngay, không treo).
-- Chạy file này = dọn luôn các lệnh cũ đang lệch giá. NÊN Đồng bộ dữ liệu trước nếu máy chủ còn giá cũ (chưa đồng bộ thì lần đồng bộ tới tự dọn).
-- Test: tests/mkt-stale-buys.test.ts, supabase/tests/fco-mkt-stale-buys.pglite.mjs.
-- Chạy SAU 202612240013_fco_squad_board_refresh.sql. Chạy lại được. Không cần cập nhật game.

create table if not exists public.fco_mkt_price_sync (
  id integer primary key default 1 check (id = 1),
  synced_at timestamptz  -- lần Đồng bộ dữ liệu mà các lệnh mua đã được soát
);
alter table public.fco_mkt_price_sync enable row level security;
revoke all on public.fco_mkt_price_sync from public, anon, authenticated;
insert into public.fco_mkt_price_sync (id) values (1) on conflict (id) do nothing;

-- Huỷ mọi lệnh đặt mua lệch giá, trả BP. Trả về số lệnh đã huỷ; busy = còn lệnh lệch đang bị giao dịch khác giữ.
create or replace function public.fco_mkt_drop_stale_buys(out dropped integer, out busy boolean)
language plpgsql volatile security definer set search_path = '' as $$
declare gap double precision := coalesce((public.fco_inv_rules()->>'sellBand')::double precision, 10) + 2; ids bigint[];
begin
  with k as materialized (
    select x.player_id, x.level, public.fco_inv_price(x.player_id, x.level) as ref
    from (select distinct player_id, level from public.fco_mkt_orders where status = 'open' and side = 'buy') x)
  select array_agg(o.id) into ids from public.fco_mkt_orders o join k on k.player_id = o.player_id and k.level = o.level
  where o.status = 'open' and o.side = 'buy' and k.ref > 0
    and (o.price < k.ref::double precision * (100 - gap) / 100 or o.price > k.ref::double precision * (100 + gap) / 100);
  with l as materialized (select id from public.fco_mkt_orders where id = any(ids) and status = 'open' for update skip locked),
  c as (update public.fco_mkt_orders o set status = 'cancelled', closed_at = now() from l where o.id = l.id returning o.id, o.user_id, o.player_id, o.level, o.price)
  insert into public.fco_mkt_deliveries (user_id, bp, kind, order_id, title, detail)
  select user_id, price, 'refund', id, 'Trả BP lệnh mua · ' || public.fco_mkt_label(player_id, level),
    'Giá cầu thủ đã đổi, lệnh giá cũ tự huỷ · +' || public.fco_inv_money(price) || ' BP' from c;
  get diagnostics dropped = row_count;
  busy := dropped < coalesce(array_length(ids, 1), 0);
end;
$$;
revoke all on function public.fco_mkt_drop_stale_buys() from public, anon, authenticated;

create or replace function public.fco_mkt_price_check() returns void
language plpgsql volatile security definer set search_path = '' as $$
declare synced timestamptz; r record;
begin
  select i.synced_at into synced from public.fco_inventory i where i.id = 1;
  if synced is null or exists (select 1 from public.fco_mkt_price_sync p where p.id = 1 and p.synced_at = synced) then return; end if;
  perform 1 from public.fco_mkt_price_sync where id = 1 and synced_at is distinct from synced for update skip locked;
  if not found then return; end if;  -- người khác đang soát
  select * into r from public.fco_mkt_drop_stale_buys();
  if not r.busy then update public.fco_mkt_price_sync set synced_at = synced where id = 1; end if;
end;
$$;
revoke all on function public.fco_mkt_price_check() from public, anon, authenticated;

-- fco_mkt_settle: soát giá trước. Vá thân hàm đang chạy (chịu CRLF) để giữ các bản vá trước.
do $$
declare def text; fixed text;
begin
  def := pg_get_functiondef('public.fco_mkt_settle()'::regprocedure);
  if position('fco_mkt_price_check' in def) = 0 then
    fixed := regexp_replace(def, '(\mbegin\M)(\s+for\s+r\s+in)', '\1 perform public.fco_mkt_price_check();  /* 202612240014 */\2');
    if fixed = def then raise exception 'fco_mkt_settle đang chạy khác bản mong đợi, không vá được'; end if;
    execute fixed;
  end if;
end $$;

-- Dọn ngay một lần.
select dropped as lenh_cu_da_huy from public.fco_mkt_drop_stale_buys();
update public.fco_mkt_price_sync set synced_at = (select synced_at from public.fco_inventory where id = 1) where id = 1;

commit;

-- Kiểm tra: con_lech phải bằng 0; dong_bo_luc = lần Đồng bộ dữ liệu gần nhất (phải SAU lần đổi giá cuối, không thì bấm Đồng bộ dữ liệu).
select count(*) as lenh_mua_dang_cho,
  count(*) filter (where abs(o.price::double precision / nullif(public.fco_inv_price(o.player_id, o.level), 0) - 1) > 0.121) as con_lech,
  (select count(*) from public.fco_mkt_orders where side = 'buy' and status = 'cancelled' and closed_at > now() - interval '10 minutes') as vua_huy,
  (select synced_at from public.fco_inventory where id = 1) as dong_bo_luc
from public.fco_mkt_orders o where o.status = 'open' and o.side = 'buy';
