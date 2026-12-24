-- KIỂM TRA, CHỈ ĐỌC: máy chủ đã chia BP cho 32 chưa (202612220002_fco_bp_div32.sql) và đang dùng bảng giá nào.
-- Hai việc này phải khớp nhau. Dấu mốc: giá G. Bale ML +1 (id 4684) = 9.327.350 (đã nâng OVR) / 6.218.230 (giá mới, chưa nâng OVR) / lớn hơn nhiều (giá cũ).
with t as (
  select to_regclass('public.fco_bp_rescales') is not null as da_chia,
         (select prices[1] from public.fco_cat_players where id = 4684) as gia,
         (select synced_at from public.fco_inventory where id = 1) as luc
)
select case when da_chia then 'Đã chia 32' else 'CHƯA chia 32' end as "Số dư BP",
       case when gia = 9327350 then 'Mới, đã nâng OVR' when gia = 6218230 then 'Mới, chưa nâng OVR' when gia > 9327350 then 'CŨ' else 'Không rõ' end as "Bảng giá",
       gia as "Giá G. Bale ML +1", luc as "Lần đồng bộ gần nhất",
       case when da_chia and gia > 9327350 then 'NGUY HIỂM: BP đã chia nhưng giá còn cũ, bán thẻ lời gấp 32 lần. Đồng bộ dữ liệu ngay.'
            when not da_chia and gia <= 9327350 then 'NGUY HIỂM: giá đã hạ nhưng BP chưa chia, người chơi giàu gấp 32 lần. Chạy 202612220002 ngay.'
            when not da_chia then 'Khớp (cả hai còn cũ). Khi cập nhật: tạm dừng game, chạy 202612220002 rồi Đồng bộ dữ liệu liền nhau.'
            else 'Khớp (cả hai đã mới).' end as "Kết luận"
  from t;
