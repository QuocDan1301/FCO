begin;

-- VÒNG QUAY QUÀ GLXH: LỊCH SỬ ĐÃ NHẬN (người dùng 2026-12-17: "Thêm lịch sử đã nhận").
--   · Mỗi lần bấm quay (1 … 50 lượt) ghi 1 dòng: lúc quay, số lượt, ô trúng, quà từng lượt — đúng quà lúc quay (đổi luật quà sau này
--     không làm sai lịch sử). Giữ 100 lần quay gần nhất mỗi tài khoản (giống G.O.A.T, 202612100016_fco_goat_history.sql).
--   · fco_glxh_wheel_spin như 202612170002_fco_glxh_wheel.sql, thêm ghi lịch sử. Lượt quay trước file này không có trong lịch sử
--     (quà vẫn nằm trong Lịch sử kho thẻ của game, mục "Vòng quay GLXH").
--   · fco_glxh_wheel_history(): 100 dòng mới nhất của tài khoản đang đăng nhập, mới nhất trước.
-- Khớp src/glxh-wheel.ts (WheelHistRow), src/GlxhWheel.tsx — tests/glxh-wheel.test.ts, supabase/tests/fco-glxh-wheel.pglite.mjs.
-- Chạy SAU 202612170003_fco_glxh_wheel_prizes.sql. Chạy lại được.

create table if not exists public.fco_glxh_wheel_log (
  id bigserial primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  count integer not null check (count between 1 and 50),
  cells jsonb not null default '[]' check (jsonb_typeof(cells) = 'array'),
  rewards jsonb not null default '[]' check (jsonb_typeof(rewards) = 'array'),
  at timestamptz not null default now()
);
create index if not exists fco_glxh_wheel_log_user on public.fco_glxh_wheel_log(user_id, id desc);
alter table public.fco_glxh_wheel_log enable row level security;
revoke all on public.fco_glxh_wheel_log from public, anon, authenticated;
revoke all on sequence public.fco_glxh_wheel_log_id_seq from public, anon, authenticated;

create or replace function public.fco_glxh_wheel_log_add(p_uid uuid, p_count integer, p_cells jsonb, p_rewards jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare cut bigint;
begin
  if p_uid is null then return; end if;
  insert into public.fco_glxh_wheel_log (user_id, count, cells, rewards) values (p_uid, p_count, coalesce(p_cells, '[]'), coalesce(p_rewards, '[]'));
  select id into cut from public.fco_glxh_wheel_log where user_id = p_uid order by id desc offset 100 limit 1;
  if cut is not null then delete from public.fco_glxh_wheel_log where user_id = p_uid and id <= cut; end if;
end;
$$;

create or replace function public.fco_glxh_wheel_history() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('at', l.at, 'count', l.count, 'cells', l.cells, 'rewards', l.rewards) order by l.id desc), '[]'::jsonb)
  from (select * from public.fco_glxh_wheel_log where user_id = public.fco_require_user() order by id desc limit 100) l
$$;

-- Như 202612170002_fco_glxh_wheel.sql + ghi lịch sử (fco_glxh_wheel_log_add).
create or replace function public.fco_glxh_wheel_spin(p_count integer) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := public.fco_require_user(); w public.fco_wallets; st public.fco_glxh_wheel; rules jsonb := public.fco_glxh_wheel_rules();
  n integer := jsonb_array_length(rules->'prizes'); k integer; cell integer; cells jsonb := '[]'; got jsonb := '[]'; granted jsonb;
begin
  if p_count is null or p_count < 1 or p_count > (rules->>'maxSpin')::integer then raise exception 'FCO_BAD_COUNT' using errcode = '22023'; end if;
  -- Khoá ví trước (cùng thứ tự khoá với các sự kiện khác): mọi lần quay của một tài khoản chạy lần lượt.
  w := public.fco_wallet_lock(uid);
  select * into st from public.fco_glxh_wheel where user_id = uid for update;
  if not found or st.spins < p_count then raise exception 'FCO_WHEEL_NO_SPINS' using errcode = 'P0001'; end if;
  for k in 1 .. p_count loop
    -- Ô có −ln(U) / trọng số nhỏ nhất ⇒ P(ô i) = w_i / Σ w.
    select c into cell from generate_series(0, n - 1) c
     order by -ln(1 - random()) / greatest(coalesce((rules->'weights'->>c)::numeric, 0), 1e-12) limit 1;
    cells := cells || to_jsonb(cell);
    got := got || jsonb_build_array(rules->'prizes'->cell);
  end loop;
  update public.fco_glxh_wheel set spins = spins - p_count, used = used + p_count, updated_at = now() where user_id = uid;
  perform public.fco_glxh_wheel_log_add(uid, p_count, cells, got);
  granted := public.fco_inv_grant(uid, got, 'event', 'Vòng quay GLXH · quay ' || p_count || ' lần', public.fco_inv_reward_text(got));
  return jsonb_build_object('cells', cells, 'rewards', got, 'save', granted, 'state', public.fco_glxh_wheel_view(uid));
end;
$$;

revoke all on function public.fco_glxh_wheel_log_add(uuid, integer, jsonb, jsonb) from public, anon, authenticated;
revoke all on function public.fco_glxh_wheel_history(), public.fco_glxh_wheel_spin(integer) from public, anon;
grant execute on function public.fco_glxh_wheel_history(), public.fco_glxh_wheel_spin(integer) to authenticated;

commit;
