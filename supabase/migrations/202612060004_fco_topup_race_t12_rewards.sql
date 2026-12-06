begin;

-- QUÀ TOP ĐẶC HUẤN THÁNG 12/2026 THEO CHẶNG, theo dachuanT12_2026.xlsx của người dùng (2026-12-06): 3 chặng × Top 1–10, mỗi hạng 3 gói chỉ định.
--   Chặng 1 · Khởi động:
--     Top  1: DR chỉ định 5 (+13) · WS chỉ định 5 (+13) · IP chỉ định 5 (+8)
--     Top  2: DR chỉ định 7 (+13) · WS chỉ định 7 (+13) · IP chỉ định 7 (+8)
--     Top  3: DR chỉ định 10 (+13) · WS chỉ định 10 (+13) · IP chỉ định 10 (+8)
--     Top  4: DR chỉ định 5 (+11) · WS chỉ định 5 (+11) · IP chỉ định 5 (+7)
--     Top  5: DR chỉ định 7 (+11) · WS chỉ định 7 (+11) · IP chỉ định 7 (+7)
--     Top  6: DR chỉ định 10 (+11) · WS chỉ định 10 (+11) · IP chỉ định 10 (+7)
--     Top  7: DR chỉ định 5 (+10) · WS chỉ định 5 (+10) · IP chỉ định 5 (+6)
--     Top  8: DR chỉ định 7 (+10) · WS chỉ định 7 (+10) · IP chỉ định 7 (+6)
--     Top  9: DR chỉ định 10 (+10) · WS chỉ định 10 (+10) · IP chỉ định 10 (+6)
--     Top 10: DR chỉ định 15 (+10) · WS chỉ định 15 (+10) · IP chỉ định 15 (+6)
--   Chặng 2 · Tăng tốc:
--     Top  1: EL chỉ định 5 (+6) · TSUBASA chỉ định 5 (+12) · PRIME chỉ định 5 (+13)
--     Top  2: EL chỉ định 7 (+6) · TSUBASA chỉ định 7 (+12) · PRIME chỉ định 7 (+13)
--     Top  3: EL chỉ định 10 (+6) · TSUBASA chỉ định 10 (+12) · PRIME chỉ định 10 (+13)
--     Top  4: EL chỉ định 15 (+6) · TSUBASA chỉ định 5 (+11) · PRIME chỉ định 5 (+12)
--     Top  5: EL chỉ định 5 (+5) · TSUBASA chỉ định 7 (+11) · PRIME chỉ định 7 (+12)
--     Top  6: EL chỉ định 10 (+5) · TSUBASA chỉ định 10 (+11) · PRIME chỉ định 10 (+12)
--     Top  7: EL chỉ định 15 (+5) · TSUBASA chỉ định 5 (+10) · PRIME chỉ định 5 (+11)
--     Top  8: EL chỉ định 5 (+4) · TSUBASA chỉ định 7 (+10) · PRIME chỉ định 7 (+11)
--     Top  9: EL chỉ định 5 (+4) · TSUBASA chỉ định 10 (+10) · PRIME chỉ định 10 (+11)
--     Top 10: EL chỉ định 5 (+4) · TSUBASA chỉ định 15 (+10) · PRIME chỉ định 15 (+11)
--   Chặng 3 · Tổng kết:
--     Top  1: MY chỉ định 5 (+5) · IP chỉ định 5 (+9) · TSUBASA chỉ định 5 (+12)
--     Top  2: MY chỉ định 7 (+5) · IP chỉ định 7 (+9) · TSUBASA chỉ định 7 (+12)
--     Top  3: MY chỉ định 10 (+5) · IP chỉ định 10 (+9) · TSUBASA chỉ định 10 (+12)
--     Top  4: MY chỉ định 15 (+5) · IP chỉ định 15 (+9) · TSUBASA chỉ định 15 (+12)
--     Top  5: MY chỉ định 5 (+4) · IP chỉ định 5 (+8) · TSUBASA chỉ định 5 (+11)
--     Top  6: MY chỉ định 10 (+4) · IP chỉ định 10 (+8) · TSUBASA chỉ định 10 (+11)
--     Top  7: MY chỉ định 15 (+4) · IP chỉ định 15 (+8) · TSUBASA chỉ định 15 (+11)
--     Top  8: MY chỉ định 5 (+3) · IP chỉ định 5 (+7) · TSUBASA chỉ định 5 (+10)
--     Top  9: MY chỉ định 10 (+3) · IP chỉ định 10 (+7) · TSUBASA chỉ định 10 (+10)
--     Top 10: MY chỉ định 15 (+3) · IP chỉ định 15 (+7) · TSUBASA chỉ định 15 (+10)
-- 76 gói tdhm-* trong src/packs.json (scripts/topup-race-packs.mts). Điền bảng fco_topup_stage_rewards của 202612020001_fco_topup_race_monthly.sql:
-- bảng quà dùng cho chặng 1 / 2 / 3 của MỌI tháng cho tới khi thay bằng migration khác (tháng sau có bảng quà mới thì thay sau khi chặng Tổng kết
-- tháng trước đã trao xong). Hạng 11 trở xuống không có quà. Chặng đã trao rồi không trao lại.
-- Chạy SAU 202612020001_fco_topup_race_monthly.sql, SAU khi đưa bản game mới lên và admin đã Đồng bộ dữ liệu (máy chủ phải có 76 gói tdhm-*),
-- và TRƯỚC 0h 11/12/2026 (hết chặng Khởi động). Chạy lại được: thay toàn bộ bảng quà theo chặng.

