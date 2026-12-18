begin;

-- RESET TÀI KHOẢN XOÁ LUÔN TÊN TRÊN BXH (người dùng 2026-12-18: "reset tài khoản thì reset luôn cả trong bxh").
--   · Trước đây fco_admin_account_reset (bản mới nhất 202612100019_fco_goat_all.sql) chỉ xoá fco_ranks (Đập thẻ OVR · Giá trị đội hình ·
--     Penalty), đua top Cờ tỷ phú và BXH Đường chuyền siêu sao → tài khoản đã reset vẫn nằm trên BXH GLXH, Thẻ đặc biệt OVR, Penalty đối kháng,
--     Đập 8 liền tay, đua top Bi Lắc.
--   · Hàm mới fco_reset_boards(user, before): xoá dòng của tài khoản trong các bảng đó (bảng nào chưa có trên máy chủ thì bỏ qua):
--       fco_ranks (Đập thẻ OVR / Giá trị ĐH / Penalty), fco_ranked + fco_ranked_pending + fco_ranked_matches (GLXH: điểm, trận đang đá, lịch sử),
--       fco_custom_ranks (Thẻ đặc biệt OVR), fco_pvp_ranks (Penalty đối kháng), fco_plus8 (Đập 8 liền tay, vòng đang chạy),
--       fco_bilac_race_points + fco_bilac_race_round_points (đua top Bi Lắc — chỉ đợt CHƯA chốt; đợt đã chốt quà đã phát, giữ nguyên).
--     KHÔNG đụng: Top Đặc Huấn (theo tiền nạp thật), người thắng các vòng đã chốt (fco_rank_winners, kho lưu trữ +8), lượt vòng quay GLXH.
--   · fco_admin_account_reset gọi hàm này ngay sau dòng xoá fco_ranks — vá thân hàm ĐANG CHẠY (pg_get_functiondef + regex chịu CRLF,
--     một chỗ chèn trên một dòng), không chép lại cả hàm. Không thấy chỗ chèn thì báo lỗi, huỷ cả file.
--   · Dọn luôn các tài khoản ĐÃ reset trước đây: với lần reset gần nhất (sổ FC lý do 'reset'), xoá dòng BXH ghi TRƯỚC lúc reset
--     (chơi lại sau reset thì giữ).
-- Test: tests/account-reset-boards.test.ts, supabase/tests/fco-account-reset-boards.pglite.mjs.
-- Chạy SAU 202612180002_fco_ranks_top30.sql. Chạy lại được.

-- p_before null = xoá hết (lúc admin reset); có mốc = chỉ xoá dòng ghi trước mốc (dọn tài khoản đã reset trước đây).
create or replace function public.fco_reset_boards(p_user uuid, p_before timestamptz default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  n integer; result jsonb := '{}';
  -- bảng · cột thời gian · điều kiện thêm
  boards constant text[][] := array[
    ['fco_ranks', '', ''],
    ['fco_ranked_pending', '', ''],
    ['fco_ranked', 'updated_at', ''],
    ['fco_ranked_matches', 'at', ''],
    ['fco_custom_ranks', 'best_at', ''],
    ['fco_pvp_ranks', 'updated_at', ''],
    ['fco_plus8', 'at', ''],
    ['fco_bilac_race_points', 'at', ''],
    ['fco_bilac_race_round_points', 'at', ' and not exists (select 1 from public.fco_bilac_races r where r.round = t.round and r.settled_at is not null)']];
begin
  for i in 1 .. array_length(boards, 1) loop
    if to_regclass('public.' || boards[i][1]) is null then continue; end if;
    -- Dọn tài khoản cũ: bảng không có cột thời gian (fco_ranks đã bị reset xoá lúc đó, trận đang đá) thì không đụng.
    if p_before is not null and boards[i][2] = '' then continue; end if;
    execute format('delete from public.%I t where t.user_id = $1%s%s', boards[i][1],
      case when p_before is null then '' else format(' and t.%I <= $2', boards[i][2]) end, boards[i][3])
      using p_user, p_before;
    get diagnostics n = row_count;
    if n > 0 then result := result || jsonb_build_object(boards[i][1], n); end if;
  end loop;
  return result;
end;
$$;
revoke all on function public.fco_reset_boards(uuid, timestamptz) from public, anon, authenticated;

do $$
declare def text; fixed text;
begin
  def := pg_get_functiondef('public.fco_admin_account_reset(uuid, boolean)'::regprocedure);
  if position('fco_reset_boards' in def) = 0 then
    fixed := regexp_replace(def, '(delete\s+from\s+public\.fco_ranks\s+where\s+user_id\s*=\s*p_user\s*;)',
      '\1 perform public.fco_reset_boards(p_user);  /* 202612180003: xoá luôn trên mọi BXH */');
    if fixed = def then raise exception 'fco_admin_account_reset đang chạy khác bản mong đợi (không thấy dòng xoá fco_ranks), không vá được'; end if;
    execute fixed;
  end if;
end $$;

-- Dọn tài khoản đã reset trước đây (lần reset gần nhất của từng tài khoản).
do $$
declare r record; total integer := 0; got jsonb;
begin
  for r in select l.user_id, max(l.created_at) as at from public.fco_fc_ledger l where l.reason = 'reset' group by l.user_id loop
    got := public.fco_reset_boards(r.user_id, r.at);
    if got <> '{}'::jsonb then total := total + 1; end if;
  end loop;
  raise notice 'Đã dọn BXH của % tài khoản reset trước đây', total;
end $$;

commit;

-- Kiểm tra sau khi chạy: true (hàm reset đã gọi fco_reset_boards).
select position('fco_reset_boards(p_user)' in pg_get_functiondef('public.fco_admin_account_reset(uuid, boolean)'::regprocedure)) > 0 as reset_xoa_bxh;