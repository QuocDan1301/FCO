-- Đường chuyền siêu sao HẾT HẠN 23h59 ngày 10/12/2026 giờ Việt Nam (người dùng 2026-12-10): quá hạn thì không chơi được nữa, chỉ nhận quà chưa nhận.
-- Chạy SAU 202612040020_fco_dcss_history.sql (cần fco_dcss_play_cards_core). Chạy lại được.
--   · Mốc hết hạn dùng chung fco_dcss_rank_cfg.ends_at (mốc chốt BXH tổng): đặt 0h 11/12/2026 +07 = hết 23h59:59 ngày 10/12.
--     Gia hạn / đổi giờ: update public.fco_dcss_rank_cfg set ends_at = '...' where id = 1;  (đổi luôn giờ chốt BXH tổng, chỉ có tác dụng khi BXH tổng chưa chốt).
--   · Mọi cách chơi (fco_dcss_play, fco_dcss_play_ex, fco_dcss_play_cards: trả FC, lượt đặc biệt, phiếu giảm giá, Thẻ Cơ Hội / Khí Vận) đều đi qua
--     hàm bọc fco_dcss_play_cards → thêm bước chặn FCO_EVENT_ENDED ở đây, áp cho cả admin. Hàm bọc giữ nguyên phần ghi lịch sử của 202612040020.
--   · VẪN NHẬN ĐƯỢC sau hạn (không đổi): chọn bộ quà Thẻ Cơ Hội đã quay (fco_dcss_choose — lượt đã trả FC), quà mốc (fco_dcss_ms_pick / _pick_many / _spin / _shop),
--     Vòng Quay Đặc Biệt (fco_dcss_wheel_claim / _spin), Tự chọn siêu sao (fco_dcss_draft), Bảng chiến thuật (fco_dcss_tactic_draw / _pick / _quick),
--     quà BXH (tự gửi vào Quà từ Admin khi chốt). Các hàm này chỉ cần fco_dcss_state.open = true như trước — muốn đóng hẳn cả nhận quà: update fco_dcss_state set open = false.
--   · Điểm cộng sau hạn (vd. chọn bộ Thẻ Cơ Hội lúc 0h05) không vào BXH: trigger fco_dcss_rank_on_points (202612040019) đã bỏ qua sau ends_at.
begin;

update public.fco_dcss_rank_cfg set ends_at = '2026-12-11 00:00:00+07' where id = 1 and all_settled_at is null;

create or replace function public.fco_dcss_ended() returns boolean language sql stable security definer set search_path = '' as $$
  select now() >= coalesce((select ends_at from public.fco_dcss_rank_cfg where id = 1), 'infinity'::timestamptz)
$$;
revoke all on function public.fco_dcss_ended() from public, anon, authenticated;

create or replace function public.fco_dcss_play_cards(p_count integer, p_coupon integer default null, p_special boolean default false,
  p_chance boolean default false, p_luck text[] default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare o jsonb;
begin
  if public.fco_dcss_ended() then raise exception 'FCO_EVENT_ENDED' using errcode = 'P0001'; end if;
  o := public.fco_dcss_play_cards_core(p_count, p_coupon, p_special, p_chance, p_luck);
  perform public.fco_dcss_log_play(o);
  return o;
end;
$$;

commit;

notify pgrst, 'reload schema';