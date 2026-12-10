begin;

-- Thuế bán thẻ tính LÚC NHẬN BP, không tính lúc bán (người dùng 2026-12-09: "Khi nhấn bán cầu thủ thì sẽ không hiện thuế, khi vào nhận rồi mới áp dụng thuế";
-- chọn "Đổi cơ chế thật" và phiếu giảm thuế "Tối đa 500 lần bán").
--   · Bán (fco_mkt_sell): không tính thuế, không nhận phiếu giảm thuế nữa (bản game cũ còn gửi phiếu thì bỏ qua, KHÔNG mất phiếu). Lệnh bán ghi tax = null,
--     phần BP chờ nhận là GIÁ BÁN GỐC, đánh dấu tax_due.
--   · Nhận (fco_mkt_take('sell', p_voucher)): thuế theo hạng tài khoản / gói thành viên TẠI LÚC NHẬN (fco_inv_tax). Có phiếu giảm thuế thì phiếu áp cho tối đa
--     500 lần bán giá cao nhất trong lượt nhận, phần còn lại chịu thuế thường; luật phiếu như cũ (không cộng dồn: thuế gốc × (100 − phiếu)% phải thấp hơn
--     thuế đang có, không thì FCO_VOUCHER_USELESS và không mất phiếu). Mỗi lượt nhận tốn tối đa 1 phiếu.
--   · Xem trước (fco_mkt_take_quote(p_voucher)): giá, phí, BP thực nhận của lượt nhận sắp tới — bảng "Bán cầu thủ" trong game đọc số ở đây.
--   · BP chờ nhận có từ TRƯỚC migration này đã trừ thuế lúc bán (tax_due = false): giữ nguyên, không trừ lần hai.
-- Chạy sau 202612090004_fco_itm_messi_ronaldo_no_system_sale.sql. Chạy lại được.

alter table public.fco_mkt_deliveries add column if not exists tax_due boolean not null default false;
alter table public.fco_mkt_deliveries add column if not exists tax double precision;
alter table public.fco_mkt_deliveries add column if not exists fee bigint;
comment on column public.fco_mkt_deliveries.tax_due is 'true = bp là giá bán gốc, chưa trừ thuế; thuế trừ khi nhận (fco_mkt_take), lúc đó ghi tax / fee và bp thành số thực nhận';

-- 1) fco_mkt_sell: sửa thẳng bản đang chạy (hàm này đã bị nhiều migration sửa tại chỗ: phiếu 1–100 %, không cộng dồn, acc phụ) nên không chép lại cả thân hàm.
do $$
declare def text; before text;
begin
  def := pg_get_functiondef('public.fco_mkt_sell(text, jsonb, integer)'::regprocedure);
  if position('202612090005' in def) > 0 then raise notice 'fco_mkt_sell đã sửa từ trước, bỏ qua'; return; end if;
  before := def;
  def := replace(def, 'tax := public.fco_inv_tax(uid, rules);',
    'tax := null; p_voucher := null;  /* 202612090005: thuế + phiếu giảm thuế tính khi nhận BP (fco_mkt_take) */');
  if def = before then raise exception 'fco_mkt_sell đang chạy khác bản mong đợi (không thấy dòng tính thuế), không sửa được'; end if;
  before := def;
  def := replace(def, '''Thuế '' || public.fco_inv_num(tax) || ''%''', '''Thuế tính khi nhận BP''');
  if def = before then raise exception 'fco_mkt_sell đang chạy khác bản mong đợi (không thấy dòng lịch sử thuế), không sửa được'; end if;
  execute def;
end $$;

-- 2) Khớp lệnh / hệ thống mua: lệnh bán không có thuế (tax null) thì giao GIÁ GỐC, chờ trừ thuế lúc nhận. Lệnh cũ có thuế sẵn giữ cách cũ.
create or replace function public.fco_mkt_fill(p_sell public.fco_mkt_orders, p_buy public.fco_mkt_orders, p_at bigint) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare at bigint := public.fco_mkt_clamp(p_sell.player_id, p_sell.level, p_at); fee bigint; label text := public.fco_mkt_label(p_sell.player_id, p_sell.level);
  due boolean := p_sell.tax is null;
