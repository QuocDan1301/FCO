begin;

-- VÒNG QUAY QUÀ GLXH (người dùng 2026-12-17: "mỗi ngày người chơi thắng 1 trận sẽ nhận 1 lượt quay vòng quay quà, phần quà là: 100B (tỉ lệ 40%),
-- 200B BP (tỉ lệ 19%), 1000B BP (tỉ lệ 5%), Gói EL 132+ (tỉ lệ 10%), Gói MY 132+ (10%), Gói PRX All (1%), 500B BP (10%), Gói IP All +8 (5%)";
-- chọn: tính trận Xếp hạng giả lập (GLXH), tạo gói MY 132+ mới, lượt chưa quay cộng dồn; rồi "Giới hạn mỗi ngày nhận 50 lượt").
--   · Mỗi trận GLXH THẮNG (bàn thắng > bàn thua) cộng 1 lượt quay; mỗi ngày (giờ VN) nhận tối đa dailyCap = 50 lượt. Lượt chưa quay giữ lại
--     qua các ngày (không giới hạn tồn). Hoà / thua / bỏ trận không có lượt. Acc phụ không nhận (GLXH vốn đã chặn acc phụ).
--   · Trigger AFTER INSERT trên fco_ranked_matches (mọi đường chốt trận — fco_ranked_finish / fco_ranked_resolve — đều ghi bảng này).
--     Chỉ tính trận chốt SAU khi chạy file này. Trigger lỗi thì bỏ qua (chỉ cảnh báo) để không làm hỏng việc chốt trận GLXH.
--   · Quay 1 … 50 lượt một lần (fco_glxh_wheel_spin): máy chủ chọn ô theo trọng số, trừ lượt, cộng quà vào kho máy chủ (fco_inv_grant).
--     Gói quà riêng của vòng quay (src/packs.json, tiền tố vqgl-): vqgl-el132 (EL 132+), vqgl-my132 (MY 132+, gói mới), vqgl-pxr-all
--     (PXR All), vqgl-ip-all-8 (IP All +8, chỉ định mọi cầu thủ cùng tỷ lệ, thẻ +8). Sau khi đẩy bản game, admin phải Đồng bộ dữ liệu
--     để máy chủ có 4 gói này (mở gói cần danh mục máy chủ).
--   · "Gói PRX All" trong yêu cầu hiểu là Gói PXR All (mùa PHOENIX RISING).
-- Khớp src/glxh-wheel.ts — tests/glxh-wheel.test.ts, supabase/tests/fco-glxh-wheel.pglite.mjs. Chạy SAU 202612170001_fco_pk_cup_min_humans.sql.
-- Chạy lại được.

create table if not exists public.fco_glxh_wheel (
  user_id uuid primary key references auth.users(id) on delete cascade,
  spins integer not null default 0 check (spins >= 0),      -- lượt còn quay được (cộng dồn)
  earn_day date,                                              -- ngày (giờ VN) của bộ đếm earned
  earned integer not null default 0 check (earned >= 0),     -- lượt đã nhận trong earn_day
  used bigint not null default 0 check (used >= 0),          -- tổng lượt đã quay
  updated_at timestamptz not null default now()
);
alter table public.fco_glxh_wheel enable row level security;
revoke all on public.fco_glxh_wheel from public, anon, authenticated;

-- Thứ tự ô = thứ tự trên vòng quay (theo chiều kim đồng hồ từ đỉnh). Trọng số tổng 100 ⇒ đúng tỉ lệ %.
create or replace function public.fco_glxh_wheel_rules() returns jsonb language sql immutable set search_path = '' as $$
  select '{"dailyCap": 50, "maxSpin": 50,
    "prizes": [{"bp": 100000000000}, {"bp": 200000000000}, {"bp": 1000000000000}, {"pack": "vqgl-el132", "count": 1},
               {"pack": "vqgl-my132", "count": 1}, {"pack": "vqgl-pxr-all", "count": 1}, {"bp": 500000000000}, {"pack": "vqgl-ip-all-8", "count": 1}],
    "weights": [40, 19, 5, 10, 10, 1, 10, 5]}'::jsonb
$$;

-- Thắng 1 trận GLXH → +1 lượt (tối đa dailyCap lượt nhận mỗi ngày).
create or replace function public.fco_glxh_wheel_on_win() returns trigger
language plpgsql security definer set search_path = '' as $$
declare today date; cap integer;
begin
  if new.goals_for <= new.goals_against then return new; end if;
  begin
    if public.fco_is_sub(new.user_id) then return new; end if;
    today := public.fco_today();
    cap := (public.fco_glxh_wheel_rules()->>'dailyCap')::integer;
    insert into public.fco_glxh_wheel as w (user_id, spins, earn_day, earned) values (new.user_id, 1, today, 1)
    on conflict (user_id) do update set
      spins = w.spins + case when w.earn_day is distinct from today or w.earned < cap then 1 else 0 end,
      earned = case when w.earn_day is distinct from today then 1 else least(w.earned + 1, cap) end,
      earn_day = today, updated_at = now();
  exception when others then
    raise warning 'fco_glxh_wheel_on_win: %', sqlerrm;
  end;
  return new;
end;
$$;
drop trigger if exists fco_glxh_wheel_win on public.fco_ranked_matches;
create trigger fco_glxh_wheel_win after insert on public.fco_ranked_matches for each row execute function public.fco_glxh_wheel_on_win();

create or replace function public.fco_glxh_wheel_view(p_uid uuid) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('spins', coalesce(w.spins, 0),
    'earnedToday', case when w.earn_day = public.fco_today() then w.earned else 0 end,
    'used', coalesce(w.used, 0),
    'cap', (public.fco_glxh_wheel_rules()->>'dailyCap')::integer)
  from (select 1) x left join public.fco_glxh_wheel w on w.user_id = p_uid
$$;

-- Trạng thái của tôi + luật (quà, trọng số) để game vẽ vòng quay.
create or replace function public.fco_glxh_wheel_state() returns jsonb language plpgsql security definer set search_path = '' as $$
declare uid uuid := public.fco_require_user(); r jsonb := public.fco_glxh_wheel_rules();
begin
  return public.fco_glxh_wheel_view(uid) || jsonb_build_object('prizes', r->'prizes', 'weights', r->'weights', 'maxSpin', r->'maxSpin');
end;
$$;

-- Quay p_count lượt (1 … maxSpin). cells = ô trúng theo thứ tự, rewards = quà từng lượt, save = kho máy chủ sau khi cộng
-- (null nếu kho chưa lên máy chủ → game tự cộng như các sự kiện khác).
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
  granted := public.fco_inv_grant(uid, got, 'event', 'Vòng quay GLXH · quay ' || p_count || ' lần', public.fco_inv_reward_text(got));
  return jsonb_build_object('cells', cells, 'rewards', got, 'save', granted, 'state', public.fco_glxh_wheel_view(uid));
end;
$$;

revoke all on function public.fco_glxh_wheel_rules(), public.fco_glxh_wheel_on_win(), public.fco_glxh_wheel_view(uuid) from public, anon, authenticated;
revoke all on function public.fco_glxh_wheel_state(), public.fco_glxh_wheel_spin(integer) from public, anon;
grant execute on function public.fco_glxh_wheel_state(), public.fco_glxh_wheel_spin(integer) to authenticated;

commit;
