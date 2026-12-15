begin;

-- SỐ THỨ TỰ SỞ HỮU cho thẻ mùa PXR (PHOENIX RISING, id 4855–4885) như EL / MY (người dùng 2026-12-15: "Làm số thứ tự cho mùa PXR giống vậy").
-- Dãy số riêng từng cầu thủ, cùng cơ chế 202611220010_fco_el_serial.sql / 202612070005_fco_my_serial.sql: fco_inv_new_card cấp số cho mọi player_id
-- có trong fco_serial_players (acc phụ không nhận số), số đi theo thẻ khi nâng cấp / treo bán / chuyển nhượng.
-- Đánh số bù thẻ PXR đang có (kho, lệnh bán đang treo, thẻ chờ nhận ở chợ) theo thời điểm nhận thẻ; acc phụ không đánh số bù. Chạy lại được.
-- Chạy SAU 202612150004_fco_season_pxr.sql.

insert into public.fco_serial_players (player_id) select g from generate_series(4855, 4885) g on conflict do nothing;

create temp table _pxr_cards on commit drop as
  select 's'::text as src, s.user_id::text as owner, c->>'uid' as uid, (c->>'playerId')::integer as pid, coalesce((c->>'received')::double precision, 0) as rcv
    from public.fco_game_saves s, jsonb_array_elements(case when jsonb_typeof(s.data->'cards') = 'array' then s.data->'cards' else '[]'::jsonb end) c
    where jsonb_typeof(c) = 'object' and not (c ? 'serial') and (c->>'playerId')::integer between 4855 and 4885 and not public.fco_is_sub(s.user_id)
  union all
  select 'o', o.id::text, o.card->>'uid', (o.card->>'playerId')::integer, coalesce((o.card->>'received')::double precision, 0)
    from public.fco_mkt_orders o
    where o.status = 'open' and jsonb_typeof(o.card) = 'object' and not (o.card ? 'serial') and (o.card->>'playerId')::integer between 4855 and 4885
  union all
  select 'd', d.id::text, d.card->>'uid', (d.card->>'playerId')::integer, coalesce((d.card->>'received')::double precision, 0)
    from public.fco_mkt_deliveries d
    where d.claimed_at is null and jsonb_typeof(d.card) = 'object' and not (d.card ? 'serial') and (d.card->>'playerId')::integer between 4855 and 4885;
create temp table _pxr_num on commit drop as
  select e.*, coalesce((select last from public.fco_card_serials c where c.player_id = e.pid), 0)
              + row_number() over (partition by e.pid order by e.rcv, e.uid)::integer as serial
  from _pxr_cards e;
update public.fco_game_saves s set revision = revision + 1, updated_at = now(), data = jsonb_set(s.data, '{cards}', (
    select coalesce(jsonb_agg(case when n.serial is not null then c || jsonb_build_object('serial', n.serial) else c end order by o), '[]'::jsonb)
    from jsonb_array_elements(s.data->'cards') with ordinality x(c, o)
    left join _pxr_num n on n.src = 's' and n.owner = s.user_id::text and n.uid = c->>'uid'))
  where s.user_id::text in (select owner from _pxr_num where src = 's');
update public.fco_mkt_orders o set card = o.card || jsonb_build_object('serial', n.serial) from _pxr_num n where n.src = 'o' and n.owner = o.id::text;
update public.fco_mkt_deliveries d set card = d.card || jsonb_build_object('serial', n.serial) from _pxr_num n where n.src = 'd' and n.owner = d.id::text;
insert into public.fco_card_serials (player_id, last) select pid, max(serial) from _pxr_num group by pid
on conflict (player_id) do update set last = greatest(public.fco_card_serials.last, excluded.last);
do $$ begin raise notice 'Đã đánh số % thẻ PXR đang có.', (select count(*) from _pxr_num); end $$;

commit;
