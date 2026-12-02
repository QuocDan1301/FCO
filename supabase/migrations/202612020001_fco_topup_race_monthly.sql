begin;

-- TOP ĐẶC HUẤN HÀNG THÁNG, 3 CHẶNG (người dùng 2026-12-01: "Tạo cho tôi sự kiện đua top đặc huấn hàng tháng, với 3 chặng, chặng khởi động từ
-- ngày 1/12 đến ngày 10/12, chặng tăng tốc từ ngày 11/12 đến ngày 21/12, chặng tổng kết từ ngày 22/12 đến ngày 31/12").
--   · Mỗi tháng (giờ VN), lặp lại tự động từ tháng 12/2026:
--       chặng 1 Khởi động : 0h ngày 1  → hết ngày 10
--       chặng 2 Tăng tốc  : 0h ngày 11 → hết ngày 21
--       chặng 3 Tổng kết  : 0h ngày 22 → hết ngày cuối tháng
--   · Mỗi chặng một bảng xếp hạng RIÊNG: điểm tính lại từ 0, chỉ cộng FC / BP admin nạp trong khung giờ của chặng. Cách tính điểm, ngưỡng điểm,
--     số hạng có quà lấy từ cài đặt Top Đặc Huấn hiện có (fco_topup_race: points_per_fc 1,5; bp_per_fc; min_points; top_n). Bỏ admin, acc khoá,
--     acc phụ. Bằng điểm thì ai đạt trước xếp trên.
--   · Quà theo chặng: fco_topup_stage_rewards (chặng 1/2/3 × nhóm hạng → quà), dùng chung cho mọi tháng. CHƯA ĐIỀN — điền sau bằng migration
--     khi người dùng gửi quà. Chặng đã hết mà chưa có quà thì chưa trao; điền quà sau vẫn trao được (lần đầu có người mở bảng).
--   · Trao quà: máy chủ tự gửi vào "Quà từ Admin" (fco_admin_gifts, game tự nhận), mỗi người mỗi chặng 1 lần (fco_topup_stage_awarded); chặng đã
--     trao ghi vào fco_topup_stage_settled để lần sau không tính lại (đỡ Disk IO).
--   · fco_topup_top(p_stage) thay bản cũ: không truyền = chặng đang chạy; 1–3 = chặng đó của tháng hiện tại. Trả thêm stage / stages / month.
--     Game cũ gọi không tham số vẫn chạy (hiện chặng đang chạy).
--   · Đợt Top Đặc Huấn cũ (18/11 → hết VQTG) đã xong; bảng / sổ cũ giữ nguyên, không đụng tới.
-- Chạy SAU 202611200001_fco_topup_race_min_points.sql (và 202611220017_fco_sub_accounts.sql). Chạy lại được.

do $$
begin
  if not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'fco_topup_race' and column_name = 'min_points') then
    raise exception 'Chưa chạy 202611200001_fco_topup_race_min_points.sql — chạy file đó trước rồi chạy lại file này.';
  end if;
end $$;

create table if not exists public.fco_topup_stage_rewards (
  stage smallint not null check (stage between 1 and 3),
  rank_from integer not null check (rank_from >= 1),
  rank_to integer not null,
  rewards jsonb not null check (jsonb_typeof(rewards) = 'array'),
  note text not null default '',
  primary key (stage, rank_from),
  check (rank_to >= rank_from)
);
alter table public.fco_topup_stage_rewards enable row level security;
revoke all on public.fco_topup_stage_rewards from public, anon, authenticated;

create table if not exists public.fco_topup_stage_awarded (
  stage_key text not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  rank integer not null,
  points numeric not null,
  rewards jsonb not null,
  at timestamptz not null default now(),
  primary key (stage_key, user_id)
);
alter table public.fco_topup_stage_awarded enable row level security;
revoke all on public.fco_topup_stage_awarded from public, anon, authenticated;

create table if not exists public.fco_topup_stage_settled (
  stage_key text primary key,
  winners integer not null,
  at timestamptz not null default now()
);
alter table public.fco_topup_stage_settled enable row level security;
revoke all on public.fco_topup_stage_settled from public, anon, authenticated;

-- Tháng đầu tiên chạy Top Đặc Huấn hàng tháng (giờ VN).
create or replace function public.fco_topup_stage_first() returns timestamp language sql immutable set search_path = '' as $$ select timestamp '2026-12-01 00:00' $$;
create or replace function public.fco_topup_stage_name(p_idx integer) returns text language sql immutable set search_path = '' as $$
  select case p_idx when 1 then 'Khởi động' when 2 then 'Tăng tốc' else 'Tổng kết' end
$$;