do $$
begin
  if not exists (select 1 from information_schema.tables where table_schema = 'public' and table_name = 'fco_topup_stage_rewards') then
    raise exception 'Chưa chạy 202612020001_fco_topup_race_monthly.sql — chạy file đó trước rồi chạy lại file này.';
  end if;
  if (select count(*) from public.fco_cat_packs where id in ('tdhm-dr-c5-13', 'tdhm-ws-c5-13', 'tdhm-ip-c5-8', 'tdhm-dr-c7-13', 'tdhm-ws-c7-13', 'tdhm-ip-c7-8', 'tdhm-dr-c10-13', 'tdhm-ws-c10-13', 'tdhm-ip-c10-8', 'tdhm-dr-c5-11', 'tdhm-ws-c5-11', 'tdhm-ip-c5-7', 'tdhm-dr-c7-11', 'tdhm-ws-c7-11', 'tdhm-ip-c7-7', 'tdhm-dr-c10-11', 'tdhm-ws-c10-11', 'tdhm-ip-c10-7', 'tdhm-dr-c5-10', 'tdhm-ws-c5-10', 'tdhm-ip-c5-6', 'tdhm-dr-c7-10', 'tdhm-ws-c7-10', 'tdhm-ip-c7-6', 'tdhm-dr-c10-10', 'tdhm-ws-c10-10', 'tdhm-ip-c10-6', 'tdhm-dr-c15-10', 'tdhm-ws-c15-10', 'tdhm-ip-c15-6', 'tdhm-el-c5-6', 'tdhm-tsu-c5-12', 'tdhm-prm-c5-13', 'tdhm-el-c7-6', 'tdhm-tsu-c7-12', 'tdhm-prm-c7-13', 'tdhm-el-c10-6', 'tdhm-tsu-c10-12', 'tdhm-prm-c10-13', 'tdhm-el-c15-6', 'tdhm-tsu-c5-11', 'tdhm-prm-c5-12', 'tdhm-el-c5-5', 'tdhm-tsu-c7-11', 'tdhm-prm-c7-12', 'tdhm-el-c10-5', 'tdhm-tsu-c10-11', 'tdhm-prm-c10-12', 'tdhm-el-c15-5', 'tdhm-tsu-c5-10', 'tdhm-prm-c5-11', 'tdhm-el-c5-4', 'tdhm-tsu-c7-10', 'tdhm-prm-c7-11', 'tdhm-tsu-c10-10', 'tdhm-prm-c10-11', 'tdhm-tsu-c15-10', 'tdhm-prm-c15-11', 'tdhm-my-c5-5', 'tdhm-ip-c5-9', 'tdhm-my-c7-5', 'tdhm-ip-c7-9', 'tdhm-my-c10-5', 'tdhm-ip-c10-9', 'tdhm-my-c15-5', 'tdhm-ip-c15-9', 'tdhm-tsu-c15-12', 'tdhm-my-c5-4', 'tdhm-my-c10-4', 'tdhm-my-c15-4', 'tdhm-ip-c15-8', 'tdhm-tsu-c15-11', 'tdhm-my-c5-3', 'tdhm-my-c10-3', 'tdhm-my-c15-3', 'tdhm-ip-c15-7')) < 76 then
    raise exception 'Chưa có đủ 76 gói tdhm-* trên máy chủ: đưa bản game mới lên → Quản trị FC → Đồng bộ dữ liệu, rồi chạy lại migration này.';
  end if;
