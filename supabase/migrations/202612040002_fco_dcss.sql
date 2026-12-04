begin;

-- Sự kiện Đường chuyền siêu sao (2026-12-04) — LƯỢT CHƠI theo luật người dùng: bấm chơi → 1 trong 2 thủ môn chuyền bóng lên, các cầu thủ
-- (mỗi cầu thủ = một xu màu) chuyền qua lại tối đa 3 đường chuyền rồi ngẫu nhiên một cầu thủ sút vào khung thành đối phương; xu nào sút
-- thì nhận quà ở hàng xu đó, trúng mức điểm nào là ngẫu nhiên, điểm càng cao càng khó trúng.
-- Chạy SAU 202612040001_fco_season_ml.sql. Chạy lại được (chạy lại thì bảng tỷ lệ trở về số trong file này).
--
-- Máy chủ quyết định xu sút (fco_dcss_discs.disc_weight, phần trăm) và mức điểm (weights, phần triệu trong từng xu — giảm dần theo điểm);
-- đường chuyền chỉ là hình diễn hoạt trên máy người chơi. Người dùng KHÔNG cho con số tỷ lệ: bảng dưới sinh bởi scripts/dcss-odds.py
-- theo tiền lệ Cờ tỷ phú (giá trị TB mỗi lượt ~120M BP, FC trả ra ~0,12 FC / lượt, điểm TB ~1,5 / lượt → 1.500 điểm ≈ 1.000 lượt).
--   Tỷ lệ theo mức điểm: 1 điểm 74,98 % · 2 điểm 11,55 % · 3 điểm 8,34 % · 5 điểm 5,06 % · 10 điểm 0,048 % · 20 điểm 0,034 %.
-- Giá (bảng Hướng dẫn trong game): lượt ĐẦU TIÊN của mỗi tài khoản 10 FC; sau đó 1 / 10 / 50 / 100 lượt = 20 / 190 / 900 / 1.800 FC. Chỉ FC.
-- CHƯA làm ở migration này: lượt miễn phí / nhiệm vụ, lượt chơi đặc biệt, vật phẩm, voucher, thẻ chiến thuật, quà mốc tích lũy, BXH,
-- Giải đặc biệt / mini đặc biệt, Tuyển chọn — điểm mới chỉ được cộng dồn (fco_dcss_players.points).
-- Sự kiện đóng (fco_dcss_state.open = false) thì chỉ admin (đã nhập mã 2 lớp) chơi được để thử; mở:
--   update public.fco_dcss_state set open = true where id = 1;   và đặt EVENT_DCSS_ENABLED = true trong src/config.ts.
-- Sổ FC: 'dcss' (trả lượt), 'dcss_win' (quà FC). BP / gói vào kho máy chủ qua fco_inv_grant.

-- Gói quà trên bảng phải có trên máy chủ trước (kho máy chủ mở gói theo dữ liệu đã đồng bộ).
do $$
begin
  if (select count(*) from public.fco_cat_packs where id in ('dcss-top80-lwb-8', 'dcss-114-n7le-8', 'dcss-n7-all-8', 'dcss-top200-chr-11', 'dcss-top100-lwbbgc-8', 'dcss-le50-8', 'dcss-122-usp-56', 'dcss-109-n7lw-8', 'dcss-wb30-8', 'dcss-top200-lwbbgc-8', 'dcss-top125-lwb-8', 'dcss-112-bgc-9', 'dcss-top325-lwbb-8', 'dcss-107-n7lw-8', 'dcss-bdo20-8', 'dcss-105-mix-78', 'dcss-107-mix-78', 'dcss-bld20-9', 'dcss-118-dus-5', 'dcss-108-lwb-8', 'dcss-gru30-9', 'dcss-117-dus-5', 'dcss-108-lwbbgc-8', 'dcss-icontm-all')) < 24 then
    raise exception 'Chưa có các gói dcss-* trên máy chủ: đưa bản game mới lên → Quản trị FC → Đồng bộ dữ liệu, rồi chạy lại migration này.';
  end if;
end $$;

