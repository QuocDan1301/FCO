begin;

-- BXH TOP 30 + QUÀ VÒNG ĐUA GLXH / PENALTY MỚI (người dùng 2026-12-18: "Điều chỉnh quà đua bxh GLXH và bxh đá pen thành top 1 7k fc,
-- top 2 5k fc, top 3 3k fc, mở rộng tất cả các bxh thành top 30, trừ đặc huấn và sự kiện, 1 khung chỉ hiển thị 10 người, có thể cuộn xuống").
--   · Quà mỗi đợt (fco_rank_round.prizes, chung cho GLXH và Penalty): Top 1 / 2 / 3 = 7.000 / 5.000 / 3.000 FC (trước 4.000 / 3.000 / 2.000).
--     Áp từ đợt đang chạy (lúc chốt fco_rank_round_tick đọc prizes của hàng id = 1). Vẫn chỉ Top 1–3 nhận quà.
--   · BXH mở rộng tới Top 30 (trước 10; GLXH trước 20):
--       fco_leaderboard()        — Đập thẻ OVR · Giá trị đội hình · Penalty
--       fco_ranked_state()       — GLXH
--       fco_custom_leaderboard() — Thẻ đặc biệt OVR cao nhất
--       fco_view_lineup()        — cho bấm xem đội hình tới hạng 30 (trước 20).
--     KHÔNG đổi: Top Đặc Huấn và BXH sự kiện (Đập 8 liền tay, Bi Lắc, Đường chuyền siêu sao…).
--   · Vá thân hàm ĐANG CHẠY trên máy chủ (pg_get_functiondef + regex chịu xuống dòng CRLF / khoảng trắng) thay vì chép lại cả hàm,
--     để không đè các bản vá khác. Chỉ đổi số trong "limit N) t)" của danh sách top (lịch sử trận GLXH "limit 10) m)" giữ nguyên);
--     số chỗ đổi không đúng như mong đợi thì báo lỗi và huỷ cả file (không đổi gì).
--     Hàm chưa có trên máy chủ (vd. fco_custom_leaderboard khi chưa chạy 202612130012_fco_special_upgrade_board_v2.sql) thì bỏ qua, chỉ báo NOTICE.
-- Game: src/RanksPage.tsx, src/UpgradeRanksPage.tsx, src/rank-round.ts (RANK_TOP / RANK_VISIBLE), src/ranks.css (.rk-list cuộn, ẩn thanh cuộn).
-- Test: tests/ranks-top30.test.ts, supabase/tests/fco-ranks-top30.pglite.mjs.
-- Chạy SAU 202612180001_fco_glxh_wheel_ip_1pct.sql. Chạy lại được.

alter table public.fco_rank_round alter column prizes set default '{7000,5000,3000}';
update public.fco_rank_round set prizes = '{7000,5000,3000}' where id = 1;

do $$
declare
  fns constant text[] := array['public.fco_leaderboard()', 'public.fco_ranked_state()', 'public.fco_custom_leaderboard()'];
  want constant integer[] := array[3, 1, 1];  -- số danh sách top trong từng hàm
  def text; fixed text; n integer;
begin
  for i in 1 .. array_length(fns, 1) loop
    if to_regprocedure(fns[i]) is null then raise notice '% chưa có trên máy chủ, bỏ qua', fns[i]; continue; end if;
    def := pg_get_functiondef(fns[i]::regprocedure);
    fixed := regexp_replace(def, 'limit\s+\d+(\s*\)\s*t\s*\))', 'limit 30\1', 'g');
    select count(*) into n from regexp_matches(fixed, 'limit 30\s*\)\s*t\s*\)', 'g');
    if n <> want[i] then raise exception '% đang chạy khác bản mong đợi (% danh sách top, cần %), không vá được', fns[i], n, want[i]; end if;
    if fixed <> def then execute fixed; end if;
  end loop;

  def := pg_get_functiondef('public.fco_view_lineup(text, integer)'::regprocedure);
  fixed := regexp_replace(def, 'p_rank\s*>\s*\d+\s+then\s+raise\s+exception\s+''FCO_BAD_RANK''', 'p_rank > 30 then raise exception ''FCO_BAD_RANK''');
  if position('p_rank > 30 then raise exception ''FCO_BAD_RANK''' in fixed) = 0 then
    raise exception 'fco_view_lineup đang chạy khác bản mong đợi, không vá được';
  end if;
  if fixed <> def then execute fixed; end if;
end $$;

commit;

-- Kiểm tra sau khi chạy: quà {7000,5000,3000}; các hàm đã là top 30 (đều true; NULL = hàm chưa có trên máy chủ).
select (select prizes from public.fco_rank_round where id = 1) as qua_top_1_2_3,
  pg_get_functiondef(to_regprocedure('public.fco_leaderboard()')) ~ 'limit 30\s*\)\s*t\s*\)' as bxh_top30,
  pg_get_functiondef(to_regprocedure('public.fco_ranked_state()')) ~ 'limit 30\s*\)\s*t\s*\)' as glxh_top30,
  pg_get_functiondef(to_regprocedure('public.fco_custom_leaderboard()')) ~ 'limit 30\s*\)\s*t\s*\)' as the_dac_biet_top30,
  pg_get_functiondef(to_regprocedure('public.fco_view_lineup(text, integer)')) ~ 'p_rank > 30' as xem_doi_hinh_top30;