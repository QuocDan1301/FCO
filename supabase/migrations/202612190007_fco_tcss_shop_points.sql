begin;

-- Shop quà tích lũy đặc biệt TCSS chỉ cần ĐỦ ĐIỂM (người dùng 2026-12-19: "người chơi đủ 9000 điểm nhưng quà vẫn không sáng lên để đổi").
-- Trước đây (202612180005_fco_tcss.sql) mỗi lần đổi Shop trừ 1 lượt chọn quà của mốc 1.800 điểm, nên ai đã nhận hết quà mốc 1.800
-- thì đủ điểm vẫn không đổi được. Nay: tổng điểm ≥ điểm mở khoá + ô chưa đổi (mỗi ô 1 lần) là đổi được, KHÔNG trừ lượt mốc 1.800.
-- Giữ nguyên phần còn lại của hàm. Chạy lại được.

create or replace function public.fco_tcss_shop(p_item integer) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare uid uuid := public.fco_require_user(); st public.fco_tcss_players; data jsonb := public.fco_tcss_data(); it jsonb; save jsonb;
begin
  it := data->'shop'->p_item;
  if it is null or p_item < 0 then raise exception 'FCO_TCSS_BAD_MS' using errcode = '22023'; end if;
  perform public.fco_wallet_lock(uid);
  perform public.fco_tcss_sync(uid);
  select * into st from public.fco_tcss_players where user_id = uid for update;
  if st.points < (it->>'unlock')::bigint then raise exception 'FCO_TCSS_SHOP_LOCKED' using errcode = 'P0001'; end if;
  if p_item = any(st.shop) then raise exception 'FCO_TCSS_SHOP_CLAIMED' using errcode = 'P0001'; end if;
  update public.fco_tcss_players set shop = shop || p_item, updated_at = now() where user_id = uid;
  save := public.fco_tcss_give(uid, it->'rewards', 'Tuyển chọn siêu sao · Shop quà tích lũy đặc biệt',
    'accum', jsonb_build_object('shop', p_item, 'points', (it->>'unlock')::integer, 'rewards', it->'rewards'));
  return jsonb_build_object('rewards', it->'rewards', 'save', save, 'state', public.fco_tcss_view(uid), 'wallet', public.fco_wallet_json(uid));
end;
$$;
revoke all on function public.fco_tcss_shop(integer) from public, anon;
grant execute on function public.fco_tcss_shop(integer) to authenticated;

notify pgrst, 'reload schema';

commit;