create table if not exists public.fco_dcss_discs (
  idx smallint primary key check (idx between 1 and 8),
  id text not null unique,
  rewards jsonb not null check (jsonb_typeof(rewards) = 'array' and jsonb_array_length(rewards) = 6),
  weights integer[] not null check (array_length(weights, 1) = 6 and 0 < all(weights)),
  disc_weight integer not null check (disc_weight > 0)
);
create table if not exists public.fco_dcss_state (
  id integer primary key default 1 check (id = 1),
  open boolean not null default false
);
-- Tiến trình từng tài khoản: tổng điểm tích lũy, số lượt đã chơi, đã dùng giá lượt đầu chưa.
create table if not exists public.fco_dcss_players (
  user_id uuid primary key references auth.users(id) on delete cascade,
  points integer not null default 0 check (points >= 0),
  plays integer not null default 0 check (plays >= 0),
  first_done boolean not null default false,
  updated_at timestamptz not null default now()
);
alter table public.fco_dcss_discs enable row level security;
alter table public.fco_dcss_state enable row level security;
alter table public.fco_dcss_players enable row level security;
revoke all on public.fco_dcss_discs, public.fco_dcss_state, public.fco_dcss_players from anon, authenticated;
insert into public.fco_dcss_state (id, open) values (1, false) on conflict (id) do nothing;

-- Quà 8 xu theo Tài liệu/quaracdcss.xlsx, khớp src/dcss-prizes.ts (tests/dcss.test.ts so khớp); mỗi hàng xếp theo mức điểm 1, 2, 3, 5, 10, 20.
-- weights: phần triệu trong xu; disc_weight: phần trăm xu sút (sinh bởi scripts/dcss-odds.py).
insert into public.fco_dcss_discs (idx, id, rewards, weights, disc_weight) values
  (1, 'cyan', '[{"bp":400000000},{"pack":"dcss-top80-lwb-8","count":1},{"bp":600000000},{"pack":"dcss-114-n7le-8","count":1},{"fc":1500},{"pack":"dcss-n7-all-8","count":1}]', '{963405,14761,11809,9447,321,257}', 1),
  (2, 'red', '[{"bp":180000000},{"pack":"dcss-top200-chr-11","count":1},{"bp":300000000},{"pack":"dcss-top100-lwbbgc-8","count":1},{"fc":1300},{"pack":"dcss-le50-8","count":1}]', '{941589,30940,24752,2426,163,130}', 2),
  (3, 'yellow', '[{"bp":140000000},{"pack":"dcss-122-usp-56","count":1},{"bp":240000000},{"pack":"dcss-109-n7lw-8","count":1},{"fc":1100},{"pack":"dcss-wb30-8","count":1}]', '{980953,7691,6153,4922,156,125}', 4),
  (4, 'violet', '[{"bp":130000000},{"pack":"dcss-top200-lwbbgc-8","count":1},{"bp":200000000},{"pack":"dcss-top125-lwb-8","count":1},{"fc":900},{"pack":"dcss-112-bgc-9","count":1}]', '{983320,7627,6102,2631,178,142}', 5),
  (5, 'orange', '[{"bp":90000000},{"pack":"dcss-top325-lwbb-8","count":1},{"bp":120000000},{"pack":"dcss-107-n7lw-8","count":1},{"fc":700},{"pack":"dcss-bdo20-8","count":1}]', '{936081,26048,20839,16671,201,160}', 12),
  (6, 'pink', '[{"bp":64000000},{"pack":"dcss-105-mix-78","count":1},{"bp":80000000},{"pack":"dcss-107-mix-78","count":1},{"fc":500},{"pack":"dcss-bld20-9","count":1}]', '{469363,258151,178359,93873,141,113}', 32),
  (7, 'green', '[{"bp":56000000},{"pack":"dcss-118-dus-5","count":1},{"bp":70000000},{"pack":"dcss-108-lwb-8","count":1},{"fc":300},{"pack":"dcss-gru30-9","count":1}]', '{900235,40653,32522,26018,450,122}', 18),
  (8, 'blue', '[{"bp":50000000},{"pack":"dcss-117-dus-5","count":1},{"bp":60000000},{"pack":"dcss-108-lwbbgc-8","count":1},{"fc":100},{"pack":"dcss-icontm-all","count":1}]', '{801260,80564,64451,51561,1202,962}', 26)
on conflict (idx) do update set id = excluded.id, rewards = excluded.rewards, weights = excluded.weights, disc_weight = excluded.disc_weight;

-- Hằng số (src/dcss-play.ts DCSS_RULES ghi cùng số — tests/dcss.test.ts so khớp).
create or replace function public.fco_dcss_rules() returns jsonb language sql immutable set search_path = '' as $$
  select jsonb_build_object(
    'prices', '[{"count":1,"price":20},{"count":10,"price":190},{"count":50,"price":900},{"count":100,"price":1800}]'::jsonb,
    'firstPrice', 10,                         -- lượt đầu tiên của mỗi tài khoản (chỉ khi mua 1 lượt)
    'points', '[1,2,3,5,10,20]'::jsonb)       -- điểm của từng ô quà trong hàng xu
