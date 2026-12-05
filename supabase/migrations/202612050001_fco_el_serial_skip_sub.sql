-- Acc test (acc phụ, fco_sub_accounts) mở / nhận thẻ EL thì KHÔNG đánh số (người dùng 2026-12-05: "acc test mở EL thì không đánh số"),
-- để không chiếm số thứ tự của người chơi thật. Người chơi thường vẫn nhận số tiếp theo như 202611220010_fco_el_serial.sql.
-- Chỉ áp dụng cho thẻ tạo từ nay; thẻ acc phụ đã có số giữ nguyên. Chạy sau 202611220010_fco_el_serial.sql và 202611220017_fco_sub_accounts.sql;
-- chạy lại được.
begin;

create or replace function public.fco_inv_new_card(p_player integer, p_level integer, p_market boolean default false) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare s integer;
begin
  if exists (select 1 from public.fco_serial_players where player_id = p_player) and not public.fco_is_sub(auth.uid()) then
    insert into public.fco_card_serials (player_id, last) values (p_player, 1)
    on conflict (player_id) do update set last = public.fco_card_serials.last + 1 returning last into s;
  end if;
  return jsonb_build_object('uid', gen_random_uuid()::text, 'playerId', p_player, 'level', p_level, 'received', public.fco_now_ms())
    || case when p_market then '{"fromMarket": true}'::jsonb else '{}'::jsonb end
    || case when s is not null then jsonb_build_object('serial', s) else '{}'::jsonb end;
end;
$$;
revoke all on function public.fco_inv_new_card(integer, integer, boolean) from public, anon, authenticated;

commit;
