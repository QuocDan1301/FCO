begin;

-- Ẩn sự kiện G.O.A.T (người dùng 2026-12-27 "Ẩn sự kiện GOAT"): tắt công tắc máy chủ nên người chơi không quay thêm được dù còn mở trang cũ
-- (fco_goat_spin / fco_goat_spin_many báo FCO_EVENT_CLOSED, không trừ FC); admin có mã 2 lớp vẫn thử được như trước khi mở.
--   · Quà cộng ngay lúc quay nên không có quà nào đang chờ nhận. Giữ nguyên lịch sử, số lượt, ô đã trúng và các gói goat-* trong kho người chơi.
-- Game: EVENT_GOAT_ENABLED = false + EVENT_GOAT_PREVIEW = false trong src/config.ts rồi đẩy lên. Chạy lại được.
-- MỞ LẠI: update public.fco_goat_state set open = true where id = 1;   và EVENT_GOAT_ENABLED = true.
update public.fco_goat_state set open = false where id = 1;

commit;

-- Kiểm tra: phải ra false.
select open as "người chơi còn quay được" from public.fco_goat_state where id = 1;
