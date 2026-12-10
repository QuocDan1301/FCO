-- Mùa DB (DRAGON BALL) hệ thống KHÔNG BÁN (người dùng nhắc lại 2026-12-10): đặt lại dòng chặn 'DB' 4785–4833 trong fco_mkt_no_system
-- (đã có ở 202612090001_fco_season_db.sql — file này để chắc chắn máy chủ thật có dòng đó; chạy bao nhiêu lần cũng được, không đụng gì khác).
-- Hiệu lực: TTCN không còn dòng "Hệ thống" cho thẻ DB (fco_mkt_sys_offer trả null), mua từ hệ thống báo FCO_NO_SYSTEM_SALE.
-- Người chơi vẫn treo bán / đặt mua với nhau như MY / NARUTO / ML. Thêm thẻ DB mới thì nâng last_id bằng migration MỚI.
-- Kiểm tra sau khi chạy:  select * from public.fco_mkt_no_system order by first_id;   (phải có DB 4785 4833)
--                         select public.fco_mkt_sys_offer(4785, 1);                    (phải ra null)
begin;

insert into public.fco_mkt_no_system (label, first_id, last_id) values ('DB', 4785, 4833)
  on conflict (label) do update set first_id = excluded.first_id, last_id = excluded.last_id;

commit;