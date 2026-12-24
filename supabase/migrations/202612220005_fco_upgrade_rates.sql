begin;

-- TỈ LỆ ĐẬP THẺ +14 TRỞ LÊN CHỈNH TỪ TRANG QUẢN TRỊ (người dùng 2026-12-22: "Tạo thêm cơ chế điều chỉnh tỉ lệ đập thẻ từ mức +14 trở lên cho bảng admin").
--   · level = cấp ĐẠT ĐƯỢC khi thành công (14 = lượt đập +13 → +14); chance = tỷ lệ tối đa (%) khi đủ 5 vạch, 0–100, tối đa 2 số lẻ.
--   · Không có dòng = theo tỷ lệ gốc của game (UPGRADE_LEVELS → rules.chances). Đồng bộ dữ liệu KHÔNG làm mất tỷ lệ đã chỉnh.
--   · Áp ở fco_inv_check (mọi lượt đập đọc luật qua hàm này) nên KHÔNG sửa fco_inv_upgrade / fco_inv_upgrade_core; 'rate' trả về là tỷ lệ mới.
--     Hệ số riêng từng tài khoản (fco_upgrade_boost) vẫn nhân thêm như cũ.
--   · CÔNG KHAI: game đọc fco_upgrade_rates() để bảng tỷ lệ của người chơi hiện đúng số đang áp dụng.
-- Chạy SAU 202611100013_fco_inventory_server.sql. Chạy lại được, không mất tỷ lệ đã chỉnh.

create table if not exists public.fco_upgrade_rates (
  level integer primary key check (level >= 14),
  chance numeric(5, 2) not null check (chance >= 0 and chance <= 100),
  admin_id uuid,
  updated_at timestamptz not null default now()
);
alter table public.fco_upgrade_rates enable row level security;
revoke all on public.fco_upgrade_rates from public, anon, authenticated;

-- Như 202611100013, thêm phần thay tỷ lệ. rules.chances[i] (đếm từ 0) là tỷ lệ của lượt +i → +(i+1), tức cấp đạt được = i + 1.
create or replace function public.fco_inv_check(p_catalog text) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare c public.fco_inventory; r record;
begin
  select * into c from public.fco_inventory where id = 1;
  if c.version is null then raise exception 'FCO_CATALOG_MISSING' using errcode = 'P0001'; end if;
  if p_catalog is distinct from c.version then raise exception 'FCO_CATALOG_STALE' using errcode = 'P0001'; end if;
  for r in select u.level, u.chance from public.fco_upgrade_rates u loop
    c.rules := jsonb_set(c.rules, array['chances', (r.level - 1)::text], to_jsonb(r.chance), false);
  end loop;
  return c.rules;
end;
$$;
revoke all on function public.fco_inv_check(text) from public, anon, authenticated;

-- Tỷ lệ đang chỉnh khác gốc: {"14": 2.5, ...}; rỗng = theo game.
create or replace function public.fco_upgrade_rates() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_object_agg(u.level::text, u.chance), '{}'::jsonb) from public.fco_upgrade_rates u;
$$;
revoke all on function public.fco_upgrade_rates() from public, anon;
grant execute on function public.fco_upgrade_rates() to authenticated;

-- Admin đọc / đặt. p_rates null = chỉ đọc; {"14": 2.5, "15": null} = đặt +14, trả +15 về tỷ lệ gốc; cấp không nêu thì giữ nguyên.
create or replace function public.fco_admin_upgrade_rates(p_rates jsonb default null) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare admin_id uuid := public.fco_require_admin(); k text; v jsonb; n numeric; max_level integer;
begin
  select (i.rules->>'maxLevel')::integer into max_level from public.fco_inventory i where i.id = 1;
  if p_rates is not null then
    if jsonb_typeof(p_rates) <> 'object' then raise exception 'FCO_BAD_UPGRADE_RATE' using errcode = '22023'; end if;
    for k, v in select e.key, e.value from jsonb_each(p_rates) e loop
      if k !~ '^[0-9]{1,2}$' or k::integer < 14 or k::integer > coalesce(max_level, 0) then raise exception 'FCO_BAD_UPGRADE_RATE' using errcode = '22023'; end if;
      if jsonb_typeof(v) = 'null' then
        delete from public.fco_upgrade_rates u where u.level = k::integer;
      else
        if jsonb_typeof(v) <> 'number' then raise exception 'FCO_BAD_UPGRADE_RATE' using errcode = '22023'; end if;
        n := (v#>>'{}')::numeric;
        if n < 0 or n > 100 or n <> round(n, 2) then raise exception 'FCO_BAD_UPGRADE_RATE' using errcode = '22023'; end if;
        insert into public.fco_upgrade_rates as u (level, chance, admin_id, updated_at) values (k::integer, n, admin_id, now())
        on conflict (level) do update set chance = excluded.chance, admin_id = excluded.admin_id, updated_at = excluded.updated_at
        where u.chance <> excluded.chance;
      end if;
    end loop;
  end if;
  -- base = tỷ lệ gốc trong bộ dữ liệu máy chủ đang dùng; chance null = đang theo gốc.
  return coalesce((select jsonb_agg(jsonb_build_object('level', l, 'base', (i.rules->'chances'->>(l - 1))::numeric, 'chance', u.chance,
      'at', (extract(epoch from u.updated_at) * 1000)::bigint) order by l)
    from public.fco_inventory i cross join lateral generate_series(14, (i.rules->>'maxLevel')::integer) l
    left join public.fco_upgrade_rates u on u.level = l where i.id = 1), '[]'::jsonb);
end;
$$;
revoke all on function public.fco_admin_upgrade_rates(jsonb) from public, anon;
grant execute on function public.fco_admin_upgrade_rates(jsonb) to authenticated;

notify pgrst, 'reload schema';
commit;