$$;

-- Admin xem trước khi sự kiện còn đóng phải có mã 2 lớp (như fco_ctp_open sau 202612020003).
create or replace function public.fco_dcss_open() returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce((select open from public.fco_dcss_state where id = 1), false)
      or (exists (select 1 from public.fco_admins a where a.user_id = auth.uid()) and coalesce(auth.jwt()->>'aal', '') = 'aal2')
$$;

create or replace function public.fco_dcss_view(p_uid uuid) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'points', coalesce((select points from public.fco_dcss_players where user_id = p_uid), 0),
    'plays', coalesce((select plays from public.fco_dcss_players where user_id = p_uid), 0),
    'firstDone', coalesce((select first_done from public.fco_dcss_players where user_id = p_uid), false))
$$;

create or replace function public.fco_dcss_config() returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare uid uuid := public.fco_require_user();
begin
  return jsonb_build_object('open', public.fco_dcss_open(), 'rules', public.fco_dcss_rules(), 'state', public.fco_dcss_view(uid));
end;
$$;

-- Chơi p_count lượt bằng FC (1 / 10 / 50 / 100). Mỗi lượt: chọn xu sút theo disc_weight, rồi ô quà trong hàng xu theo weights.
create or replace function public.fco_dcss_play(p_count integer) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := public.fco_require_user(); w public.fco_wallets; st public.fco_dcss_players; rules jsonb := public.fco_dcss_rules();
  price integer; ws integer[]; k integer; d public.fco_dcss_discs; slot integer; reward jsonb; pts integer; pts_won integer := 0;
  shots jsonb := '[]'; grants jsonb := '[]'; fc_won bigint := 0; granted jsonb;
begin
  if not public.fco_dcss_open() then raise exception 'FCO_EVENT_CLOSED' using errcode = 'P0001'; end if;
  select (p->>'price')::integer into price from jsonb_array_elements(rules->'prices') p where (p->>'count')::integer = p_count;
  if price is null then raise exception 'FCO_BAD_COUNT' using errcode = '22023'; end if;
  -- Khoá ví trước: mọi lượt chơi của một tài khoản chạy lần lượt.
  w := public.fco_wallet_lock(uid);
  insert into public.fco_dcss_players (user_id) values (uid) on conflict (user_id) do nothing;
  select * into st from public.fco_dcss_players where user_id = uid for update;
  if p_count = 1 and not st.first_done then price := (rules->>'firstPrice')::integer; end if;
  perform public.fco_apply_fc(uid, -price, 'dcss', jsonb_build_object('count', p_count));
  select array_agg(disc_weight order by idx) into ws from public.fco_dcss_discs;
  for i in 1 .. p_count loop
    k := public.fco_bilac_pick(array_length(ws, 1), ws) + 1;
    select * into d from public.fco_dcss_discs where idx = k;
    slot := public.fco_bilac_pick(6, d.weights);
    reward := d.rewards -> slot;
    pts := (rules->'points'->>slot)::integer;
    pts_won := pts_won + pts;
    if reward ? 'fc' then fc_won := fc_won + (reward->>'fc')::bigint; end if;
    grants := grants || jsonb_build_array(reward);
    shots := shots || jsonb_build_array(jsonb_build_object('disc', d.id, 'slot', slot, 'points', pts, 'reward', reward));
  end loop;
  update public.fco_dcss_players set points = points + pts_won, plays = plays + p_count, first_done = true, updated_at = now() where user_id = uid;
  if fc_won > 0 then perform public.fco_apply_fc(uid, fc_won, 'dcss_win', jsonb_build_object('count', p_count)); end if;
  granted := public.fco_inv_grant(uid, grants, 'event', 'Đường chuyền siêu sao · ' || p_count || ' lượt',
    coalesce(nullif(public.fco_inv_reward_text(grants), ''), 'Không có quà') || ' · +' || pts_won || ' điểm · −' || public.fco_inv_money(price) || ' FC');
  return jsonb_build_object('plays', shots, 'paid', price, 'state', public.fco_dcss_view(uid), 'wallet', public.fco_wallet_json(uid), 'save', granted);
end;
$$;

revoke all on function public.fco_dcss_rules(), public.fco_dcss_open(), public.fco_dcss_view(uuid) from public, anon, authenticated;
revoke all on function public.fco_dcss_config(), public.fco_dcss_play(integer) from public, anon;
grant execute on function public.fco_dcss_config(), public.fco_dcss_play(integer) to authenticated;

commit;