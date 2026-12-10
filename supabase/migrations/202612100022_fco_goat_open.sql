  begin;

  -- Mở sự kiện G.O.A.T trên máy chủ (người dùng 2026-12-10: "sao lại chưa mở" — game đã bật EVENT_GOAT_ENABLED nhưng công tắc máy chủ
  -- fco_goat_state.open vẫn false nên nút quay hiện "Chưa mở" và fco_goat_spin báo FCO_EVENT_CLOSED). Đóng lại: đặt open = false.
  update public.fco_goat_state set open = true where id = 1;

  commit;
