begin;

-- SỐ THỨ TỰ SỞ HỮU cho thẻ mùa MY (MYTHIC, id 4685–4784) giống mùa EL (người dùng 2026-12-07: "Mùa thẻ MY có đánh số như mùa EL").
-- Dãy số riêng từng cầu thủ: thẻ Buffon MY mở ra đầu tiên là #1, thẻ thứ hai #2… Dùng chung cơ chế của 202611220010_fco_el_serial.sql:
-- fco_inv_new_card cấp số cho mọi player_id có trong fco_serial_players (acc phụ không nhận số — 202612050001_fco_el_serial_skip_sub.sql),
-- số đi theo thẻ khi nâng cấp / treo bán / chuyển nhượng.
-- Đánh số bù thẻ MY đang có (kho người chơi, lệnh bán đang treo, thẻ chờ nhận ở chợ) theo thời điểm nhận thẻ (received), bằng nhau thì theo mã
-- thẻ; thẻ trong kho acc phụ KHÔNG đánh số bù (như thẻ mới của acc phụ). Chỉ đụng thẻ MY chưa có số — thẻ EL không đổi. Chạy lại được.
-- Chạy SAU 202612060002_fco_season_my_2.sql và 202612070004_fco_topup_count_today.sql.

insert into public.fco_serial_players (player_id) select g from generate_series(4685, 4784) g on conflict do nothing;

create temp table _my_cards on commit drop as
  select 's'::text as src, s.user_id::text as owner, c->>'uid' as uid, (c->>'playerId')::integer as pid, coalesce((c->>'received')::double precision, 0) as rcv
    from public.fco_game_saves s, jsonb_array_elements(case when jsonb_typeof(s.data->'cards') = 'array' then s.data->'cards' else '[]'::jsonb end) c
    where jsonb_typeof(c) = 'object' and not (c ? 'serial') and (c->>'playerId')::integer between 4685 and 4784 and not public.fco_is_sub(s.user_id)
  union all
  select 'o', o.id::text, o.card->>'uid', (o.card->>'playerId')::integer, coalesce((o.card->>'received')::double precision, 0)
    from public.fco_mkt_orders o
    where o.status = 'open' and jsonb_typeof(o.card) = 'object' and not (o.card ? 'serial') and (o.card->>'playerId')::integer between 4685 and 4784
  union all
  select 'd', d.id::text, d.card->>'uid', (d.card->>'playerId')::integer, coalesce((d.card->>'received')::double precision, 0)
    from public.fco_mkt_deliveries d
    where d.claimed_at is null and jsonb_typeof(d.card) = 'object' and not (d.card ? 'serial') and (d.card->>'playerId')::integer between 4685 and 4784;
create temp table _my_num on commit drop as
  select e.*, coalesce((select last from public.fco_card_serials c where c.player_id = e.pid), 0)
              + row_number() over (partition by e.pid order by e.rcv, e.uid)::integer as serial
  from _my_cards e;
update public.fco_game_saves s set revision = revision + 1, updated_at = now(), data = jsonb_set(s.data, '{cards}', (
    select coalesce(jsonb_agg(case when n.serial is not null then c || jsonb_build_object('serial', n.serial) else c end order by o), '[]'::jsonb)
    from jsonb_array_elements(s.data->'cards') with ordinality x(c, o)
    left join _my_num n on n.src = 's' and n.owner = s.user_id::text and n.uid = c->>'uid'))
  where s.user_id::text in (select owner from _my_num where src = 's');
update public.fco_mkt_orders o set card = o.card || jsonb_build_object('serial', n.serial) from _my_num n where n.src = 'o' and n.owner = o.id::text;
update public.fco_mkt_deliveries d set card = d.card || jsonb_build_object('serial', n.serial) from _my_num n where n.src = 'd' and n.owner = d.id::text;
insert into public.fco_card_serials (player_id, last) select pid, max(serial) from _my_num group by pid
on conflict (player_id) do update set last = greatest(public.fco_card_serials.last, excluded.last);
do $$ begin raise notice 'Đã đánh số % thẻ MY đang có.', (select count(*) from _my_num); end $$;

commit;