begin
  -- Giá khớp luôn trong khung ±sellBand% của giá tham chiếu lúc khớp (lệnh cũ không vượt khung khi giá đã đổi).
  if at > p_buy.price then raise exception 'FCO_BAD_PRICE' using errcode = 'P0001'; end if;
  fee := case when due then 0 else floor(at * p_sell.tax / 100)::bigint end;
  update public.fco_mkt_orders set status = 'filled', closed_at = now(), fill_price = at, counterparty = p_buy.user_id where id = p_sell.id;
  update public.fco_mkt_orders set status = 'filled', closed_at = now(), fill_price = at, counterparty = p_sell.user_id where id = p_buy.id;
  insert into public.fco_mkt_deliveries (user_id, card, bp, kind, order_id, title, detail, tax_due) values
    (p_buy.user_id, (p_sell.card - 'received') || jsonb_build_object('received', public.fco_now_ms(), 'fromMarket', true), 0, 'buy', p_buy.id,
      'Nhận thẻ · ' || label, 'Khớp lệnh mua · OVR ' || public.fco_inv_ovr(p_sell.player_id, p_sell.level) || ' · Giá ' || public.fco_inv_money(at) || ' BP', false),
    (p_sell.user_id, null, at - fee, 'sell', p_sell.id,
      'Nhận BP · ' || label, 'Khớp lệnh bán · Giá ' || public.fco_inv_money(at) || ' BP' || case when due then '' else ' · Phí ' || public.fco_inv_num(p_sell.tax) || '%: '
        || public.fco_inv_money(fee) || ' BP · +' || public.fco_inv_money(at - fee) || ' BP' end, due);
  if p_buy.price > at then
    insert into public.fco_mkt_deliveries (user_id, bp, kind, order_id, title, detail) values (p_buy.user_id, p_buy.price - at, 'refund', p_buy.id,
      'Trả BP giữ dư · ' || label, 'Khớp giá ' || public.fco_inv_money(at) || ' BP thấp hơn giá đặt ' || public.fco_inv_money(p_buy.price) || ' BP · +' || public.fco_inv_money(p_buy.price - at) || ' BP');
  end if;
end;
$$;
revoke all on function public.fco_mkt_fill(public.fco_mkt_orders, public.fco_mkt_orders, bigint) from public, anon, authenticated;

create or replace function public.fco_mkt_system_take(r public.fco_mkt_orders) returns void language plpgsql volatile security definer set search_path = '' as $$
declare
  ref bigint := public.fco_inv_price(r.player_id, r.level);
  at bigint := case when ref is not null and ref > 0 then least(r.price, ref) else r.price end;
  due boolean := r.tax is null;
  fee bigint := case when r.tax is null then 0 else floor(at * r.tax / 100)::bigint end;
begin
  update public.fco_mkt_orders set status = 'system', closed_at = now(), fill_price = at where id = r.id and status = 'open';
  if not found then return; end if;
  insert into public.fco_mkt_deliveries (user_id, bp, kind, order_id, title, detail, tax_due) values (r.user_id, at - fee, 'sell', r.id,
    'Nhận BP · ' || public.fco_mkt_label(r.player_id, r.level), 'Hệ thống mua ngay · Giá '
      || public.fco_inv_money(at) || ' BP' || case when at < r.price then ' (giá tham chiếu; treo ' || public.fco_inv_money(r.price) || ' BP)' else '' end
      || case when due then '' else ' · Phí ' || public.fco_inv_num(r.tax) || '%: ' || public.fco_inv_money(fee) || ' BP · +' || public.fco_inv_money(at - fee) || ' BP' end, due);
end;
$$;
revoke all on function public.fco_mkt_system_take(public.fco_mkt_orders) from public, anon, authenticated;

