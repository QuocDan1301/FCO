begin;

-- Mùa TKL (THREE KINGDOMS LEGEND, id 4454–4458): hệ thống KHÔNG BÁN ở bất kỳ cấp nào (người dùng 2026-11-26: "mùa TKL hệ thống không bán"),
-- như EL / TSUBASA / NARUTO (fco_mkt_no_system): không có dòng hệ thống ở TTCN, mua từ hệ thống báo FCO_NO_SYSTEM_SALE.
-- Người chơi vẫn treo bán / đặt mua với nhau và bán cho hệ thống như mọi thẻ. Thêm cầu thủ TKL mới thì nâng last_id.
-- Chạy sau 202611260001_fco_season_tkl.sql. Chạy lại được.

insert into public.fco_mkt_no_system (label, first_id, last_id) values ('TKL', 4454, 4458)
  on conflict (label) do update set first_id = excluded.first_id, last_id = excluded.last_id;

commit;
