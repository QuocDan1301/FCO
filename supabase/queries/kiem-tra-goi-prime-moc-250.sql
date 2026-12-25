-- CHỈ ĐỌC, không sửa gì. Tra gói PRIME 107+ (+8~+9) (tdm-250-1, quà mốc 250 điểm sự kiện Thăng cấp đỉnh cao) của một tài khoản:
-- máy chủ đã trao mấy gói, đã mở mấy gói, còn mấy gói trong kho. Tra tài khoản khác: đổi Gmail ở dòng dưới.
with cfg as (select 'dinhb5433@gmail.com'::text as gmail, 'tdm-250-1'::text as pack),
u as (select a.id, c.pack from cfg c join auth.users a on lower(a.email) = lower(c.gmail)),
g as (select u.id, u.pack, s.data, s.updated_at from u join public.fco_game_saves s on s.user_id = u.id),
-- Mọi lần nhận quà mốc có gói này.
claims as (
  select l.at, (r->>'count')::bigint as n, l.data from u join public.fco_tcdc_log l on l.user_id = u.id and l.kind = 'accum'
    cross join lateral jsonb_array_elements(case when jsonb_typeof(l.data->'rewards') = 'array' then l.data->'rewards' else '[]'::jsonb end) r
   where r->>'pack' = u.pack),
-- Mọi lần chọn quà ở mốc 250 (kể cả chọn gói khác).
ms as (
  select l.at, l.data from u join public.fco_tcdc_log l on l.user_id = u.id and l.kind = 'accum' where l.data->>'points' = '250'),
-- Mọi lần mở có chọn gói này; thẻ PRIME +8 / +9 ra trong lần đó.
opens as (
  select o.id, o.at, o.requested, cardinality(o.packs) as kinds, jsonb_array_length(o.cards) as total, x.prime, x.names
    from u join public.fco_pack_openings o on o.user_id = u.id and u.pack = any(o.packs)
    cross join lateral (
      select count(*) as prime, string_agg(p.name || ' +' || (c->>'level'), ', ') as names
        from jsonb_array_elements(o.cards) c join public.fco_cat_packs k on k.id = u.pack
        join public.fco_cat_players p on p.id = (c->>'playerId')::integer
       where (c->>'playerId')::integer = any(k.players) and (c->>'level')::integer in (8, 9)) x),
sums as (
  select (select count(*) from u) as found, coalesce((select sum(n) from claims), 0) as got,
    coalesce((select sum(prime) from opens), 0) as opened,
    coalesce((select case when jsonb_typeof(g.data->'unopened'->g.pack) = 'number' then (g.data->'unopened'->>g.pack)::bigint end from g), 0) as stock)
select "Mục", "Lúc (giờ VN)", "Nội dung" from (
  select 0 as o, null::timestamptz as t, '► KẾT LUẬN' as "Mục", null::text as "Lúc (giờ VN)",
    case when found = 0 then 'Không có tài khoản Gmail này.'
         when got = 0 then 'Máy chủ chưa từng trao gói PRIME +8~+9 ở mốc 250 cho tài khoản này (xem các dòng "Chọn quà mốc 250").'
         when stock + opened >= got then 'ĐỦ: trao ' || got || ' gói, đã mở ra khoảng ' || opened || ' thẻ, còn ' || stock || ' gói trong kho.'
         else 'THIẾU ' || (got - stock - opened) || ' gói: trao ' || got || ', đã mở ra ' || opened || ' thẻ, còn ' || stock || ' gói trong kho.' end as "Nội dung" from sums
  union all select 1, null, 'Sự kiện', null, 'Điểm ' || p.points || ' · đã nhận mốc 250: ' || coalesce(p.ms->>'250', '0') || ' lần' from u join public.fco_tcdc_players p on p.user_id = u.id
  union all select 2, null, 'Bản lưu', to_char(g.updated_at at time zone 'Asia/Ho_Chi_Minh', 'DD/MM HH24:MI:SS'),
    'Thẻ: ' || jsonb_array_length(case when jsonb_typeof(g.data->'cards') = 'array' then g.data->'cards' else '[]'::jsonb end) || ' · gói PRIME +8~+9 còn: ' || sums.stock from g, sums
  union all select 3, at, 'Chọn quà mốc 250', to_char(at at time zone 'Asia/Ho_Chi_Minh', 'DD/MM HH24:MI:SS'), (data->'rewards')::text from ms
  union all select 4, at, 'Mở gói', to_char(at at time zone 'Asia/Ho_Chi_Minh', 'DD/MM HH24:MI:SS'),
    case when requested is null then 'Mở tất cả ' || kinds || ' loại gói đã chọn' else 'Mở ' || requested || ' gói này' end || ' · ra ' || total || ' thẻ, trong đó PRIME +8/+9: ' || prime || coalesce(' (' || left(names, 600) || ')', '') from opens
  union all select 5, to_timestamp((h->>'time')::double precision / 1000), 'Lịch sử trong game', to_char(to_timestamp((h->>'time')::double precision / 1000) at time zone 'Asia/Ho_Chi_Minh', 'DD/MM HH24:MI:SS'),
    concat_ws(' · ', h->>'title', h->>'detail')
    from g cross join lateral jsonb_array_elements(case when jsonb_typeof(g.data->'history') = 'array' then g.data->'history' else '[]'::jsonb end) h
   where concat_ws(' ', h->>'title', h->>'detail') ilike '%PRIME 107%' or h->>'title' ilike '%mốc 250 điểm%'
) z order by o, t desc nulls first;
