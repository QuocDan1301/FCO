-- SỔ SƯU TẦM · tăng quà đủ bộ (người dùng 2026-12-30): mỗi chủ đề thường 5.000 → 10.000 FC, chủ đề bí mật 50.000 → 70.000 FC.
-- Chạy sau 202612300005_fco_album_catalog.sql (chạy lại 0005 thì phải chạy lại file này). Chạy lại được.
-- Mỗi người vẫn nhận mỗi chủ đề một lần; ai đã nhận mức cũ thì không được nhận bù.
update public.fco_album_pages set reward = case when secret then '[{"fc":70000}]'::jsonb else '[{"fc":10000}]'::jsonb end where active;
