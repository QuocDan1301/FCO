begin;

-- Reset tài khoản (Quản trị FC → Tài khoản) xoá luôn tiến trình sự kiện Đường chuyền siêu sao (người dùng 2026-12-04: "reset tài khoản thì reset luôn sk").
-- Chạy SAU 202612040010_fco_dcss_draft.sql (bảng fco_dcss_players đủ cột). Chạy lại được.
-- Như 202611220005_fco_ctp_race.sql (bản reset mới nhất: FC tuỳ chọn, Bi Lắc / VQTG / Cờ tỷ phú, kho thẻ, BXH, đua top Cờ tỷ phú), thêm xoá dòng fco_dcss_players của tài khoản —
-- lần vào sự kiện sau tự tạo dòng mới (mọi số về 0, lượt đầu giá 10 FC, mốc 1 điểm nhận lại được). Sổ FC cũ (lý do dcss / dcss_win) giữ nguyên để tra soát.

do $$
begin
  -- Thiếu bảng thì hàm reset mới sẽ lỗi khi chạy → chặn ngay, giữ bản reset cũ.
  if to_regclass('public.fco_dcss_players') is null then
    raise exception 'Chưa có bảng fco_dcss_players: chạy các migration Đường chuyền siêu sao 202612040002 → 202612040010 trước.';
  end if;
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
  insert into public.fco_fc_ledger(user_id, delta, balance, reason, detail, actor)
  values (p_user, remaining - w.fc, remaining, 'reset', jsonb_build_object('resetFc', p_reset_fc), admin_id);
  return jsonb_build_object('reset', true, 'fc', remaining);
end;
$$;


commit;
