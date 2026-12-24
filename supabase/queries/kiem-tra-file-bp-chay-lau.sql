-- FILE CHIA BP CHẠY LÂU: đang chạy, đang chờ ai, hay đã xong? CHỈ ĐỌC, không đổi gì, chạy lúc nào cũng được.
-- Mở một thẻ SQL Editor MỚI (đừng đóng thẻ đang chạy), dán cả file, bấm Run. Dòng đầu là kết luận và việc cần làm.
-- Dùng cho 202612220002_fco_bp_div32.sql và 202612240015_fco_bp_div100.sql. Test: supabase/tests/kiem-tra-file-bp-chay-lau.pglite.mjs.
with s as materialized (
  select a.pid, a.usename::text as ai, a.state, a.query, a.wait_event_type, a.wait_event,
         round(extract(epoch from clock_timestamp() - a.xact_start))::integer as giay,
         pg_blocking_pids(a.pid) as cho,
         (a.query ilike '%fco_bp_rescales%' or a.query ilike '%Chia mọi số BP cho 32%' or a.query ilike '%CHIA BP CHO 32, BẢN NHANH%' or a.query ilike '%GIẢM BP LÊN 100 LẦN, BẢN NHANH%' or a.query ilike '%ĐỔI MỨC GIẢM TỪ 32 LẦN%') as la_file_bp
    from pg_stat_activity a
   where a.pid <> pg_backend_pid() and a.datname = current_database() and a.xact_start is not null and a.backend_type = 'client backend'
), bp as (
  select * from s where la_file_bp and state = 'active'
), chan as (   -- phiên đứng đầu hàng: chặn người khác mà không phải chờ ai
  select distinct c.* from s c join s w on c.pid = any(w.cho) where cardinality(c.cho) = 0
), tt as (
  select to_regclass('public.fco_bp_rescales') is not null as da_chia,
         (select count(*) from bp) as so_lan,
         (select count(*) from bp where cardinality(cho) = 0) as dang_lam,
         (select count(*) from bp where cardinality(cho) > 0) as dang_cho,
         (select max(giay) from bp) as giay,
         (select string_agg(pid::text, ', ' order by pid) from chan where not la_file_bp or state <> 'active') as ke_chan
)
select 0 as "TT", 'KẾT LUẬN' as "Mục",
       case when so_lan = 0 and da_chia then 'ĐÃ CHIA 32 XONG. Đừng chạy lại 202612220002, làm tiếp file kế trong danh sách.'
            when so_lan = 0 then 'CHƯA chia 32 và không có file BP nào đang chạy: lần trước đã bị huỷ, chưa có gì thay đổi. Bật Bảo trì rồi chạy bản nhanh 202612240023_fco_bp_div32_fast.sql.'
            when dang_lam > 0 and dang_cho > 0 then 'File BP đang bị chạy ' || so_lan || ' lần cùng lúc. Lần đầu vẫn đang làm (' || giay || ' giây), các lần sau đứng chờ. Không bấm Run thêm, đợi lần đầu xong.'
            when dang_lam > 0 then 'File BP đang chạy thật (' || giay || ' giây), không bị ai chặn. Cứ đợi, đừng bấm Run lần nữa.'
            when ke_chan is not null then 'File BP đang ĐỨNG CHỜ phiên ' || ke_chan || ' nhả khoá (' || giay || ' giây). Gửi kết quả này trước khi huỷ phiên nào.'
            else 'File BP đang chờ khoá nhưng chưa rõ phiên nào chặn. Chạy lại file kiểm tra này sau 10 giây.' end as "Nội dung",
       '' as "Đang chờ phiên"
  from tt
union all
select 1, case when la_file_bp and state = 'active' then 'File BP đang chạy' when pid in (select pid from chan) then 'Phiên đang chặn' else 'Phiên mở lâu' end || ' · số ' || pid,
       giay || ' giây · ' || coalesce(ai, '?') || ' · ' || coalesce(state, '?') || ' · ' || coalesce(wait_event_type || '/' || wait_event, 'đang tính') || ' · '
         || left(regexp_replace(query, '\s+', ' ', 'g'), 160),
       array_to_string(cho, ', ')
  from s where (la_file_bp and state = 'active') or pid in (select pid from chan) or giay > 30
union all
select 2, 'Cỡ bảng ' || c.relname, pg_size_pretty(pg_total_relation_size(c.oid)) || ' · khoảng ' || greatest(c.reltuples, 0)::bigint || ' dòng', ''
  from pg_class c where c.oid in (to_regclass('public.fco_game_saves'), to_regclass('public.fco_mkt_orders'))
order by 1, 2;