-- Chặng p_idx (1–3) của tháng chứa thời điểm p_at; p_idx null = chặng đang chứa p_at. Khung [starts_at, ends_at).
create or replace function public.fco_topup_stage(p_at timestamptz, p_idx integer default null)
returns table(stage_key text, idx integer, name text, starts_at timestamptz, ends_at timestamptz)
language sql stable set search_path = '' as $$
  with m as (select date_trunc('month', p_at at time zone 'Asia/Ho_Chi_Minh') as m, extract(day from p_at at time zone 'Asia/Ho_Chi_Minh')::int as d),
  i as (select m.m, coalesce(p_idx, case when m.d <= 10 then 1 when m.d <= 21 then 2 else 3 end) as idx from m)
  select to_char(i.m, 'YYYYMM') || '-' || i.idx, i.idx, public.fco_topup_stage_name(i.idx),
    (i.m + case i.idx when 1 then interval '0 day' when 2 then interval '10 day' else interval '21 day' end) at time zone 'Asia/Ho_Chi_Minh',
    (case i.idx when 1 then i.m + interval '10 day' when 2 then i.m + interval '21 day' else i.m + interval '1 month' end) at time zone 'Asia/Ho_Chi_Minh'
  from i where i.idx between 1 and 3
$$;

-- Điểm thô (FC tương đương) của mọi người trong khung giờ: FC admin nạp + BP admin nạp quy đổi (như 202611200001).
create or replace function public.fco_topup_race_amounts_in(p_from timestamptz, p_to timestamptz) returns table(user_id uuid, amount numeric, last_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select x.user_id, sum(x.amt) as amount, max(x.at) as last_at
  from (
    select l.user_id, l.delta::numeric as amt, l.created_at as at
    from public.fco_fc_ledger l
    where l.reason = 'admin' and l.created_at >= p_from and l.created_at < p_to
    union all
    select b.user_id, b.bp::numeric / (select bp_per_fc from public.fco_topup_race where id = 1), b.created_at
    from public.fco_bp_topups b
    where b.created_at >= p_from and b.created_at < p_to
  ) x
  where not exists (select 1 from public.fco_admins a where a.user_id = x.user_id)
    and not exists (select 1 from auth.users u where u.id = x.user_id and u.banned_until > now())
    and not exists (select 1 from public.fco_sub_accounts s where s.user_id = x.user_id)
  group by x.user_id
  having sum(x.amt) > 0
$$;

-- Bảng xếp hạng trong khung giờ: chỉ người đủ ngưỡng điểm, xếp lại từ 1.
create or replace function public.fco_topup_race_rows_in(p_from timestamptz, p_to timestamptz) returns table(user_id uuid, amount numeric, last_at timestamptz, rn bigint)
language sql stable security definer set search_path = '' as $$
  select a.user_id, a.amount, a.last_at, row_number() over (order by a.amount desc, a.last_at, a.user_id) as rn
  from public.fco_topup_race_amounts_in(p_from, p_to) a, public.fco_topup_race r
  where r.id = 1 and a.amount * r.points_per_fc >= r.min_points
$$;

-- Trao quà mọi chặng đã hết, đã có quà, chưa trao (từ tháng 12/2026). Gọi từ fco_topup_top; không khoá khi không có gì để trao.
create or replace function public.fco_topup_stage_settle() returns integer
language plpgsql volatile security definer set search_path = '' as $$
declare st record; n integer := 0; k integer; top integer := (select top_n from public.fco_topup_race where id = 1);
  rate numeric := coalesce((select points_per_fc from public.fco_topup_race where id = 1), 1.5);
begin
  for st in
    select s.* from generate_series(public.fco_topup_stage_first(), date_trunc('month', now() at time zone 'Asia/Ho_Chi_Minh'), interval '1 month') g(m)
      cross join generate_series(1, 3) i(idx)
      cross join lateral public.fco_topup_stage(g.m at time zone 'Asia/Ho_Chi_Minh', i.idx) s
    where s.ends_at <= now()
      and not exists (select 1 from public.fco_topup_stage_settled d where d.stage_key = s.stage_key)
      and exists (select 1 from public.fco_topup_stage_rewards w where w.stage = s.idx)
    order by s.starts_at
  loop
    if not pg_try_advisory_xact_lock(hashtext('fco_topup_stage_settle')) then return n; end if;
    insert into public.fco_topup_stage_awarded (stage_key, user_id, rank, points, rewards)
      select st.stage_key, r.user_id, r.rn::integer, r.amount * rate, w.rewards
      from public.fco_topup_race_rows_in(st.starts_at, st.ends_at) r
      join public.fco_topup_stage_rewards w on w.stage = st.idx and r.rn between w.rank_from and w.rank_to
      where r.rn <= top
      on conflict (stage_key, user_id) do nothing;
    insert into public.fco_admin_gifts (user_id, rewards, note)
      select a.user_id, a.rewards, 'Top Đặc Huấn tháng ' || to_char(st.starts_at at time zone 'Asia/Ho_Chi_Minh', 'MM/YYYY') || ' · chặng ' || st.name || ' · Hạng ' || a.rank
      from public.fco_topup_stage_awarded a
      where a.stage_key = st.stage_key and jsonb_array_length(a.rewards) > 0
        and not exists (select 1 from public.fco_topup_stage_settled d where d.stage_key = st.stage_key);
    get diagnostics k = row_count;
    insert into public.fco_topup_stage_settled (stage_key, winners) values (st.stage_key, k) on conflict (stage_key) do nothing;
    n := n + k;
  end loop;
  return n;
end;
$$;

-- Bảng cho game: chặng đang chạy (hoặc chặng p_stage của tháng hiện tại), top N, hạng / điểm của mình, quà của chặng.
drop function if exists public.fco_topup_top();
create or replace function public.fco_topup_top(p_stage integer default null) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  uid uuid := public.fco_require_user(); top integer := (select top_n from public.fco_topup_race where id = 1);
  rate numeric := coalesce((select points_per_fc from public.fco_topup_race where id = 1), 1.5);
  floor_pts numeric := coalesce((select min_points from public.fco_topup_race where id = 1), 0);
  cur record; st record; my_rank bigint; my_amount numeric;
begin
  if p_stage is not null and p_stage not between 1 and 3 then raise exception 'FCO_BAD_REQUEST' using errcode = '22023'; end if;
  perform public.fco_topup_stage_settle();
  select * into cur from public.fco_topup_stage(now());
  select * into st from public.fco_topup_stage(now(), coalesce(p_stage, cur.idx));
  if st.starts_at <= now() then
    select r.rn into my_rank from public.fco_topup_race_rows_in(st.starts_at, st.ends_at) r where r.user_id = uid;
    select a.amount into my_amount from public.fco_topup_race_amounts_in(st.starts_at, st.ends_at) a where a.user_id = uid;
  end if;
  return jsonb_build_object(
    'startsAt', (extract(epoch from st.starts_at) * 1000)::bigint,
    'endsAt', (extract(epoch from st.ends_at) * 1000)::bigint,
    'ended', now() >= st.ends_at,
    'upcoming', now() < st.starts_at,
    'topN', top, 'pointsPerFc', rate, 'minPoints', floor_pts,
    'stage', jsonb_build_object('index', st.idx, 'name', st.name, 'key', st.stage_key),
    'current', cur.idx,
    'month', to_char(cur.starts_at at time zone 'Asia/Ho_Chi_Minh', 'MM/YYYY'),
    'stages', (select jsonb_agg(jsonb_build_object('index', s.idx, 'name', s.name, 'startsAt', (extract(epoch from s.starts_at) * 1000)::bigint,
        'endsAt', (extract(epoch from s.ends_at) * 1000)::bigint) order by s.idx)
      from generate_series(1, 3) i(idx) cross join lateral public.fco_topup_stage(now(), i.idx) s),
    'top', case when st.starts_at > now() then '[]'::jsonb else coalesce((select jsonb_agg(jsonb_build_object('rank', r.rn, 'name', public.fco_public_name(r.user_id),
        'points', r.amount * rate, 'mine', r.user_id = uid, 'effect', public.fco_name_effect(r.user_id), 'club', public.fco_club_logo(r.user_id)) order by r.rn)
      from public.fco_topup_race_rows_in(st.starts_at, st.ends_at) r where r.rn <= top), '[]'::jsonb) end,
    'me', jsonb_build_object('rank', my_rank, 'points', coalesce(my_amount, 0) * rate),
    'rewards', coalesce((select jsonb_agg(jsonb_build_object('from', rank_from, 'to', rank_to, 'rewards', rewards, 'note', note) order by rank_from)
      from public.fco_topup_stage_rewards where stage = st.idx), '[]'::jsonb),
    'awarded', exists (select 1 from public.fco_topup_stage_awarded a where a.stage_key = st.stage_key and a.user_id = uid));
end;
$$;

revoke all on function public.fco_topup_stage_first(), public.fco_topup_stage_name(integer), public.fco_topup_stage(timestamptz, integer),
  public.fco_topup_race_amounts_in(timestamptz, timestamptz), public.fco_topup_race_rows_in(timestamptz, timestamptz),
  public.fco_topup_stage_settle() from public, anon, authenticated;
revoke all on function public.fco_topup_top(integer) from public, anon;
grant execute on function public.fco_topup_top(integer) to authenticated;

-- Kiểm tra: 3 chặng tháng này và top 10 chặng đang chạy.
select s.idx, s.name, s.starts_at at time zone 'Asia/Ho_Chi_Minh' as bat_dau, s.ends_at at time zone 'Asia/Ho_Chi_Minh' as ket_thuc
from generate_series(1, 3) i(idx) cross join lateral public.fco_topup_stage(now(), i.idx) s;

commit;