begin;

-- Sự kiện G.O.A.T (2026-12-09) — nút QUAY dưới bảng lục giác 10 ô (người dùng: "có nút quay ở bên dưới, quay vào ô nào thì lần sau sẽ không
-- quay vào ô đó nữa, hãy canh làm sao sau khi quay trúng hết 10 ô thì số fc phải tốn là 10k fc").
--   · Mỗi lượt quay trả FC rồi máy chủ chọn ngẫu nhiên (đều nhau) 1 ô trong các ô CHƯA trúng của vòng hiện tại → đúng 10 lượt là trúng hết 10 ô.
--   · Giá tăng dần theo số ô đã trúng trong vòng: 100 · 200 · 400 · 600 · 800 · 1.000 · 1.200 · 1.500 · 2.000 · 2.200 FC = 10.000 FC cả vòng
--     (cách chia do tôi tự đặt; khớp GOAT_PRICES ở src/goat-play.ts — tests/goat.test.ts so khớp). Trúng ô thứ 10 thì sang vòng mới (bảng trống lại, giá về 100).
--   · CHƯA có quà trong ô (người dùng chưa gửi): lượt quay mới chỉ đánh dấu ô. Thêm quà ở migration sau.
-- Sự kiện đóng (fco_goat_state.open = false) thì chỉ admin (đã nhập mã 2 lớp) quay được để thử; mở:
--   update public.fco_goat_state set open = true where id = 1;   và đặt EVENT_GOAT_ENABLED = true trong src/config.ts.
-- Sổ FC: 'goat' (trả lượt quay). Chạy sau 202612090005_fco_market_tax_at_claim.sql. Chạy lại được.

create table if not exists public.fco_goat_state (
  id integer primary key default 1 check (id = 1),
  open boolean not null default false
);
-- Tiến trình từng tài khoản: vòng hiện tại, các ô đã trúng trong vòng (0–9, theo thứ tự trúng), tổng lượt / FC đã trả.
create table if not exists public.fco_goat_players (
  user_id uuid primary key references auth.users(id) on delete cascade,
  round integer not null default 1 check (round >= 1),
  hits smallint[] not null default '{}',
  spins integer not null default 0 check (spins >= 0),
  spent bigint not null default 0 check (spent >= 0),
  updated_at timestamptz not null default now()
);
alter table public.fco_goat_state enable row level security;
alter table public.fco_goat_players enable row level security;
revoke all on public.fco_goat_state, public.fco_goat_players from anon, authenticated;
insert into public.fco_goat_state (id, open) values (1, false) on conflict (id) do nothing;

create or replace function public.fco_goat_rules() returns jsonb language sql immutable set search_path = '' as $$
  select jsonb_build_object('cells', 10, 'prices', '[100,200,400,600,800,1000,1200,1500,2000,2200]'::jsonb)
$$;

-- Admin xem trước khi sự kiện còn đóng phải có mã 2 lớp (như fco_dcss_open).
create or replace function public.fco_goat_open() returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce((select open from public.fco_goat_state where id = 1), false)
      or (exists (select 1 from public.fco_admins a where a.user_id = auth.uid()) and coalesce(auth.jwt()->>'aal', '') = 'aal2')
$$;

create or replace function public.fco_goat_view(p_uid uuid) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'round', coalesce(p.round, 1), 'hits', coalesce(to_jsonb(p.hits), '[]'::jsonb), 'spins', coalesce(p.spins, 0), 'spent', coalesce(p.spent, 0))
  from (select 1) one left join public.fco_goat_players p on p.user_id = p_uid
$$;

create or replace function public.fco_goat_config() returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare uid uuid := public.fco_require_user();
begin
  return jsonb_build_object('open', public.fco_goat_open(), 'rules', public.fco_goat_rules(), 'state', public.fco_goat_view(uid));
end;
$$;

-- Quay 1 lượt: giá theo số ô đã trúng, chọn đều 1 ô chưa trúng; trúng đủ 10 ô thì sang vòng mới.
create or replace function public.fco_goat_spin() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := public.fco_require_user(); w public.fco_wallets; st public.fco_goat_players; rules jsonb := public.fco_goat_rules();
  n integer := (rules->>'cells')::integer; price integer; cell smallint; done boolean;
begin
  if not public.fco_goat_open() then raise exception 'FCO_EVENT_CLOSED' using errcode = 'P0001'; end if;
  -- Khoá ví trước: mọi lượt quay của một tài khoản chạy lần lượt.
  w := public.fco_wallet_lock(uid);
  insert into public.fco_goat_players (user_id) values (uid) on conflict (user_id) do nothing;
  select * into st from public.fco_goat_players where user_id = uid for update;
  price := (rules->'prices'->>coalesce(cardinality(st.hits), 0))::integer;
  perform public.fco_apply_fc(uid, -price, 'goat', jsonb_build_object('round', st.round, 'spin', cardinality(st.hits) + 1));
  select c::smallint into cell from generate_series(0, n - 1) c where not (c::smallint = any(st.hits)) order by random() limit 1;
  done := cardinality(st.hits) + 1 >= n;
  update public.fco_goat_players set
    hits = case when done then '{}' else hits || cell end,
    round = case when done then round + 1 else round end,
    spins = spins + 1, spent = spent + price, updated_at = now()
  where user_id = uid;
  return jsonb_build_object('cell', cell, 'paid', price, 'done', done, 'round', st.round,
    'state', public.fco_goat_view(uid), 'wallet', public.fco_wallet_json(uid));
end;
$$;

revoke all on function public.fco_goat_rules(), public.fco_goat_open(), public.fco_goat_view(uuid) from public, anon, authenticated;
revoke all on function public.fco_goat_config(), public.fco_goat_spin() from public, anon;
grant execute on function public.fco_goat_config(), public.fco_goat_spin() to authenticated;

notify pgrst, 'reload schema';

commit;
