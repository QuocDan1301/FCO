begin;

-- Bổ sung thẻ còn thiếu so với fifaaddict.com ở các mùa đã có (người dùng 2026-11-30: "bổ sung các mùa thiếu 1-2 thẻ"):
--   4459 M. Araújo (26TS / stellar), 4460 João Mário (CH), 4461 J. Mascherano (EL), 4462 Diogo Jota (FC AMBASSADOR / amb),
--   4463 N. Vlašić, 4464 M. Retegui (24EP / ep24). Ảnh thẻ dựng từ khung trống người dùng gửi (scripts/add-missing-cards.py, CH: import-ch.py).
-- Chạy lại được. Sau khi chạy: Quản trị FC → Đồng bộ dữ liệu (cầu thủ, giá).

-- BXH Đập +8: mùa của từng thẻ.
insert into public.fco_player_tiers (player_id, tier) values
  (4459,'stellar'),(4460,'ch'),(4461,'el'),(4462,'amb'),(4463,'ep24'),(4464,'ep24')
on conflict (player_id) do update set tier = excluded.tier;

-- Thẻ EL: hệ thống KHÔNG BÁN (như 92 thẻ EL id 4085–4176) — id mới nằm ngoài khoảng cũ nên thêm khoảng riêng.
insert into public.fco_mkt_no_system (label, first_id, last_id) values ('EL2', 4461, 4461)
  on conflict (label) do update set first_id = excluded.first_id, last_id = excluded.last_id;

-- Thẻ EL có số thứ tự sở hữu riêng (202611220010_fco_el_serial.sql): Mascherano bắt đầu từ #1.
insert into public.fco_serial_players (player_id) values (4461) on conflict do nothing;

-- Cờ tỷ phú · Tuyển chọn (202611220004_fco_ctp_draft.sql): FC AMBASSADOR +10, 24EP +9 — thêm thẻ mới vào danh sách hợp lệ (khớp CTP_DRAFT ở src/ctp.ts).
insert into public.fco_ctp_draft_pool (player_id, level) values (4462,10),(4463,9),(4464,9)
  on conflict (player_id) do update set level = excluded.level;

commit;