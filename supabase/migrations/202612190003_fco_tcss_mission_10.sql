-- Sự kiện Tuyển chọn siêu sao: hoàn thành nhiệm vụ hằng ngày (thắng 1 trận GLXH sau khi bấm Nhận nhiệm vụ) được 10 lượt chơi miễn phí (trước 1 lượt)
-- — người dùng 2026-12-19 "Tăng số lượt chơi lên thành 10 lượt khi hoàn thành nhiệm vụ". Vẫn 1 lần / ngày. Thân hàm còn lại y hệt 202612180005_fco_tcss.sql.
-- Người đã hoàn thành nhiệm vụ hôm nay trước khi chạy file này giữ số lượt đã nhận (không cộng bù).

create or replace function public.fco_tcss_sync(p_uid uuid) returns void language plpgsql volatile security definer set search_path = '' as $$
declare st public.fco_tcss_players; today date := public.fco_today();
begin
  insert into public.fco_tcss_players (user_id) values (p_uid) on conflict (user_id) do nothing;
  select * into st from public.fco_tcss_players where user_id = p_uid for update;
  if st.mission_day is not distinct from today and st.free_day is distinct from today and exists (
       select 1 from public.fco_ranked_matches m where m.user_id = p_uid and m.goals_for > m.goals_against
         and m.at >= st.mission_at and (m.at at time zone 'Asia/Ho_Chi_Minh')::date = today) then
    update public.fco_tcss_players set free = free + 10, free_day = today, updated_at = now() where user_id = p_uid;  -- 10 lượt (202612190003)
  end if;
end;
$$;