-- 3) Cộng phần chờ vào bản lưu: như 202611180020, thêm chốt an toàn — dòng bán CHƯA trừ thuế (tax_due) không bao giờ được cộng thẳng;
--    chỉ fco_mkt_take trừ thuế xong (tax_due = false) mới cộng. Dòng lọt qua (nếu có) nằm chờ lượt nhận sau.
drop function if exists public.fco_mkt_apply_kinds(uuid, jsonb, text[]);
create or replace function public.fco_mkt_apply_kinds(p_uid uuid, p_data jsonb, p_kinds text[], p_sell_ids bigint[] default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  d jsonb := p_data; ids bigint[]; n integer; new_cards jsonb; got_bp bigint; got_cards integer; texts jsonb; entries jsonb;
  sell_n integer; sell_bp bigint; buy_n integer; ref_n integer; ref_bp bigint; now_ms bigint := public.fco_now_ms();
begin
  select coalesce(array_agg(s.id order by s.id), '{}') into ids from (
    select x.id from public.fco_mkt_deliveries x
    where x.user_id = p_uid and x.claimed_at is null and x.kind = any(p_kinds) and not x.tax_due
      and (p_sell_ids is null or x.kind <> 'sell' or x.id = any(p_sell_ids)) order by x.id for update skip locked) s;
  n := cardinality(ids);
  if n = 0 then return jsonb_build_object('data', d, 'texts', '[]'::jsonb, 'bp', 0, 'cards', 0, 'count', 0); end if;

  select coalesce(jsonb_agg(x.card order by x.id desc) filter (where x.card is not null), '[]'::jsonb),
         coalesce(sum(x.bp), 0)::bigint,
         count(*) filter (where x.card is not null)::integer,
         coalesce(jsonb_agg(x.title || case when x.bp > 0 and x.card is null then ' (+' || public.fco_inv_money(x.bp) || ' BP)' else '' end order by x.id), '[]'::jsonb),
         count(*) filter (where x.kind = 'sell')::integer, coalesce(sum(x.bp) filter (where x.kind = 'sell'), 0)::bigint,
         count(*) filter (where x.kind = 'buy')::integer,
         count(*) filter (where x.kind = 'refund')::integer, coalesce(sum(x.bp) filter (where x.kind = 'refund'), 0)::bigint
    into new_cards, got_bp, got_cards, texts, sell_n, sell_bp, buy_n, ref_n, ref_bp
  from public.fco_mkt_deliveries x where x.id = any(ids);

  if n <= 30 then
    -- Như cũ: mỗi dòng một mục lịch sử, mới nhất lên đầu.
    select coalesce(jsonb_agg(jsonb_build_object('id', gen_random_uuid()::text, 'time', now_ms, 'type', 'market', 'title', x.title, 'detail', x.detail) order by x.id desc), '[]'::jsonb)
      into entries from public.fco_mkt_deliveries x where x.id = any(ids);
  else
    entries := '[]'::jsonb;
    if ref_n > 0 then entries := entries || jsonb_build_object('id', gen_random_uuid()::text, 'time', now_ms, 'type', 'market', 'title', 'TTCN · Nhận lại ' || ref_n || ' lệnh',
      'detail', 'Lệnh hết hạn / huỷ trả về' || case when ref_bp > 0 then ' · +' || public.fco_inv_money(ref_bp) || ' BP' else '' end); end if;
    if buy_n > 0 then entries := entries || jsonb_build_object('id', gen_random_uuid()::text, 'time', now_ms, 'type', 'market', 'title', 'TTCN · Nhận ' || buy_n || ' thẻ mua được',
      'detail', 'Nhận tất cả thẻ mua được vào kho'); end if;
    if sell_n > 0 then entries := entries || jsonb_build_object('id', gen_random_uuid()::text, 'time', now_ms, 'type', 'market', 'title', 'TTCN · Nhận BP ' || sell_n || ' lần bán',
      'detail', '+' || public.fco_inv_money(sell_bp) || ' BP (đã trừ phí)'); end if;
  end if;

  if got_cards > 0 then d := jsonb_set(d, '{cards}', new_cards || case when jsonb_typeof(d->'cards') = 'array' then d->'cards' else '[]'::jsonb end); end if;
  d := jsonb_set(d, '{balance}', to_jsonb(coalesce((d->>'balance')::bigint, 0) + got_bp));
  d := jsonb_set(d, '{history}', (select coalesce(jsonb_agg(e order by o), '[]'::jsonb) from (
      select e, o from jsonb_array_elements(entries) with ordinality a(e, o)
      union all
      select e, o + 100000 from jsonb_array_elements(case when jsonb_typeof(d->'history') = 'array' then d->'history' else '[]'::jsonb end) with ordinality b(e, o)
      order by o limit 200) h));
  update public.fco_mkt_deliveries set claimed_at = now() where id = any(ids);
  return jsonb_build_object('data', d, 'texts', texts, 'bp', got_bp, 'cards', got_cards, 'count', n);
end;
$$;
revoke all on function public.fco_mkt_apply_kinds(uuid, jsonb, text[], bigint[]) from public, anon, authenticated;

-- 4) Thuế của lượt nhận: base = thuế theo hạng / gói thành viên lúc này; voucher = thuế khi dùng phiếu p_voucher (null = không dùng).
--    Luật phiếu chép từ fco_mkt_sell đang chạy (202612010001 mức 1–100 %, 202611270002 không cộng dồn). Chỉ kiểm tra, KHÔNG trừ phiếu.
create or replace function public.fco_mkt_claim_rates(p_uid uuid, p_data jsonb, p_voucher integer) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare rules jsonb := (select i.rules from public.fco_inventory i where i.id = 1); base double precision; vt double precision := null;
begin
  if rules is null then raise exception 'FCO_CATALOG_MISSING' using errcode = 'P0001'; end if;
  base := public.fco_inv_tax(p_uid, rules);
  if p_voucher is not null then
    if p_voucher not between 1 and 100 then raise exception 'FCO_BAD_VOUCHER' using errcode = '22023'; end if;
    if public.fco_inv_voucher(p_data, p_voucher) < 1 then raise exception 'FCO_NO_VOUCHER' using errcode = 'P0001'; end if;
    vt := (rules->>'marketFee')::double precision * (100 - p_voucher) / 100;
    if vt >= base then raise exception 'FCO_VOUCHER_USELESS' using errcode = 'P0001'; end if;
  end if;
  return jsonb_build_object('base', base, 'voucher', vt, 'marketFee', (rules->>'marketFee')::double precision);
