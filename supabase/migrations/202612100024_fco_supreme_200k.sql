-- Hạ mốc nạp lên hạng SUPREME từ 500.000 xuống 200.000 FC (người dùng 2026-12-10: "Giảm số FC nạp để nhận đặc quyền Supreme xuống 200K fc").
--   · Cách tính giữ nguyên như 202612100017_fco_supreme.sql: tổng FC nạp thật (sổ cái lý do 'admin', không tính 'topup_bonus'), vĩnh viễn,
--     chỉ mất khi tổng nạp tụt dưới mốc (admin thu hồi). Royal vẫn ở 100.000 FC.
--   · Tài khoản đã nạp từ 200.000 FC trở lên nhưng chưa tới 500.000 FC: lên Supreme ngay khi chạy file này.
--   Khớp src/market.ts (SUPREME_TOPUP_FC) — tests/supreme.test.ts, supabase/tests/fco-supreme.pglite.mjs.
--   Chạy SAU 202612100023_fco_custom_card_nani.sql. Chạy lại được.
begin;

create or replace function public.fco_supreme_topup_fc() returns bigint language sql immutable set search_path = '' as $$ select 200000::bigint $$;

update public.fco_wallets w set supreme_at = now()
 where w.supreme_at is null and public.fco_topup_fc_total(w.user_id) >= public.fco_supreme_topup_fc();

commit;
