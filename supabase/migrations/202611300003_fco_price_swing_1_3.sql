begin;

-- Bật lại dao động giá (người dùng 2026-11-30: "Giá cầu thủ giao động 1-3%"): mỗi kỳ 5 giờ, giá mỗi thẻ ở mỗi mức cộng lệch 1–3% lên hoặc xuống
-- so với giá chuẩn. Đúng priceAt / spreadSwing / swungPrice trong src/market.ts. Bộ dữ liệu gửi priceSwing = 3 và priceSwingMin = 1.
-- Chênh tối đa (mua −3%, bán +3%) vẫn thấp hơn thuế bán thấp nhất (Royal 6%) nên không mua thấp bán cao kiếm lời được.
-- Chạy migration này TRƯỚC khi đưa bản game mới lên; sau đó Quản trị FC → Đồng bộ dữ liệu. Chưa đồng bộ thì priceSwing vẫn 0: giá = giá chuẩn như cũ.
-- Chạy lại được.

-- Dời độ lệch −1…1 ra khỏi vùng quanh 0: |lệch| từ p_min / p_percent tới 1.
create or replace function public.fco_inv_spread(p_swing double precision, p_percent integer, p_min double precision) returns double precision
language sql immutable set search_path = '' as $$
  select sign(p_swing) * (p_min + (p_percent - p_min) * abs(p_swing)) / p_percent
$$;

-- Như fco_inv_swung (3 chữ số có nghĩa, trong ±p_percent%) nhưng làm tròn không được kéo giá về sát giá chuẩn hơn p_min%.
create or replace function public.fco_inv_swung_min(p_base bigint, p_swing double precision, p_percent integer, p_min double precision) returns bigint
language plpgsql immutable set search_path = '' as $$
declare b double precision := p_base; lo double precision; hi double precision; raw double precision; unit double precision; digits integer; price double precision;
begin
  lo := ceil(b * (100 - p_percent) / 100);
  hi := floor(b * (100 + p_percent) / 100);
  raw := b * (1 + p_swing * p_percent / 100);
  digits := length(floor(raw)::bigint::text) - 1;
  unit := power(10::double precision, greatest(0, digits - 2));
  price := floor(raw / unit + 0.5) * unit;
  if p_swing > 0 then price := greatest(price, ceil(b * (100 + p_min) / 100 / unit) * unit);
  elsif p_swing < 0 then price := least(price, floor(b * (100 - p_min) / 100 / unit) * unit);
  end if;
  return least(hi, greatest(lo, price))::bigint;
end;
$$;

-- Giá thẻ lúc p_at (null = chưa có giá): đúng priceAt trong src/market.ts. Thay bản ở 202611100013_fco_inventory_server.sql.
create or replace function public.fco_inv_price(p_player integer, p_level integer, p_at timestamptz default now()) returns bigint
language plpgsql stable security definer set search_path = '' as $$
declare r jsonb := public.fco_inv_rules(); p public.fco_cat_players; base bigint; period bigint; pct integer; mn double precision; s double precision;
begin
  select * into p from public.fco_cat_players where id = p_player;
  if not found or p_level < 1 or p_level > coalesce(array_length(p.prices, 1), 0) then return null; end if;
  base := p.prices[p_level];
  pct := coalesce((r->>'priceSwing')::integer, 0);
  if base is null or base = 0 or base = (r->>'flatPrice')::bigint or p.fixed or pct <= 0 then return base; end if;
  period := floor(((extract(epoch from p_at) * 1000) - (r->>'priceEpoch')::double precision) / (r->>'pricePeriodMs')::double precision);
  mn := coalesce((r->>'priceSwingMin')::double precision, 0);
  s := public.fco_inv_swing(p_player, p_level, period);
  if mn <= 0 then return public.fco_inv_swung(base, s, pct); end if;
  return public.fco_inv_swung_min(base, public.fco_inv_spread(s, pct, mn), pct, mn);
end;
$$;

revoke all on function public.fco_inv_spread(double precision, integer, double precision), public.fco_inv_swung_min(bigint, double precision, integer, double precision),
  public.fco_inv_price(integer, integer, timestamptz) from public, anon, authenticated;

commit;
