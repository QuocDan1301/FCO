-- SỔ SƯU TẦM · giảm tỉ lệ ra lá Secret (người dùng 2026-12-30): 0,04 → 0,02 % mỗi lá, trung bình 500 pack được 1 lá.
--   Lá 1–9: Common 61,18 · Uncommon 25 · Rare 10 · Epic 3 · Legendary 0,8 · Secret 0,02 (%).
--   Lá 10:  Rare 83,98 · Epic 13 · Legendary 3 · Secret 0,02 (%).
-- THAY cho 202612300007_fco_album_odds.sql: chỉ cần chạy file này; sau đó không chạy lại 0007.
-- Chạy sau 202612270013_fco_album_secret.sql (chạy lại 0013 thì phải chạy lại file này). Chạy lại được. Không đụng lá, pack người chơi đang có.
update public.fco_album_config set rules = rules || '{"odds": [61.18, 25, 10, 3, 0.8, 0.02], "lastOdds": [0, 0, 83.98, 13, 3, 0.02]}' where id = 1;
