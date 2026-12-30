-- SỔ SƯU TẦM · quà đủ bộ (người dùng 2026-12-30): mỗi chủ đề thường 10.000 FC, chủ đề bí mật 70.000 → 50.000 FC.
-- THAY cho 202612300008_fco_album_rewards_up.sql: chỉ cần chạy file này; sau đó không chạy lại 0008.
-- Chạy sau 202612300005_fco_album_catalog.sql (chạy lại 0005 thì phải chạy lại file này). Chạy lại được.
update public.fco_album_pages set reward = case when secret then '[{"fc":50000}]'::jsonb else '[{"fc":10000}]'::jsonb end where active;
