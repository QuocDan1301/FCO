begin;

-- TOP ĐẶC HUẤN: CHẶNG TỔNG KẾT TÍNH TỔNG CẢ 3 CHẶNG (người dùng 2026-12-06: "chặng tổng kết là tính tổng cả 3 chặng").
--   · Chặng 1 Khởi động (ngày 1–10) và chặng 2 Tăng tốc (11–21): giữ nguyên, điểm chỉ tính trong khung chặng.
--   · Chặng 3 Tổng kết: vẫn diễn ra 22 → hết tháng (chặng đang chạy, đếm ngược, lúc trao quà không đổi), nhưng điểm xếp hạng = điểm từ 0h ngày 1
--     tới hết tháng (cộng dồn cả 3 chặng). Ngưỡng điểm, top, quà theo hạng như cũ (bảng quà chặng 3 của 202612060004_fco_topup_race_t12_rewards.sql).
--   · fco_topup_top trả thêm stage.countFrom (mốc bắt đầu tính điểm, ms) để game ghi "tính điểm cả tháng".
-- Vá fco_topup_top / fco_topup_stage_settle của 202612020001_fco_topup_race_monthly.sql bằng pg_get_functiondef (chỉ đổi mốc bắt đầu tính điểm).
-- Chạy sau 202612020001_fco_topup_race_monthly.sql (và trước khi chặng Tổng kết tháng 12 kết thúc, 0h 01/01/2027). Chạy lại được.

-- Mốc bắt đầu tính điểm của chặng: chặng 3 = 0h ngày 1 của tháng (giờ VN), chặng khác = lúc chặng bắt đầu.
create or replace function public.fco_topup_stage_count_from(p_starts timestamptz, p_idx integer) returns timestamptz
language sql immutable set search_path = '' as $$
  select case when p_idx = 3 then date_trunc('month', p_starts at time zone 'Asia/Ho_Chi_Minh') at time zone 'Asia/Ho_Chi_Minh' else p_starts end
$$;
revoke all on function public.fco_topup_stage_count_from(timestamptz, integer) from public, anon, authenticated;

do $$
declare def text; n integer;
  old_rows constant text := 'public.fco_topup_race_rows_in(st.starts_at, st.ends_at)';
  new_rows constant text := 'public.fco_topup_race_rows_in(public.fco_topup_stage_count_from(st.starts_at, st.idx), st.ends_at)';
  old_amt constant text := 'public.fco_topup_race_amounts_in(st.starts_at, st.ends_at)';
  new_amt constant text := 'public.fco_topup_race_amounts_in(public.fco_topup_stage_count_from(st.starts_at, st.idx), st.ends_at)';
  old_stage constant text := '''stage'', jsonb_build_object(''index'', st.idx, ''name'', st.name, ''key'', st.stage_key),';
  new_stage constant text := '''stage'', jsonb_build_object(''index'', st.idx, ''name'', st.name, ''key'', st.stage_key, ''countFrom'', (extract(epoch from public.fco_topup_stage_count_from(st.starts_at, st.idx)) * 1000)::bigint),';
begin
  def := pg_get_functiondef('public.fco_topup_stage_settle()'::regprocedure);
  if position(new_rows in def) = 0 then
    if position(old_rows in def) = 0 then raise exception 'fco_topup_stage_settle: không tìm thấy chỗ tính bảng chặng để vá'; end if;
    execute replace(def, old_rows, new_rows);
  end if;
  def := pg_get_functiondef('public.fco_topup_top(integer)'::regprocedure);
  if position(new_rows in def) = 0 then
    n := (length(def) - length(replace(def, old_rows, ''))) / length(old_rows);
    if n <> 2 or position(old_amt in def) = 0 or position(old_stage in def) = 0 then raise exception 'fco_topup_top: không khớp bản 202612020001 để vá (% chỗ)', n; end if;
    execute replace(replace(replace(def, old_rows, new_rows), old_amt, new_amt), old_stage, new_stage);
  end if;
end;
$$;

-- Kiểm tra: mốc tính điểm 3 chặng tháng này.
select s.idx, s.name, public.fco_topup_stage_count_from(s.starts_at, s.idx) at time zone 'Asia/Ho_Chi_Minh' as tinh_diem_tu, s.ends_at at time zone 'Asia/Ho_Chi_Minh' as ket_thuc
from generate_series(1, 3) i(idx) cross join lateral public.fco_topup_stage(now(), i.idx) s;

commit;
