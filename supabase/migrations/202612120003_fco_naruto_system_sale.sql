begin;

-- Mùa NARUTO: MỞ LẠI hệ thống bán (người dùng 2026-12-12: "Mở mùa Naruto hệ thống bán").
-- Bỏ dòng chặn 'NARUTO' (id 4346–4386) khỏi fco_mkt_no_system (đặt ở 202611250003_fco_naruto_no_system_sale.sql, nâng last_id ở
-- 202611250005_fco_naruto_real_madrid.sql) → thẻ NARUTO bán như mùa thường: TTCN có dòng hệ thống +1 (không giới hạn), cấp +2…+13 hệ thống
-- treo bán theo nhóm giá của thẻ; mua +1 từ hệ thống không còn báo FCO_NO_SYSTEM_SALE. Mùa khác (EL, TSUBASA, TKL, ML, MY, DB, ITM2) giữ nguyên.
-- Game: bỏ 'naruto' khỏi NO_SYSTEM_SALE_TIERS (src/market.ts). Chạy lại được.

delete from public.fco_mkt_no_system where label = 'NARUTO';

commit;