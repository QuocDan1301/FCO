begin;

-- GLXH: không ghép với đội hình đã THIẾU NGƯỜI (người dùng 2026-11-30: "lỗi đội hình đối thủ thiếu người vẫn có thể đá" — ảnh trận gặp đội
-- 4-1-2-3 chỉ còn 1 thẻ thật, 10 ô còn lại là "Cầu thủ đối phương" nhưng vẫn mang OVR 139–147).
--   · Đội hình đối thủ là bản lưu lúc họ đá trận GLXH gần nhất (fco_ranked.team). Sau đó họ bán thẻ / dùng thẻ làm phôi thì các ô đó không còn
--     cầu thủ, nhưng máy chủ vẫn ghép và vẫn tính OVR cũ của ô → đá với "đội ma".
--   · Nay chỉ ghép với đối thủ còn ĐỦ 11 thẻ của đội hình đã lưu trong kho (fco_ranked_team_ok). Mỗi lượt thử tối đa 6 đội ngẫu nhiên trong
--     khoảng điểm (±150 rồi ±400), lấy đội hợp lệ đầu tiên; không có thì gặp đội máy như cũ. Thử 6 đội thay vì lọc cả danh sách để không phải
--     đọc bản lưu của mọi người trong khoảng điểm mỗi lần tìm trận (Disk IO).
--   · Đội thiếu người vẫn nằm trên BXH; họ đá một trận mới (đủ 11 thẻ) là được ghép lại.
-- Vá thẳng hàm đang chạy fco_ranked_play (pg_get_functiondef), giữ mọi thay đổi khác. Chạy sau 202611300006_fco_ranked_ovr_80.sql
-- (không bắt buộc đúng thứ tự). Chạy lại được.

-- Đội hình đã lưu còn đủ 11 thẻ khác nhau trong kho của chủ đội.
create or replace function public.fco_ranked_team_ok(p_uid uuid, p_team jsonb) returns boolean
language sql stable security definer set search_path = '' as $$
  select jsonb_typeof(p_team) = 'array' and jsonb_array_length(p_team) = 11
    and (select count(distinct x->>'uid') from jsonb_array_elements(p_team) x
          where public.fco_inv_card((select data from public.fco_game_saves where user_id = p_uid), x->>'uid') is not null) = 11
$$;
revoke all on function public.fco_ranked_team_ok(uuid, jsonb) from public, anon, authenticated;

do $$
declare def text;
  from_old constant text := 'select r.* into opp from public.fco_ranked r join auth.users u on u.id = r.user_id';
  from_new constant text := 'select c.* into opp from (select r.* from public.fco_ranked r join auth.users u on u.id = r.user_id';
  near_old constant text := 'and abs(r.points - me.points) <= 150 order by random() limit 1;';
  near_new constant text := 'and abs(r.points - me.points) <= 150 order by random() limit 6) c where public.fco_ranked_team_ok(c.user_id, c.team) limit 1;  -- 202611300007: đối thủ phải còn đủ 11 thẻ';
  far_old constant text := 'and abs(r.points - me.points) <= 400 order by random() limit 1;';
  far_new constant text := 'and abs(r.points - me.points) <= 400 order by random() limit 6) c where public.fco_ranked_team_ok(c.user_id, c.team) limit 1;  -- 202611300007';
begin
  def := pg_get_functiondef('public.fco_ranked_play(jsonb)'::regprocedure);
  if position(near_new in def) > 0 then return; end if;
  if position(from_old in def) = 0 or position(near_old in def) = 0 or position(far_old in def) = 0
     or (length(def) - length(replace(def, from_old, ''))) / length(from_old) <> 2 then
    raise exception 'fco_ranked_play: không tìm thấy hai câu chọn đối thủ để vá';
  end if;
  execute replace(replace(replace(def, from_old, from_new), near_old, near_new), far_old, far_new);
end;
$$;

commit;
