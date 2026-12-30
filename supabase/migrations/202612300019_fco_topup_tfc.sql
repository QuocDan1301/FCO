begin;

-- Nạp TFC bằng tiền ở trang nạp (người dùng 2026-12-30: "TFC có thể nạp, 10TFC=1000VND").
--   · Người chơi chọn TFC ở trang nạp → tạo đơn như nạp FC (cùng mã QR, cùng giới hạn 5.000đ–50.000.000đ, chẵn nghìn, 5 đơn đang mở)
--     → admin duyệt ở Đơn nạp → TFC vào ví. Số TFC do máy chủ tính: 1.000đ = 10 TFC.
--   · Đơn TFC chỉ cộng TFC, không ghi sổ FC → KHÔNG tính vào "Đã nạp", hạng tài khoản, Top Đặc Huấn, khuyến mãi / quà mốc nạp, vé tạo thẻ.
--   · Đơn FC giữ nguyên cách tính. Đổi 100 FC = 1 TFC (fco_tfc_exchange) cũng giữ nguyên.
-- Chạy SAU 202612300001_fco_tfc.sql. Chạy lại được. Chạy lại 202611200002 / 202611200004 thì chạy lại file này.

do $$ begin
  if to_regprocedure('public.fco_apply_tfc(uuid,bigint,text,jsonb,uuid)') is null then raise exception 'Chưa có TFC: chạy 202612300001_fco_tfc.sql trước.'; end if;
  if to_regclass('public.fco_topup_orders') is null then raise exception 'Chưa có đơn nạp: chạy 202611200002_fco_topup_orders.sql trước.'; end if;
end $$;

-- Mỗi đơn chỉ một loại: FC (base_fc > 0) hoặc TFC (tfc > 0).
alter table public.fco_topup_orders add column if not exists tfc bigint not null default 0;
alter table public.fco_topup_orders drop constraint if exists fco_topup_orders_base_fc_check;
alter table public.fco_topup_orders drop constraint if exists fco_topup_orders_kind_check;
alter table public.fco_topup_orders add constraint fco_topup_orders_kind_check
  check ((tfc = 0 and base_fc > 0) or (tfc > 0 and base_fc = 0 and bonus_fc = 0));

-- Tỉ giá: số VND cho 10 TFC.
create or replace function public.fco_topup_tfc_rate() returns integer language sql immutable set search_path = '' as $$ select 1000 $$;
revoke all on function public.fco_topup_tfc_rate() from public, anon, authenticated;

create or replace function public.fco_topup_order_json(o public.fco_topup_orders) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('id', o.id, 'code', o.code, 'vnd', o.vnd, 'baseFc', o.base_fc, 'bonusFc', o.bonus_fc, 'tierVnd', o.tier_vnd, 'tfc', o.tfc, 'status', o.status,
    'adminNote', o.admin_note, 'createdAt', (extract(epoch from o.created_at) * 1000)::bigint,
    'paidAt', (extract(epoch from o.paid_at) * 1000)::bigint, 'decidedAt', (extract(epoch from o.decided_at) * 1000)::bigint)
$$;

create or replace function public.fco_topup_config() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.fco_require_user();
  return jsonb_build_object('vndPer1000', public.fco_topup_rate_now(), 'minVnd', 5000, 'maxVnd', 50000000, 'vndPer10Tfc', public.fco_topup_tfc_rate(), 'tiers', public.fco_topup_tiers_json());
end;
$$;

create or replace function public.fco_topup_tfc_order_create(p_vnd bigint) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare uid uuid := public.fco_require_user(); o public.fco_topup_orders;
  alphabet text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; new_code text; i integer;
begin
  if p_vnd is null or p_vnd < 5000 or p_vnd > 50000000 or p_vnd % 1000 <> 0 then raise exception 'FCO_TOPUP_BAD_AMOUNT' using errcode = '22023'; end if;
  perform pg_advisory_xact_lock(hashtext('fco_topup_order:' || uid::text));
  if (select count(*) from public.fco_topup_orders where user_id = uid and status in ('pending', 'paid')) >= 5 then
    raise exception 'FCO_TOPUP_TOO_MANY' using errcode = 'P0001';
  end if;
  for attempt in 1..10 loop
    new_code := 'FCO';
    for i in 1..6 loop new_code := new_code || substr(alphabet, 1 + floor(random() * length(alphabet))::integer, 1); end loop;
    exit when not exists (select 1 from public.fco_topup_orders where code = new_code);
  end loop;
  insert into public.fco_topup_orders (code, user_id, vnd, base_fc, bonus_fc, tier_vnd, tfc)
  values (new_code, uid, p_vnd, 0, 0, null, p_vnd * 10 / public.fco_topup_tfc_rate())
  returning * into o;
  return public.fco_topup_order_json(o);
end;
$$;
revoke all on function public.fco_topup_tfc_order_create(bigint) from public, anon;
grant execute on function public.fco_topup_tfc_order_create(bigint) to authenticated;

