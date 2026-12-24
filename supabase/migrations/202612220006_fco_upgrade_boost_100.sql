begin;

-- HỆ SỐ ĐẬP THẺ RIÊNG TỪNG TÀI KHOẢN: tối đa 10 → 100 (người dùng 2026-12-22: "tôi muốn +15 đến +16 cũng là 100%").
--   · +15→+16 gốc 1% nên cần ×100 mới đủ 100%. Xác suất thật vẫn chặn ở 100% trong fco_inv_upgrade, hàm đó không đổi.
--   · Không đổi hệ số của tài khoản nào: admin tự đặt lại ở Quản trị → Tài khoản → Hạng tài khoản.
-- Chạy SAU 202611180018_fco_upgrade_boost.sql. Chạy lại được.

alter table public.fco_upgrade_boost drop constraint if exists fco_upgrade_boost_factor_check;
alter table public.fco_upgrade_boost add constraint fco_upgrade_boost_factor_check check (factor >= 0 and factor <= 100 and factor <> 1);

-- Như 202611180018, chỉ đổi giới hạn trên.
create or replace function public.fco_admin_upgrade_boost(p_user uuid, p_factor numeric default null, p_note text default '') returns jsonb
language plpgsql security definer set search_path = '' as $$
declare admin_id uuid := public.fco_require_admin(); row public.fco_upgrade_boost;
begin
  if p_user is null or not exists (select 1 from auth.users where id = p_user) then raise exception 'FCO_USER_NOT_FOUND' using errcode = 'P0001'; end if;
  if p_factor is not null then
    if p_factor < 0 or p_factor > 100 then raise exception 'FCO_BAD_AMOUNT' using errcode = '22023'; end if;
    if round(p_factor, 3) = 1 then
      delete from public.fco_upgrade_boost where user_id = p_user;
    else
      insert into public.fco_upgrade_boost as b (user_id, factor, note, admin_id, updated_at)
      values (p_user, round(p_factor, 3), left(trim(coalesce(p_note, '')), 200), admin_id, now())
      on conflict (user_id) do update set factor = excluded.factor, note = excluded.note, admin_id = excluded.admin_id, updated_at = now();
    end if;
  end if;
  select * into row from public.fco_upgrade_boost where user_id = p_user;
  return jsonb_build_object('factor', coalesce(row.factor, 1), 'note', coalesce(row.note, ''),
    'at', case when row.user_id is null then null else (extract(epoch from row.updated_at) * 1000)::bigint end);
end;
$$;
revoke all on function public.fco_admin_upgrade_boost(uuid, numeric, text) from public, anon;
grant execute on function public.fco_admin_upgrade_boost(uuid, numeric, text) to authenticated;

notify pgrst, 'reload schema';
commit;