end;
$$;
revoke all on function public.fco_mkt_claim_rates(uuid, jsonb, integer) from public, anon, authenticated;

-- Số lần bán tối đa một phiếu giảm thuế áp được trong một lượt nhận (người dùng 2026-12-09: "Tối đa 500 lần bán"). Khớp VOUCHER_SELL_CAP ở src/market.ts.
create or replace function public.fco_mkt_voucher_cap() returns integer language sql immutable set search_path = '' as $$ select 500 $$;
revoke all on function public.fco_mkt_voucher_cap() from public, anon, authenticated;

-- 5) Xem trước lượt nhận BP bán thẻ. Không đổi dữ liệu (chỉ khoá bản lưu trong lúc đọc để số phiếu và phần chờ khớp nhau).
create or replace function public.fco_mkt_take_quote(p_voucher integer default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare uid uuid := public.fco_require_user(); d jsonb; r jsonb := null; base double precision; vt double precision; cap integer := public.fco_mkt_voucher_cap(); q jsonb; mf double precision;
begin
  perform public.fco_mkt_settle();
  d := public.fco_inv_lock(uid);
  if p_voucher is not null and not exists (select 1 from public.fco_mkt_deliveries where user_id = uid and claimed_at is null and kind = 'sell' and tax_due) then
    raise exception 'FCO_VOUCHER_USELESS' using errcode = 'P0001';
  end if;
  r := public.fco_mkt_claim_rates(uid, d, p_voucher);
  base := (r->>'base')::double precision; vt := (r->>'voucher')::double precision; mf := (r->>'marketFee')::double precision;
  with rows as (
    select x.id, x.bp, x.tax_due, o.player_id, o.level, coalesce(o.fill_price, o.price, x.bp) as paid,
           case when x.tax_due then row_number() over (partition by x.tax_due order by x.bp desc, x.id) end as rn
    from public.fco_mkt_deliveries x left join public.fco_mkt_orders o on o.id = x.order_id
    where x.user_id = uid and x.claimed_at is null and x.kind = 'sell'),
  calc as (
    select *, case when tax_due then bp else greatest(paid, bp) end as gross,
           case when tax_due then floor(bp * (case when vt is not null and rn <= cap then vt else base end) / 100)::bigint else greatest(paid, bp) - bp end as fee,
           (tax_due and vt is not null and rn <= cap) as vouchered
    from rows)
  select jsonb_build_object('sells', count(*), 'due', count(*) filter (where tax_due), 'gross', coalesce(sum(gross), 0), 'fee', coalesce(sum(fee), 0),
      'net', coalesce(sum(gross - fee), 0),
      'full', coalesce(sum(floor(gross * mf / 100)::bigint), 0), 'vouchered', count(*) filter (where vouchered), 'players', count(distinct player_id),
      'top', (select jsonb_build_object('playerId', c.player_id, 'level', c.level) from calc c where c.player_id is not null order by c.gross desc, c.id limit 1),
      'rows', (select coalesce(jsonb_agg(jsonb_build_object('id', t.id, 'playerId', t.player_id, 'level', t.level, 'gross', t.gross, 'fee', t.fee,
          'full', floor(t.gross * mf / 100)::bigint, 'due', t.tax_due, 'vouchered', t.vouchered) order by t.gross desc, t.id), '[]'::jsonb)
        from (select * from calc c order by c.gross desc, c.id limit 200) t))
    into q from calc;
  return q || jsonb_build_object('base', base, 'voucherTax', vt, 'marketFee', mf, 'cap', cap);
end;
$$;
grant execute on function public.fco_mkt_take_quote(integer) to authenticated;
revoke execute on function public.fco_mkt_take_quote(integer) from public, anon;

-- 6) Nhận: 'sell' trừ thuế các dòng tax_due rồi mới cộng BP. Đổi chữ ký (thêm p_voucher) nên bỏ bản cũ để gọi không tham số phiếu vẫn chỉ khớp một hàm.
drop function if exists public.fco_mkt_take(text);
drop function if exists public.fco_mkt_take(text, integer);
create or replace function public.fco_mkt_take(p_kind text, p_voucher integer default null, p_ids bigint[] default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare uid uuid := public.fco_require_user(); d jsonb; applied jsonb; r jsonb; base double precision; vt double precision; cap integer := public.fco_mkt_voucher_cap();
  due_n integer := 0; tax_info jsonb := null;
begin
  if p_kind is null or p_kind not in ('buy', 'sell') then raise exception 'FCO_BAD_COUNT' using errcode = '22023'; end if;
  if p_kind <> 'sell' and p_voucher is not null then raise exception 'FCO_BAD_VOUCHER' using errcode = '22023'; end if;
  -- p_ids: chỉ nhận các lần bán được tick trong bảng "Cầu thủ bán" (mã dòng lấy từ fco_mkt_take_quote); null = nhận tất cả.
  if p_ids is not null and (p_kind <> 'sell' or cardinality(p_ids) < 1 or cardinality(p_ids) > 1000) then raise exception 'FCO_BAD_COUNT' using errcode = '22023'; end if;
  perform public.fco_mkt_settle();
  if not exists (select 1 from public.fco_mkt_deliveries where user_id = uid and claimed_at is null and kind in (p_kind, 'refund')) then
    if p_voucher is not null then raise exception 'FCO_VOUCHER_USELESS' using errcode = 'P0001'; end if;
    return jsonb_build_object('texts', '[]'::jsonb, 'save', null, 'pending', public.fco_mkt_pending(uid), 'gotBp', 0, 'gotCards', 0, 'count', 0);
  end if;
  d := public.fco_inv_lock(uid);
  if p_kind = 'sell' then
    -- Khoá các dòng chưa trừ thuế trước (FOR UPDATE không dùng chung với hàm cửa sổ), rồi tính thuế cả loạt bằng một câu lệnh.
    perform 1 from public.fco_mkt_deliveries x where x.user_id = uid and x.claimed_at is null and x.kind = 'sell' and x.tax_due and (p_ids is null or x.id = any(p_ids)) for update;
    get diagnostics due_n = row_count;
    if due_n > 0 then
      r := public.fco_mkt_claim_rates(uid, d, p_voucher);
      base := (r->>'base')::double precision; vt := (r->>'voucher')::double precision;
      if p_voucher is not null then d := public.fco_inv_set_voucher(d, p_voucher, public.fco_inv_voucher(d, p_voucher) - 1); end if;
      with ranked as (
        select x.id, x.bp, row_number() over (order by x.bp desc, x.id) as rn
        from public.fco_mkt_deliveries x where x.user_id = uid and x.claimed_at is null and x.kind = 'sell' and x.tax_due and (p_ids is null or x.id = any(p_ids))),
      calc as (
        select id, bp, (vt is not null and rn <= cap) as vouchered, case when vt is not null and rn <= cap then vt else base end as pct from ranked),
      done as (
        update public.fco_mkt_deliveries x set tax = c.pct, fee = floor(c.bp * c.pct / 100)::bigint, bp = c.bp - floor(c.bp * c.pct / 100)::bigint, tax_due = false,
          detail = coalesce(x.detail, '') || ' · Phí ' || public.fco_inv_num(c.pct) || '%' || case when c.vouchered then ' (phiếu giảm ' || p_voucher || '% thuế)' else '' end || ': '
            || public.fco_inv_money(floor(c.bp * c.pct / 100)::bigint) || ' BP · +' || public.fco_inv_money(c.bp - floor(c.bp * c.pct / 100)::bigint) || ' BP'
        from calc c where x.id = c.id
        returning x.order_id, x.tax, x.fee, x.bp, c.vouchered)
      select jsonb_build_object('base', base, 'voucher', p_voucher, 'voucherTax', vt, 'due', count(*), 'vouchered', count(*) filter (where vouchered),
          'gross', coalesce(sum(bp + fee), 0), 'fee', coalesce(sum(fee), 0), 'net', coalesce(sum(bp), 0)) into tax_info from done;
      -- Ghi thuế đã áp vào lệnh bán (Lịch sử chuyển nhượng / đối soát đọc cột này).
      update public.fco_mkt_orders o set tax = x.tax from public.fco_mkt_deliveries x
        where x.order_id = o.id and x.user_id = uid and x.claimed_at is null and x.kind = 'sell' and x.tax is not null and o.tax is null and o.side = 'sell';
    elsif p_voucher is not null then
      raise exception 'FCO_VOUCHER_USELESS' using errcode = 'P0001';   -- không có gì để giảm thuế: không mất phiếu
    end if;
  end if;
  applied := public.fco_mkt_apply_kinds(uid, d, array[p_kind, 'refund'], p_ids);
  return jsonb_build_object('texts', applied->'texts', 'save', public.fco_inv_store(uid, applied->'data'), 'pending', public.fco_mkt_pending(uid),
    'gotBp', applied->'bp', 'gotCards', applied->'cards', 'count', applied->'count', 'tax', tax_info);
end;
$$;
grant execute on function public.fco_mkt_take(text, integer, bigint[]) to authenticated;
revoke execute on function public.fco_mkt_take(text, integer, bigint[]) from public, anon;

-- 7) Phần chờ nhận: thêm due = số lần bán chưa trừ thuế (bp của các dòng đó là giá gốc). Danh sách lệnh: thêm taxDue.
create or replace function public.fco_mkt_pending(p_uid uuid) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('cards', count(*) filter (where kind = 'buy'), 'bp', coalesce(sum(bp) filter (where kind = 'sell'), 0), 'sells', count(*) filter (where kind = 'sell'),
    'due', count(*) filter (where kind = 'sell' and tax_due))
  from public.fco_mkt_deliveries where user_id = p_uid and claimed_at is null
