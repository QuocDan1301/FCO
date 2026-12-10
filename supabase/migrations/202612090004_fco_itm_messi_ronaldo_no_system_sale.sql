begin;

-- ICON TM L. Messi (4834) / Cristiano Ronaldo (4835): hệ thống KHÔNG BÁN ở bất kỳ cấp nào (người dùng 2026-12-09: "thẻ messi và ronaldo mùa ITM hệ thống ko bán"),
-- như EL / NARUTO / ML / MY / DB (fco_mkt_no_system): không có dòng hệ thống ở TTCN, mua từ hệ thống báo FCO_NO_SYSTEM_SALE.
-- Chỉ 2 thẻ này; các thẻ ICON TM khác hệ thống vẫn bán như cũ. Người chơi vẫn treo bán / đặt mua với nhau và bán cho hệ thống như mọi thẻ.
-- Chạy sau 202612090003_fco_itm_messi_ronaldo.sql. Chạy lại được.

insert into public.fco_mkt_no_system (label, first_id, last_id) values ('ITM2', 4834, 4835)
  on conflict (label) do update set first_id = excluded.first_id, last_id = excluded.last_id;

commit;
