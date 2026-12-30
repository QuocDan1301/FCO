-- TIỀN TỆ TFC (người dùng 2026-12-30): "Thêm tiền tệ TFC vào game, có thể quy đổi 100FC = 1TFC".
--   · fco_wallets.tfc: số TFC của người chơi, chỉ máy chủ đổi (sổ cái fco_tfc_ledger, như Star Point 202611110007);
--   · fco_tfc_exchange(p_tfc): đổi FC lấy TFC, giá máy chủ giữ 100 FC = 1 TFC, chỉ một chiều. Khớp src/tfc.ts (tests/tfc.test.ts);
--   · ví gửi về game có thêm "tfc"; admin reset tài khoản kèm reset FC thì TFC cũng về 0.
-- fco_wallet_json và fco_admin_account_reset được vá trên thân hàm ĐANG CHẠY nên không làm lùi bản khác. Chạy lại được.
begin;

alter table public.fco_wallets add column if not exists tfc bigint not null default 0 check (tfc >= 0);

create table if not exists public.fco_tfc_ledger (
  id bigserial primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  delta bigint not null,
  balance bigint not null,
  reason text not null,
  detail jsonb not null default '{}',
  actor uuid,
  created_at timestamptz not null default now()
);
create index if not exists fco_tfc_ledger_user on public.fco_tfc_ledger(user_id, created_at desc);
alter table public.fco_tfc_ledger enable row level security;
revoke all on public.fco_tfc_ledger from public, anon, authenticated;

-- Cộng / trừ TFC kèm một dòng sổ cái (thiếu thì báo FCO_NOT_ENOUGH_TFC). Gọi sau fco_wallet_lock.
create or replace function public.fco_apply_tfc(p_uid uuid, p_delta bigint, p_reason text, p_detail jsonb default '{}', p_actor uuid default null) returns bigint
language plpgsql security definer set search_path = '' as $$
declare b bigint;
begin
  if p_delta = 0 then select tfc into b from public.fco_wallets where user_id = p_uid; return b; end if;
  update public.fco_wallets set tfc = tfc + p_delta, updated_at = now()
  where user_id = p_uid and tfc + p_delta >= 0 returning tfc into b;
  if not found then raise exception 'FCO_NOT_ENOUGH_TFC' using errcode = 'P0001'; end if;
  insert into public.fco_tfc_ledger(user_id, delta, balance, reason, detail, actor) values (p_uid, p_delta, b, p_reason, coalesce(p_detail, '{}'), p_actor);
  return b;
end;
$$;
revoke all on function public.fco_apply_tfc(uuid, bigint, text, jsonb, uuid) from public, anon, authenticated;

create or replace function public.fco_tfc_exchange(p_tfc integer) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare uid uuid := public.fco_require_user(); cost bigint;
begin
  if p_tfc is null or p_tfc < 1 or p_tfc > 100000 then raise exception 'FCO_BAD_COUNT' using errcode = '22023'; end if;
  cost := p_tfc::bigint * 100;
  perform public.fco_wallet_lock(uid);
  perform public.fco_apply_fc(uid, -cost, 'tfc', jsonb_build_object('tfc', p_tfc));
  perform public.fco_apply_tfc(uid, p_tfc, 'exchange', jsonb_build_object('fc', cost));
  return public.fco_wallet_json(uid);
end;
$$;
revoke all on function public.fco_tfc_exchange(integer) from public, anon;
grant execute on function public.fco_tfc_exchange(integer) to authenticated;

do $$
declare def text; fixed text;
begin
  def := pg_get_functiondef('public.fco_wallet_json(uuid)'::regprocedure);
  if position('w.tfc' in def) = 0 then
    fixed := regexp_replace(def, '(''stp''\s*,\s*w\.stp\s*,)', '\1' || E'\n    ' || '''tfc'', w.tfc,');
    if fixed = def then raise exception 'không thấy dòng stp trong fco_wallet_json, không vá được'; end if;
    execute fixed;
  end if;
  def := pg_get_functiondef('public.fco_admin_account_reset(uuid, boolean)'::regprocedure);
  if position('fco_apply_tfc' in def) = 0 then
    fixed := regexp_replace(def, '(insert\s+into\s+public\.fco_fc_ledger\s*\()',
      '/* 202612300001: TFC */ if p_reset_fc then perform public.fco_apply_tfc(p_user, -w.tfc, ''reset'', ''{}''::jsonb, admin_id); end if;' || E'\n  ' || '\1');
    if fixed = def then raise exception 'không thấy dòng ghi sổ FC trong fco_admin_account_reset, không vá được'; end if;
    execute fixed;
  end if;
end $$;

notify pgrst, 'reload schema';
commit;
