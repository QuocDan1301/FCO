-- QUÀ TOP ĐẶC HUẤN · CHẶNG TỔNG KẾT (người dùng 2026-12-30): chỉ thay gói MY bằng gói BLUE LOCK, gói IP và TSUBASA giữ nguyên. Mỗi hạng 3 gói:
--   Top  1: BL chỉ định 5 (+8) · IP chỉ định 5 (+9) · TSUBASA chỉ định 5 (+12)
--   Top  2: BL chỉ định 7 (+8) · IP chỉ định 7 (+9) · TSUBASA chỉ định 7 (+12)
--   Top  3: BL chỉ định 10 (+8) · IP chỉ định 10 (+9) · TSUBASA chỉ định 10 (+12)
--   Top  4: BL chỉ định 12 (+8) · IP chỉ định 15 (+9) · TSUBASA chỉ định 15 (+12)
--   Top  5: BL chỉ định 15 (+8) · IP chỉ định 5 (+8) · TSUBASA chỉ định 5 (+11)
--   Top  6: BL chỉ định 17 (+8) · IP chỉ định 10 (+8) · TSUBASA chỉ định 10 (+11)
--   Top  7: BL chỉ định 20 (+8) · IP chỉ định 15 (+8) · TSUBASA chỉ định 15 (+11)
--   Top  8: BL chỉ định 22 (+8) · IP chỉ định 5 (+7) · TSUBASA chỉ định 5 (+10)
--   Top  9: BL chỉ định 25 (+8) · IP chỉ định 10 (+7) · TSUBASA chỉ định 10 (+10)
--   Top 10: BL chỉ định 27 (+8) · IP chỉ định 15 (+7) · TSUBASA chỉ định 15 (+10)
--   · Chỉ thay chặng 3. Quà chặng 1, chặng 2, điểm và thứ hạng KHÔNG đổi. Hạng 11 trở xuống không có quà như cũ.
--   · Bảng quà dùng cho chặng Tổng kết của mọi tháng cho tới khi thay bằng migration khác.
-- THAY cho 202612280001_fco_topup_race_final_bl.sql (file đó bỏ mất gói IP + TSUBASA): chỉ cần chạy file này, đã lỡ chạy file kia thì chạy tiếp file này.
-- Chạy SAU khi Đồng bộ dữ liệu bản game mới, và TRƯỚC 0h 01/01/2027 (lúc chặng Tổng kết tháng 12 kết thúc và quà tự trao). Chặng đã trao rồi thì
-- không trao lại. Chạy lại được. Sau file này đừng chạy lại 202612060004 và 202612280001.
begin;

do $$
declare missing text;
begin
  if to_regclass('public.fco_topup_stage_rewards') is null then
    raise exception 'Chưa chạy 202612020001_fco_topup_race_monthly.sql — chạy file đó trước rồi chạy lại file này.';
  end if;
  select string_agg(x.id, ', ') into missing from unnest(array['tdhm-bl-c5-8', 'tdhm-ip-c5-9', 'tdhm-tsu-c5-12', 'tdhm-bl-c7-8', 'tdhm-ip-c7-9', 'tdhm-tsu-c7-12', 'tdhm-bl-c10-8', 'tdhm-ip-c10-9', 'tdhm-tsu-c10-12', 'tdhm-bl-c12-8', 'tdhm-ip-c15-9', 'tdhm-tsu-c15-12', 'tdhm-bl-c15-8', 'tdhm-ip-c5-8', 'tdhm-tsu-c5-11', 'tdhm-bl-c17-8', 'tdhm-ip-c10-8', 'tdhm-tsu-c10-11', 'tdhm-bl-c20-8', 'tdhm-ip-c15-8', 'tdhm-tsu-c15-11', 'tdhm-bl-c22-8', 'tdhm-ip-c5-7', 'tdhm-tsu-c5-10', 'tdhm-bl-c25-8', 'tdhm-ip-c10-7', 'tdhm-tsu-c10-10', 'tdhm-bl-c27-8', 'tdhm-ip-c15-7', 'tdhm-tsu-c15-10']) x(id)
    where not exists (select 1 from public.fco_cat_packs c where c.id = x.id);
  if missing is not null then
    raise exception 'Máy chủ chưa có gói: %. Vào Quản trị → Đồng bộ dữ liệu, rồi chạy lại file này.', missing;
  end if;
end $$;

delete from public.fco_topup_stage_rewards where stage = 3;
insert into public.fco_topup_stage_rewards (stage, rank_from, rank_to, rewards, note) values
  (3, 1, 1, '[{"pack":"tdhm-bl-c5-8","count":1},{"pack":"tdhm-ip-c5-9","count":1},{"pack":"tdhm-tsu-c5-12","count":1}]', ''),
  (3, 2, 2, '[{"pack":"tdhm-bl-c7-8","count":1},{"pack":"tdhm-ip-c7-9","count":1},{"pack":"tdhm-tsu-c7-12","count":1}]', ''),
  (3, 3, 3, '[{"pack":"tdhm-bl-c10-8","count":1},{"pack":"tdhm-ip-c10-9","count":1},{"pack":"tdhm-tsu-c10-12","count":1}]', ''),
  (3, 4, 4, '[{"pack":"tdhm-bl-c12-8","count":1},{"pack":"tdhm-ip-c15-9","count":1},{"pack":"tdhm-tsu-c15-12","count":1}]', ''),
  (3, 5, 5, '[{"pack":"tdhm-bl-c15-8","count":1},{"pack":"tdhm-ip-c5-8","count":1},{"pack":"tdhm-tsu-c5-11","count":1}]', ''),
  (3, 6, 6, '[{"pack":"tdhm-bl-c17-8","count":1},{"pack":"tdhm-ip-c10-8","count":1},{"pack":"tdhm-tsu-c10-11","count":1}]', ''),
  (3, 7, 7, '[{"pack":"tdhm-bl-c20-8","count":1},{"pack":"tdhm-ip-c15-8","count":1},{"pack":"tdhm-tsu-c15-11","count":1}]', ''),
  (3, 8, 8, '[{"pack":"tdhm-bl-c22-8","count":1},{"pack":"tdhm-ip-c5-7","count":1},{"pack":"tdhm-tsu-c5-10","count":1}]', ''),
  (3, 9, 9, '[{"pack":"tdhm-bl-c25-8","count":1},{"pack":"tdhm-ip-c10-7","count":1},{"pack":"tdhm-tsu-c10-10","count":1}]', ''),
  (3, 10, 10, '[{"pack":"tdhm-bl-c27-8","count":1},{"pack":"tdhm-ip-c15-7","count":1},{"pack":"tdhm-tsu-c15-10","count":1}]', '');

commit;

-- Kết quả (chỉ đọc): 10 dòng, mỗi dòng 3 gói, và cột cuối phải là "chưa trao".
select w.rank_from as "Hạng",
  (select string_agg(coalesce(c.name, r.x->>'pack'), ' · ' order by r.n) from jsonb_array_elements(w.rewards) with ordinality r(x, n) left join public.fco_cat_packs c on c.id = r.x->>'pack') as "Quà",
  case when exists (select 1 from public.fco_topup_stage_settled d where d.stage_key = '202612-3') then 'ĐÃ TRAO quà tháng 12' else 'chưa trao' end as "Tháng 12"
  from public.fco_topup_stage_rewards w where w.stage = 3 order by w.rank_from;
