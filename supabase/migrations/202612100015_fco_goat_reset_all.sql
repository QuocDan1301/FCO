begin;

-- Sự kiện G.O.A.T (2026-12-10) — reset toàn bộ sự kiện (người dùng: "reset sự kiện GOAT").
--   · Xoá tiến trình G.O.A.T của MỌI tài khoản (fco_goat_players: lượt, vòng, FC đã dùng, ô C.Ronaldo / L.Messi đã nhận) →
--     ai vào lại cũng bắt đầu từ vòng 1, hai ô C.Ronaldo / L.Messi quay ra lại được.
--   · Lúc viết, sự kiện chưa mở cho người chơi (EVENT_GOAT_ENABLED = false) nên chỉ xoá các lượt quay thử của admin.
--   · KHÔNG thu hồi quà đã nhận (gói / BP trong kho), KHÔNG hoàn FC; sổ FC (lý do 'goat') giữ để tra soát.
--   · Không đổi luật (fco_goat_rules, 202612100013_fco_goat_bp_15b.sql), không đổi trạng thái mở / đóng (fco_goat_state).
-- Xoá dữ liệu, chạy lại cũng chỉ xoá tiếp các lượt quay sau đó — CHỈ chạy khi muốn reset.

delete from public.fco_goat_players;

commit;
