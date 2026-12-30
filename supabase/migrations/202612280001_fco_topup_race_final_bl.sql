-- QUÀ TOP ĐẶC HUẤN · CHẶNG TỔNG KẾT đổi sang gói BLUE LOCK (người dùng 2026-12-28). Mỗi hạng 1 gói, thay hẳn 3 gói cũ (MY + IP + TSUBASA):
--   Top  1: BL chỉ định 5 (+8)
--   Top  2: BL chỉ định 7 (+8)
--   Top  3: BL chỉ định 10 (+8)
--   Top  4: BL chỉ định 12 (+8)
--   Top  5: BL chỉ định 15 (+8)
--   Top  6: BL chỉ định 17 (+8)
--   Top  7: BL chỉ định 20 (+8)
--   Top  8: BL chỉ định 22 (+8)
--   Top  9: BL chỉ định 25 (+8)
--   Top 10: BL chỉ định 27 (+8)
--   · Gói chỉ định N: người chơi tự chọn 1 trong N cầu thủ BL giá cao nhất, thẻ +8.
--   · Chỉ thay chặng 3. Quà chặng 1, chặng 2, điểm và thứ hạng KHÔNG đổi. Hạng 11 trở xuống không có quà như cũ.
--   · Bảng quà dùng cho chặng Tổng kết của mọi tháng cho tới khi thay bằng migration khác.
-- Chạy SAU khi đưa bản game mới lên và Đồng bộ dữ liệu (máy chủ phải có đủ 10 gói tdhm-bl-*), và TRƯỚC 0h 01/01/2027 (lúc chặng Tổng kết tháng 12
-- kết thúc và quà tự trao). Chặng đã trao rồi thì không trao lại. Chạy lại được. Sau file này đừng chạy lại 202612060004 (đưa quà cũ về).
begin;

do $$
declare missing text;
begin
  if to_regclass('public.fco_topup_stage_rewards') is null then
    raise exception 'Chưa chạy 202612020001_fco_topup_race_monthly.sql — chạy file đó trước rồi chạy lại file này.';
  end if;
  select string_agg(x.id, ', ') into missing from unnest(array['tdhm-bl-c5-8', 'tdhm-bl-c7-8', 'tdhm-bl-c10-8', 'tdhm-bl-c12-8', 'tdhm-bl-c15-8', 'tdhm-bl-c17-8', 'tdhm-bl-c20-8', 'tdhm-bl-c22-8', 'tdhm-bl-c25-8', 'tdhm-bl-c27-8']) x(id)
    where not exists (select 1 from public.fco_cat_packs c where c.id = x.id);
  if missing is not null then
    raise exception 'Máy chủ chưa có gói: %. Đưa bản game mới lên → Quản trị → Đồng bộ dữ liệu, rồi chạy lại file này.', missing;
  end if;
end $$;

delete from public.fco_topup_stage_rewards where stage = 3;
insert into public.fco_topup_stage_rewards (stage, rank_from, rank_to, rewards, note) values
  (3, 1, 1, '[{"pack":"tdhm-bl-c5-8","count":1}]', ''),
  (3, 2, 2, '[{"pack":"tdhm-bl-c7-8","count":1}]', ''),
  (3, 3, 3, '[{"pack":"tdhm-bl-c10-8","count":1}]', ''),
  (3, 4, 4, '[{"pack":"tdhm-bl-c12-8","count":1}]', ''),
  (3, 5, 5, '[{"pack":"tdhm-bl-c15-8","count":1}]', ''),
  (3, 6, 6, '[{"pack":"tdhm-bl-c17-8","count":1}]', ''),
  (3, 7, 7, '[{"pack":"tdhm-bl-c20-8","count":1}]', ''),
  (3, 8, 8, '[{"pack":"tdhm-bl-c22-8","count":1}]', ''),
  (3, 9, 9, '[{"pack":"tdhm-bl-c25-8","count":1}]', ''),
  (3, 10, 10, '[{"pack":"tdhm-bl-c27-8","count":1}]', '');

commit;

-- Kết quả (chỉ đọc): 10 dòng, và cột cuối phải là "chưa trao".
select w.rank_from as "Hạng", c.name as "Quà",
  case when exists (select 1 from public.fco_topup_stage_settled d where d.stage_key = '202612-3') then 'ĐÃ TRAO quà tháng 12' else 'chưa trao' end as "Tháng 12"
  from public.fco_topup_stage_rewards w left join public.fco_cat_packs c on c.id = w.rewards->0->>'pack' where w.stage = 3 order by w.rank_from;