-- p_status: 'open' (chờ duyệt: đã báo chuyển + chưa báo), 'approved', 'rejected' (gồm huỷ), 'all'. p_search: mã đơn / Gmail.
create or replace function public.fco_admin_topup_orders(p_status text default 'open', p_search text default null, p_limit integer default 200) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare q text := nullif(lower(trim(coalesce(p_search, ''))), '');
begin
  perform public.fco_require_admin();
  return jsonb_build_object(
    'counts', (select jsonb_build_object('paid', count(*) filter (where status = 'paid'), 'pending', count(*) filter (where status = 'pending'),
        'approvedToday', count(*) filter (where status = 'approved' and decided_at >= date_trunc('day', now() at time zone 'Asia/Ho_Chi_Minh') at time zone 'Asia/Ho_Chi_Minh'),
        'tfcVndToday', coalesce(sum(vnd) filter (where tfc > 0 and status = 'approved' and decided_at >= date_trunc('day', now() at time zone 'Asia/Ho_Chi_Minh') at time zone 'Asia/Ho_Chi_Minh'), 0),
        'tfcVndAll', coalesce(sum(vnd) filter (where tfc > 0 and status = 'approved'), 0),
        'vndToday', coalesce(sum(vnd) filter (where status = 'approved' and decided_at >= date_trunc('day', now() at time zone 'Asia/Ho_Chi_Minh') at time zone 'Asia/Ho_Chi_Minh'), 0))
      from public.fco_topup_orders),
    'orders', coalesce((select jsonb_agg(public.fco_topup_order_json(o) || jsonb_build_object('login', public.fco_login_name(u.email), 'name', public.fco_public_name(o.user_id), 'user', o.user_id)
        order by case o.status when 'paid' then 0 when 'pending' then 1 else 2 end, coalesce(o.decided_at, o.paid_at, o.created_at) desc)
      from (select * from public.fco_topup_orders x
            where case coalesce(p_status, 'open') when 'open' then x.status in ('pending', 'paid') when 'approved' then x.status = 'approved'
                    when 'rejected' then x.status in ('rejected', 'cancelled') else true end
            order by case x.status when 'paid' then 0 when 'pending' then 1 else 2 end, coalesce(x.decided_at, x.paid_at, x.created_at) desc
            limit least(greatest(coalesce(p_limit, 200), 1), 500)) o
      join auth.users u on u.id = o.user_id
      where q is null or position(q in lower(o.code)) > 0 or position(q in public.fco_login_name(u.email)) > 0), '[]'::jsonb));
end;
$$;

-- Duyệt / từ chối. Đơn TFC: chỉ cộng TFC (sổ fco_tfc_ledger, lý do 'topup'). Đơn FC như cũ: cộng FC gốc ('admin', tính doanh thu + Top Đặc Huấn) và FC khuyến mãi ('topup_bonus'). Bấm lại đơn đã xử lý thì trả trạng thái cũ.
create or replace function public.fco_admin_topup_decide(p_id bigint, p_approve boolean, p_note text default '') returns jsonb
language plpgsql security definer set search_path = '' as $$
declare me_admin uuid := public.fco_require_admin(); o public.fco_topup_orders; note text := left(trim(coalesce(p_note, '')), 200); fc bigint; tfc_now bigint;
begin
  if p_approve is null then raise exception 'FCO_BAD_REQUEST' using errcode = '22023'; end if;
  select * into o from public.fco_topup_orders where id = p_id for update;
  if not found then raise exception 'FCO_TOPUP_NOT_FOUND' using errcode = 'P0001'; end if;
  if o.status not in ('pending', 'paid') then return public.fco_topup_order_json(o) || jsonb_build_object('repeat', true); end if;
  if p_approve then
    perform public.fco_wallet_lock(o.user_id);
    if o.tfc > 0 then
      tfc_now := public.fco_apply_tfc(o.user_id, o.tfc, 'topup', jsonb_build_object('note', 'Đơn nạp ' || o.code, 'order', o.code, 'vnd', o.vnd), me_admin);
    else
    fc := public.fco_apply_fc(o.user_id, o.base_fc, 'admin', jsonb_build_object('note', 'Đơn nạp ' || o.code, 'order', o.code, 'vnd', o.vnd), me_admin);
    if o.bonus_fc > 0 then
      fc := public.fco_apply_fc(o.user_id, o.bonus_fc, 'topup_bonus', jsonb_build_object('note', 'Khuyến mãi mốc ' || o.tier_vnd || 'đ · đơn ' || o.code, 'order', o.code), me_admin);
    end if;
    end if;
  end if;
  update public.fco_topup_orders set status = case when p_approve then 'approved' else 'rejected' end, decided_at = now(), admin_id = me_admin, admin_note = note
  where id = o.id returning * into o;
  return public.fco_topup_order_json(o) || jsonb_build_object('repeat', false, 'fc', fc, 'tfcNow', tfc_now);
end;
$$;

notify pgrst, 'reload schema';

commit;
