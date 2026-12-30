-- SỔ SƯU TẦM · giảm nhẹ tỉ lệ lá hiếm trong pack (người dùng 2026-12-30: "giảm tỉ lệ xuống 1 tí").
--   Lá 1–9: Common 59,95 → 61,16 · Uncommon 25 · Rare 10,5 → 10 · Epic 3,5 → 3 · Legendary 1 → 0,8 · Secret 0,05 → 0,04 (%).
--   Lá 10:  Rare 79,95 → 83,96 · Epic 16 → 13 · Legendary 4 → 3 · Secret 0,05 → 0,04 (%).
-- Chạy sau 202612270013_fco_album_secret.sql (chạy lại 0013 thì phải chạy lại file này). Chạy lại được. Không đụng lá, pack người chơi đang có.
update public.fco_album_config set rules = rules || '{"odds": [61.16, 25, 10, 3, 0.8, 0.04], "lastOdds": [0, 0, 83.96, 13, 3, 0.04]}' where id = 1;