end $$;

delete from public.fco_topup_stage_rewards;
insert into public.fco_topup_stage_rewards (stage, rank_from, rank_to, rewards, note) values
  (1, 1, 1, '[{"pack":"tdhm-dr-c5-13","count":1},{"pack":"tdhm-ws-c5-13","count":1},{"pack":"tdhm-ip-c5-8","count":1}]', ''),
  (1, 2, 2, '[{"pack":"tdhm-dr-c7-13","count":1},{"pack":"tdhm-ws-c7-13","count":1},{"pack":"tdhm-ip-c7-8","count":1}]', ''),
  (1, 3, 3, '[{"pack":"tdhm-dr-c10-13","count":1},{"pack":"tdhm-ws-c10-13","count":1},{"pack":"tdhm-ip-c10-8","count":1}]', ''),
  (1, 4, 4, '[{"pack":"tdhm-dr-c5-11","count":1},{"pack":"tdhm-ws-c5-11","count":1},{"pack":"tdhm-ip-c5-7","count":1}]', ''),
  (1, 5, 5, '[{"pack":"tdhm-dr-c7-11","count":1},{"pack":"tdhm-ws-c7-11","count":1},{"pack":"tdhm-ip-c7-7","count":1}]', ''),
  (1, 6, 6, '[{"pack":"tdhm-dr-c10-11","count":1},{"pack":"tdhm-ws-c10-11","count":1},{"pack":"tdhm-ip-c10-7","count":1}]', ''),
  (1, 7, 7, '[{"pack":"tdhm-dr-c5-10","count":1},{"pack":"tdhm-ws-c5-10","count":1},{"pack":"tdhm-ip-c5-6","count":1}]', ''),
  (1, 8, 8, '[{"pack":"tdhm-dr-c7-10","count":1},{"pack":"tdhm-ws-c7-10","count":1},{"pack":"tdhm-ip-c7-6","count":1}]', ''),
  (1, 9, 9, '[{"pack":"tdhm-dr-c10-10","count":1},{"pack":"tdhm-ws-c10-10","count":1},{"pack":"tdhm-ip-c10-6","count":1}]', ''),
  (1, 10, 10, '[{"pack":"tdhm-dr-c15-10","count":1},{"pack":"tdhm-ws-c15-10","count":1},{"pack":"tdhm-ip-c15-6","count":1}]', ''),
  (2, 1, 1, '[{"pack":"tdhm-el-c5-6","count":1},{"pack":"tdhm-tsu-c5-12","count":1},{"pack":"tdhm-prm-c5-13","count":1}]', ''),
  (2, 2, 2, '[{"pack":"tdhm-el-c7-6","count":1},{"pack":"tdhm-tsu-c7-12","count":1},{"pack":"tdhm-prm-c7-13","count":1}]', ''),
  (2, 3, 3, '[{"pack":"tdhm-el-c10-6","count":1},{"pack":"tdhm-tsu-c10-12","count":1},{"pack":"tdhm-prm-c10-13","count":1}]', ''),
  (2, 4, 4, '[{"pack":"tdhm-el-c15-6","count":1},{"pack":"tdhm-tsu-c5-11","count":1},{"pack":"tdhm-prm-c5-12","count":1}]', ''),
  (2, 5, 5, '[{"pack":"tdhm-el-c5-5","count":1},{"pack":"tdhm-tsu-c7-11","count":1},{"pack":"tdhm-prm-c7-12","count":1}]', ''),
  (2, 6, 6, '[{"pack":"tdhm-el-c10-5","count":1},{"pack":"tdhm-tsu-c10-11","count":1},{"pack":"tdhm-prm-c10-12","count":1}]', ''),
  (2, 7, 7, '[{"pack":"tdhm-el-c15-5","count":1},{"pack":"tdhm-tsu-c5-10","count":1},{"pack":"tdhm-prm-c5-11","count":1}]', ''),
  (2, 8, 8, '[{"pack":"tdhm-el-c5-4","count":1},{"pack":"tdhm-tsu-c7-10","count":1},{"pack":"tdhm-prm-c7-11","count":1}]', ''),
  (2, 9, 9, '[{"pack":"tdhm-el-c5-4","count":1},{"pack":"tdhm-tsu-c10-10","count":1},{"pack":"tdhm-prm-c10-11","count":1}]', ''),
  (2, 10, 10, '[{"pack":"tdhm-el-c5-4","count":1},{"pack":"tdhm-tsu-c15-10","count":1},{"pack":"tdhm-prm-c15-11","count":1}]', ''),
  (3, 1, 1, '[{"pack":"tdhm-my-c5-5","count":1},{"pack":"tdhm-ip-c5-9","count":1},{"pack":"tdhm-tsu-c5-12","count":1}]', ''),
  (3, 2, 2, '[{"pack":"tdhm-my-c7-5","count":1},{"pack":"tdhm-ip-c7-9","count":1},{"pack":"tdhm-tsu-c7-12","count":1}]', ''),
  (3, 3, 3, '[{"pack":"tdhm-my-c10-5","count":1},{"pack":"tdhm-ip-c10-9","count":1},{"pack":"tdhm-tsu-c10-12","count":1}]', ''),
  (3, 4, 4, '[{"pack":"tdhm-my-c15-5","count":1},{"pack":"tdhm-ip-c15-9","count":1},{"pack":"tdhm-tsu-c15-12","count":1}]', ''),
  (3, 5, 5, '[{"pack":"tdhm-my-c5-4","count":1},{"pack":"tdhm-ip-c5-8","count":1},{"pack":"tdhm-tsu-c5-11","count":1}]', ''),
  (3, 6, 6, '[{"pack":"tdhm-my-c10-4","count":1},{"pack":"tdhm-ip-c10-8","count":1},{"pack":"tdhm-tsu-c10-11","count":1}]', ''),
  (3, 7, 7, '[{"pack":"tdhm-my-c15-4","count":1},{"pack":"tdhm-ip-c15-8","count":1},{"pack":"tdhm-tsu-c15-11","count":1}]', ''),
  (3, 8, 8, '[{"pack":"tdhm-my-c5-3","count":1},{"pack":"tdhm-ip-c5-7","count":1},{"pack":"tdhm-tsu-c5-10","count":1}]', ''),
  (3, 9, 9, '[{"pack":"tdhm-my-c10-3","count":1},{"pack":"tdhm-ip-c10-7","count":1},{"pack":"tdhm-tsu-c10-10","count":1}]', ''),
  (3, 10, 10, '[{"pack":"tdhm-my-c15-3","count":1},{"pack":"tdhm-ip-c15-7","count":1},{"pack":"tdhm-tsu-c15-10","count":1}]', '');

select stage, rank_from, rank_to, rewards from public.fco_topup_stage_rewards order by stage, rank_from;

commit;
