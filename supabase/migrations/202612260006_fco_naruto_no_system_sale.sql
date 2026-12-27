-- Mùa NARUTO (id 4346–4386): hệ thống KHÔNG BÁN ở bất kỳ cấp nào (người dùng 2026-12-26: "Mùa naruto hệ thống cũng ko bán các cầu thủ như các
-- mùa khác"), như EL / TSUBASA / TKL / ML / MY / DB / PXR / BLUE LOCK. Đặt lại dòng chặn 'NARUTO' đã xoá ở 202612120003_fco_naruto_system_sale.sql.
-- Hiệu lực ngay, không cần Đồng bộ dữ liệu: TTCN không còn dòng "Hệ thống" cho thẻ NARUTO (fco_mkt_sys_offer trả null), mua từ hệ thống báo
-- FCO_NO_SYSTEM_SALE. Người chơi vẫn treo bán / đặt mua với nhau và bán lại cho hệ thống như trước; thẻ đang có và gói NARUTO không đổi.
-- Ngoại lệ "OVR +1 ≥ 133 bán tới +13" trong fco_mkt_sys_offer (202612220003) giữ nguyên nhưng không còn tác dụng khi dòng này còn.
-- Đừng chạy lại 202612120003 sau file này (sẽ mở bán lại). Chạy lại được.
-- Kiểm tra sau khi chạy:  select public.fco_mkt_sys_offer(4363, 1), public.fco_mkt_sys_offer(4363, 13);   (cả hai phải rỗng)
begin;

insert into public.fco_mkt_no_system (label, first_id, last_id) values ('NARUTO', 4346, 4386)
  on conflict (label) do update set first_id = excluded.first_id, last_id = excluded.last_id;

commit;
