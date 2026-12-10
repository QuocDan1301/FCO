begin;

-- Reset tài khoản (Quản trị FC → Tài khoản → Khoá / reset / xoá) xoá luôn MỌI tiến trình sự kiện (người dùng 2026-12-10: "reset tài khoản thì reset cả sự kiện").
-- Như 202612040013_fco_dcss_account_reset.sql (FC tuỳ chọn, Bi Lắc / VQTG / Cờ tỷ phú, kho thẻ, BXH, đua top Cờ tỷ phú, Đường chuyền siêu sao), thêm phần các bảng sự kiện tạo SAU bản đó:
--   · Đường chuyền siêu sao: điểm BXH ngày chưa chốt (fco_dcss_day_points) + BXH tổng (fco_dcss_all_points), lịch sử chơi (fco_dcss_log).
--     Ngày đã chốt giữ nguyên: quà BXH ngày đó đã phát.
--   · G.O.A.T: dòng fco_goat_players (lượt / vòng / FC đã dùng / ô C.Ronaldo + L.Messi đã nhận).
-- Sổ FC cũ (lý do dcss / goat …) giữ nguyên để tra soát. Chạy sau 202612100013_fco_goat_bp_15b.sql. Chạy lại được.

do $$
begin
  -- Thiếu bảng thì hàm reset mới sẽ lỗi khi chạy → chặn ngay, giữ bản reset cũ.
  if to_regclass('public.fco_dcss_day_points') is null or to_regclass('public.fco_dcss_all_points') is null or to_regclass('public.fco_dcss_rank_days') is null then
    raise exception 'Chưa có bảng BXH Đường chuyền siêu sao: chạy 202612040019_fco_dcss_rank.sql trước.';
  end if;
  if to_regclass('public.fco_dcss_log') is null then raise exception 'Chưa có bảng fco_dcss_log: chạy 202612040020_fco_dcss_history.sql trước.'; end if;
  if to_regclass('public.fco_goat_players') is null then raise exception 'Chưa có bảng fco_goat_players: chạy 202612090006_fco_goat_spin.sql trước.'; end if;
end $$;

create or replace function public.fco_admin_account_reset(p_user uuid, p_reset_fc boolean default false) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare admin_id uuid := public.fco_require_admin(); w public.fco_wallets; old_data jsonb; remaining bigint;
begin
  if not exists (select 1 from auth.users where id = p_user) then raise exception 'FCO_USER_NOT_FOUND' using errcode = 'P0001'; end if;
  if p_reset_fc is null then raise exception 'Invalid reset option' using errcode = '22023'; end if;
  w := public.fco_wallet_lock(p_user);
  remaining := case when p_reset_fc then 0 else w.fc end;
  update public.fco_wallets set fc = remaining, event_points = 0, event_free = 0, event_paid = 0, event_missions = '{}',
    bilac_points = 0, bilac_claimed = '{}', checkin_day = 0,
    vqtg_pos = 0, vqtg_picks = 0, vqtg_tickets = 0, vqtg_tickets_at = null, vqtg_claimed = '{}',
    ctp_pos = 28, ctp_points = 0, ctp_free = 0, ctp_lucky = 1, ctp_claimed = '{}', ctp_card_chance = 0, ctp_card_luck = 0, ctp_badges = 0, ctp_draft_count = 0, updated_at = now()
  where user_id = p_user;
  select data into old_data from public.fco_game_saves where user_id = p_user for update;
  -- Chưa có bản lưu thì không có gì để xoá; lần đầu vào game sẽ tự tạo bản trống.
  if found then
    update public.fco_game_saves set revision = revision + 1, updated_at = now(), data =
      jsonb_build_object('version', 1, 'balance', 0, 'cards', '[]'::jsonb, 'history', '[]'::jsonb, 'unopened', '{}'::jsonb, 'daily', '', 'opened', 0, 'upgrades', 0,
        'sound', coalesce(old_data->'sound', 'false'::jsonb), 'reduced', coalesce(old_data->'reduced', 'false'::jsonb))
      || jsonb_strip_nulls(jsonb_build_object('reset', old_data->'reset', 'bpReset', old_data->'bpReset', 'quick', old_data->'quick', 'light', old_data->'light', 'codes', old_data->'codes'))
    where user_id = p_user;
  end if;
  delete from public.fco_ranks where user_id = p_user;
  delete from public.fco_ctp_pending where user_id = p_user;
  delete from public.fco_ctp_race_points where user_id = p_user;
  -- Đường chuyền siêu sao: điểm, lượt, Bảng chiến thuật, thẻ / phiếu / nhân đôi / nhiệm vụ, Vòng Quay, Thẻ Cơ Hội đang chờ, Huy Hiệu + số lần Tự chọn.
  delete from public.fco_dcss_players where user_id = p_user;
  -- Từ 202612100014: BXH điểm Đường chuyền siêu sao (ngày CHƯA chốt + tổng) và lịch sử chơi của sự kiện. Ngày đã chốt giữ nguyên (quà đã phát theo BXH cũ).
  delete from public.fco_dcss_day_points p where p.user_id = p_user
    and not exists (select 1 from public.fco_dcss_rank_days r where r.day = p.day and r.settled_at is not null);
  delete from public.fco_dcss_all_points where user_id = p_user;
  delete from public.fco_dcss_log where user_id = p_user;
  -- G.O.A.T: số lượt, vòng, ô C.Ronaldo / L.Messi đã nhận (claimed) — lần vào sau tự tạo dòng mới, hai ô đó quay ra lại được.
  delete from public.fco_goat_players where user_id = p_user;
  insert into public.fco_fc_ledger(user_id, delta, balance, reason, detail, actor)
  values (p_user, remaining - w.fc, remaining, 'reset', jsonb_build_object('resetFc', p_reset_fc), admin_id);
  return jsonb_build_object('reset', true, 'fc', remaining);
end;
$$;


commit;