$$;
revoke all on function public.fco_mkt_pending(uuid) from public, anon, authenticated;

create or replace function public.fco_mkt_mine() returns jsonb language plpgsql security definer set search_path = '' as $$
declare uid uuid := public.fco_require_user();
begin
  return (select coalesce(jsonb_agg(jsonb_build_object('id', s.id, 'side', s.side, 'playerId', s.player_id, 'level', s.level, 'price', s.price, 'tax', s.tax,
    'status', s.status, 'fillPrice', s.fill_price, 'createdAt', (extract(epoch from s.created_at) * 1000)::bigint,
    'closedAt', (extract(epoch from s.closed_at) * 1000)::bigint, 'pending', s.pend > 0, 'claimBp', s.pend_bp, 'taxDue', s.due) order by s.status <> 'open', s.created_at desc), '[]')
  from (
    select o.*, coalesce(p.n, 0) as pend, coalesce(p.bp, 0) as pend_bp, coalesce(p.due, false) as due
    from public.fco_mkt_orders o
    left join lateral (select count(*) as n, sum(bp) filter (where kind = 'sell') as bp, bool_or(kind = 'sell' and tax_due) as due from public.fco_mkt_deliveries
      where order_id = o.id and user_id = uid and claimed_at is null and kind in ('buy', 'sell')) p on true
    where o.user_id = uid and (o.status = 'open' or coalesce(p.n, 0) > 0 or o.closed_at > now() - interval '3 days')
    order by o.status <> 'open', coalesce(p.n, 0) = 0, o.created_at desc limit 200) s);
end;
$$;
grant execute on function public.fco_mkt_mine() to authenticated;
revoke execute on function public.fco_mkt_mine() from public, anon;

notify pgrst, 'reload schema';

commit;
