begin;

-- SỰ KIỆN TUYỂN CHỌN SIÊU SAO — MÁY CHỦ (người dùng 2026-12-18: "Nối máy chủ cho sự kiện tuyển chọn siêu sao"). Chạy SAU 202612180004_fco_bilac_hide.sql.
-- Cần: 202612040010_fco_dcss_draft.sql (danh sách Tuyển chọn), 202612170002_fco_glxh_wheel.sql (bảng trận GLXH). Chạy lại được.
-- Luật theo hướng dẫn người dùng gửi (src/TcssGuide.tsx) + danh-sach-qua.md (quà ở src/tcss-prizes.ts, gói tc-* / tcm-* trong src/packs.json):
--   · Giá: lượt chơi đầu tiên 10 FC, 1 lượt 20 FC, 10 lượt 190, 50 lượt 900, 100 lượt 1.800 (sổ FC 'tcss'; quà FC 'tcss_win').
--   · Mỗi lượt cầu thủ số 7 sút vào 1 trong 6 bệ có quà → nhận 1 ô quà ngẫu nhiên của bệ + điểm bệ (vàng 20, xanh lá 10, xanh dương 6, cam 3, xanh ngọc 2, hồng 1).
--     Bóng X2 (tím): quà gấp đôi; bóng FREE: +1 lượt miễn phí. Bệ đỏ = cầu thủ siêu phẩm: Giải đặc biệt (cả quỹ, +100 điểm) / Giải mini (1/10 quỹ, +50 điểm).
--   · Quỹ Jackpot FC CHUNG (fco_jackpot, như Cờ tỷ phú / Đường chuyền siêu sao): mỗi lượt góp 1 FC; Giải đặc biệt 1 lần / ngày, Giải mini 2 lần / 24 giờ;
--     quỹ từ 10.000 FC mới nổ; Mini trúng thì trừ thẳng vào quỹ. Acc phụ không góp, không trúng.
--   · TỶ LỆ (TÔI CHỌN — người dùng chưa chốt): bệ vàng 3, xanh lá 7, xanh dương 12, cam 22, xanh ngọc 26, hồng 30 (≈ 3,5 điểm / lượt); X2 8 %, FREE 5 %;
--     Giải đặc biệt 0,03 % / lượt, Giải mini 0,2 % / lượt (như DCSS); trọng số ô quà + vòng quay trong fco_tcss_data() (scripts/tcss-sql-data.mts).
--   · Thẻ cơ hội: một lần chơi quay 2 bộ quà, HLV chọn 1 (fco_tcss_choose). Thẻ khí vận: loại 2 bệ khỏi lần chơi đó (chỉ định 5/7 cầu thủ, gồm bệ đỏ).
--   · Lượt miễn phí: bấm NHẬN NHIỆM VỤ trong ngày rồi thắng 1 trận GLXH → +1 lượt (mỗi ngày 1 lượt); cộng khi mở trang / chơi.
--   · Vòng quay đặc biệt: mỗi 5 lượt trả FC = 1 lượt quay, tối đa 10 mốc, mốc thứ 10 thêm 1 lượt (11 lượt); quay ra 1 trong 10 quà hộp quà.
--   · Quà tích lũy: mốc 1 (cần ≥ 1 lượt trả phí, 1 lần), 10 … 1.650 lặp mỗi vòng 1.800 điểm (mốc ghi "giới hạn 1 lần" chỉ 1 lần);
--     mốc 1.800 (chọn 1 trong 4) có floor(điểm / 1.800) lượt, dùng chung với Shop quà tích lũy đặc biệt (mỗi ô Shop đổi 1 lần, trừ 1 lượt mốc 1.800).
--   · Tuyển chọn: Huy Hiệu (quà Shop mốc 12.600) → chọn 10 / 8 / 7 / 5 cầu thủ khác nhau, tổng ≤ 7.000M BP, nhận 1 người (tỷ lệ nghịch giá).
--     Danh sách = Tuyển chọn Đường chuyền siêu sao (fco_dcss_draft_pool) + ETERNAL LEGENDS +1 (src/TcssPick.tsx TCSS_DRAFT).
--   · Kết thúc 24/12/2026 00:00 giờ VN (sự kiện 18.12 – 23.12).
-- Game: src/TcssPage.tsx (+ TcssAccum / TcssPick), gọi qua src/wallet.ts (fco_tcss_*). Sau khi đẩy bản game: admin Đồng bộ dữ liệu (gói tc-* / tcm-*, thẻ EL).

create table if not exists public.fco_tcss_players (
  user_id uuid primary key references auth.users(id) on delete cascade,
  points bigint not null default 0 check (points >= 0),
  plays integer not null default 0 check (plays >= 0),            -- mọi lượt đã chơi
  paid_plays integer not null default 0 check (paid_plays >= 0),  -- lượt trả FC (lượt đầu 10 FC, vòng quay)
  free integer not null default 0 check (free >= 0),             -- lượt miễn phí đang có
  mission_day date, mission_at timestamptz,                         -- ngày / lúc bấm Nhận nhiệm vụ
  free_day date,                                                    -- ngày đã nhận lượt miễn phí của nhiệm vụ GLXH
  card_chance integer not null default 0 check (card_chance >= 0),
  card_luck integer not null default 0 check (card_luck >= 0),
  badges integer not null default 0 check (badges >= 0),
  draft_count integer not null default 0 check (draft_count >= 0),
  ms jsonb not null default '{}'::jsonb,                            -- {"<mốc>": số lần đã nhận}
  round_used integer not null default 0 check (round_used >= 0),  -- lượt mốc 1.800 đã dùng (mốc + Shop)
  shop integer[] not null default '{}',                             -- ô Shop đã đổi (chỉ số 0..)
  wheel_used integer not null default 0 check (wheel_used >= 0),
  pending jsonb,                                                    -- Thẻ cơ hội: 2 bộ quà chờ chọn
  jp_at timestamptz, jp_prev timestamptz, mini_at timestamptz, mini_prev timestamptz,
  updated_at timestamptz not null default now()
);
alter table public.fco_tcss_players enable row level security;
revoke all on public.fco_tcss_players from public, anon, authenticated;

create table if not exists public.fco_tcss_log (
  id bigserial primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('got', 'accum', 'pick', 'wheel')),
  at timestamptz not null default now(),
  data jsonb not null
);
create index if not exists fco_tcss_log_user on public.fco_tcss_log(user_id, kind, id desc);
alter table public.fco_tcss_log enable row level security;
revoke all on public.fco_tcss_log from public, anon, authenticated;

-- Danh sách Tuyển chọn: của Đường chuyền siêu sao + EL +1 (4085–4176, 4461; không gồm thẻ riêng của HLV).
create table if not exists public.fco_tcss_draft_pool (
  player_id integer primary key,
  level smallint not null check (level between 1 and 13)
);
alter table public.fco_tcss_draft_pool enable row level security;
revoke all on public.fco_tcss_draft_pool from public, anon, authenticated;
delete from public.fco_tcss_draft_pool;
do $$
begin
  if to_regclass('public.fco_dcss_draft_pool') is null then
    raise warning 'Chưa có fco_dcss_draft_pool (202612040010_fco_dcss_draft.sql): Tuyển chọn chỉ có thẻ EL — chạy 0010 rồi chạy lại file này.';
  else
    insert into public.fco_tcss_draft_pool (player_id, level) select player_id, level from public.fco_dcss_draft_pool;
  end if;
end $$;
insert into public.fco_tcss_draft_pool (player_id, level)
  select id, 1 from (select generate_series(4085, 4176) id union all select 4461) x
on conflict (player_id) do update set level = excluded.level;

create or replace function public.fco_tcss_rules() returns jsonb language sql immutable set search_path = '' as $$
  select '{"prices": {"first": 10, "1": 20, "10": 190, "50": 900, "100": 1800},
    "pedWeights": {"yellow": 3, "green": 7, "blue": 12, "orange": 22, "cyan": 26, "pink": 30},
    "ballX2": 0.08, "ballFree": 0.05,
    "jackpot": {"potPerPlay": 1, "min": 10000, "reset": 2000, "special": 0.0003, "mini": 0.002, "specialPoints": 100, "miniPoints": 50},
    "wheel": {"every": 5, "goals": 10, "bonus": 1},
    "draft": {"cap": 7000000000, "sizes": [10, 8, 7, 5]},
    "endsAt": "2026-12-24T00:00:00+07:00"}'::jsonb
$$;
revoke all on function public.fco_tcss_rules() from public, anon, authenticated;

-- Bảng quà (SINH bởi scripts/tcss-sql-data.mts từ src/tcss-prizes.ts — đổi quà thì chạy lại script, tạo migration mới thay hàm này).
create or replace function public.fco_tcss_data() returns jsonb language sql immutable set search_path = '' as $fn$
  select '{"round":1800,"tiers":[{"tier":3,"ped":"yellow","points":20,"rewards":[{"pack":"tc-b3-1","count":1},{"fc":3000},{"pack":"tc-b3-2","count":1},{"fc":2000},{"pack":"tc-b3-3","count":1},{"bp":500000000}],"weights":[30,2,30,3,30,30]},{"tier":4,"ped":"green","points":10,"rewards":[{"pack":"tc-b4-1","count":1},{"bp":300000000},{"pack":"tc-b4-2","count":1},{"bp":170000000},{"pack":"tc-b4-3","count":1},{"bp":120000000}],"weights":[30,30,30,30,30,30]},{"tier":5,"ped":"blue","points":6,"rewards":[{"pack":"tc-b5-1","count":1},{"fc":200},{"pack":"tc-b5-2","count":1},{"fc":100},{"bp":80000000},{"pack":"tc-b5-3","count":1}],"weights":[30,5,30,10,30,30]},{"tier":6,"ped":"orange","points":3,"rewards":[{"bp":450000000},{"bp":150000000},{"bp":90000000},{"bp":70000000},{"bp":60000000},{"bp":50000000}],"weights":[30,30,30,30,30,30]},{"tier":7,"ped":"cyan","points":2,"rewards":[{"pack":"tc-b7-1","count":1},{"pack":"tc-b7-2","count":1},{"bp":45000000},{"pack":"tc-b7-3","count":1},{"bp":35000000},{"pack":"tc-b7-4","count":1}],"weights":[30,30,30,30,30,30]},{"tier":8,"ped":"pink","points":1,"rewards":[{"pack":"tc-b8-1","count":1},{"pack":"tc-b8-2","count":1},{"pack":"tc-b8-3","count":1},{"bp":30000000},{"pack":"tc-b8-4","count":1},{"bp":25000000}],"weights":[30,30,30,30,30,30]}],"milestones":[{"points":1,"once":true,"options":[[{"pack":"tcm-1","count":1},{"pack":"phieu-thue-30","count":1}]]},{"points":10,"once":false,"options":[[{"pack":"tcm-10","count":1},{"bp":800000}]]},{"points":20,"once":true,"options":[[{"pack":"tcm-20","count":1},{"bp":10000000}]]},{"points":40,"once":false,"options":[[{"pack":"tcm-40","count":1},{"bp":12000000}]]},{"points":60,"once":false,"options":[[{"pack":"tcm-60","count":1},{"bp":15000000}]]},{"points":80,"once":false,"options":[[{"pack":"tcm-80","count":1},{"bp":20000000}]]},{"points":100,"once":false,"options":[[{"pack":"tcm-100-1","count":1},{"bp":30000000}],[{"pack":"tcm-100-2","count":1},{"bp":30000000}],[{"pack":"tcm-100-3","count":1},{"bp":30000000}]]},{"points":150,"once":false,"options":[[{"pack":"tcm-150-1","count":1},{"bp":40000000}],[{"pack":"tcm-150-2","count":1},{"bp":40000000}],[{"pack":"tcm-150-3","count":1},{"bp":40000000}]]},{"points":200,"once":false,"options":[[{"pack":"tcm-200-1","count":1},{"bp":50000000}],[{"pack":"tcm-200-2","count":1},{"bp":50000000}],[{"pack":"tcm-200-3","count":1},{"bp":50000000}]]},{"points":250,"once":false,"options":[[{"pack":"tcm-250-1","count":1},{"item":"chance","count":1},{"pack":"phieu-thue-30","count":1},{"bp":60000000}],[{"pack":"tcm-250-2","count":1},{"item":"chance","count":1},{"pack":"phieu-thue-30","count":1},{"bp":60000000}],[{"pack":"tcm-250-3","count":1},{"item":"chance","count":1},{"pack":"phieu-thue-30","count":1},{"bp":60000000}]]},{"points":350,"once":false,"options":[[{"pack":"tcm-350-1","count":1},{"bp":70000000}],[{"pack":"tcm-350-2","count":1},{"bp":70000000}],[{"pack":"tcm-350-3","count":1},{"bp":70000000}]]},{"points":450,"once":false,"options":[[{"pack":"tcm-450-1","count":1},{"bp":80000000}],[{"pack":"tcm-450-2","count":1},{"bp":80000000}],[{"bp":80000000}]]},{"points":550,"once":false,"options":[[{"pack":"tcm-550-1","count":1},{"item":"luck","count":1},{"pack":"phieu-thue-30","count":1},{"bp":90000000}],[{"pack":"tcm-550-2","count":1},{"item":"luck","count":1},{"pack":"phieu-thue-30","count":1},{"bp":90000000}],[{"pack":"tcm-550-3","count":1},{"item":"luck","count":1},{"pack":"phieu-thue-30","count":1},{"bp":90000000}]]},{"points":650,"once":false,"options":[[{"pack":"tcm-650-1","count":1},{"bp":100000000}],[{"pack":"tcm-650-2","count":1},{"bp":100000000}],[{"pack":"tcm-650-3","count":1},{"bp":100000000}]]},{"points":750,"once":false,"options":[[{"pack":"tcm-750-1","count":1},{"bp":110000000}],[{"pack":"tcm-750-2","count":1},{"bp":110000000}],[{"pack":"tcm-750-3","count":1},{"bp":110000000}]]},{"points":850,"once":false,"options":[[{"pack":"tcm-850-1","count":1},{"bp":120000000}],[{"pack":"tcm-850-2","count":1},{"bp":120000000}],[{"pack":"tcm-850-3","count":1},{"bp":120000000}]]},{"points":950,"once":false,"options":[[{"pack":"tcm-950-1","count":1},{"bp":130000000}],[{"pack":"tcm-950-2","count":1},{"bp":130000000}],[{"pack":"tcm-950-3","count":1},{"bp":130000000}]]},{"points":1050,"once":false,"options":[[{"pack":"tcm-1050-1","count":1},{"bp":140000000}],[{"pack":"tcm-1050-2","count":1},{"bp":140000000}],[{"pack":"tcm-1050-3","count":1},{"bp":140000000}]]},{"points":1150,"once":false,"options":[[{"pack":"tcm-1150-1","count":1},{"bp":150000000}],[{"pack":"tcm-1150-2","count":1},{"bp":150000000}],[{"pack":"tcm-1150-3","count":1},{"bp":150000000}]]},{"points":1250,"once":false,"options":[[{"pack":"tcm-1250-1","count":1},{"bp":160000000}],[{"pack":"tcm-1250-2","count":1},{"bp":160000000}],[{"pack":"tcm-1250-3","count":1},{"bp":160000000}]]},{"points":1350,"once":false,"options":[[{"pack":"tcm-1350-1","count":1},{"bp":170000000}],[{"pack":"tcm-1350-2","count":1},{"bp":170000000}],[{"pack":"tcm-1350-3","count":1},{"bp":170000000}]]},{"points":1500,"once":false,"options":[[{"pack":"tcm-1500-1","count":1},{"bp":180000000}],[{"pack":"tcm-1500-2","count":1},{"bp":180000000}],[{"pack":"tcm-1500-3","count":1},{"bp":180000000}]]},{"points":1650,"once":false,"options":[[{"pack":"tcm-1650-1","count":1},{"bp":190000000}],[{"pack":"tcm-1650-2","count":1},{"bp":190000000}],[{"pack":"tcm-1650-3","count":1},{"bp":190000000}]]}],"roundPrizes":[[{"pack":"tcm-1800-1","count":1},{"pack":"phieu-thue-30","count":1},{"bp":200000000}],[{"pack":"tcm-1800-2","count":1},{"pack":"phieu-thue-30","count":1},{"bp":200000000}],[{"pack":"tcm-1800-3","count":1},{"pack":"phieu-thue-30","count":1},{"bp":200000000}],[{"pack":"tcm-1800-4","count":1},{"pack":"phieu-thue-30","count":1},{"bp":200000000}]],"shop":[{"unlock":9000,"rewards":[{"pack":"tcm-s1","count":1},{"pack":"phieu-thue-35","count":1},{"bp":230000000}]},{"unlock":12600,"rewards":[{"pack":"tcm-s2","count":1},{"pack":"phieu-thue-35","count":1},{"bp":250000000}]},{"unlock":12600,"rewards":[{"item":"badge","count":1},{"pack":"phieu-thue-35","count":1},{"bp":250000000}]},{"unlock":18000,"rewards":[{"pack":"tcm-s4","count":1},{"pack":"phieu-thue-40","count":1},{"bp":280000000}]},{"unlock":18000,"rewards":[{"pack":"tcm-s5","count":1},{"pack":"phieu-thue-40","count":1},{"bp":280000000}]},{"unlock":27000,"rewards":[{"pack":"tcm-s6","count":1},{"pack":"phieu-thue-40","count":1},{"bp":300000000}]},{"unlock":36000,"rewards":[{"pack":"tcm-s7","count":1},{"pack":"phieu-thue-40","count":1},{"bp":330000000}]},{"unlock":45000,"rewards":[{"pack":"tcm-s8","count":1},{"pack":"phieu-thue-40","count":1},{"bp":350000000}]},{"unlock":54000,"rewards":[{"pack":"tcm-s9","count":1},{"pack":"phieu-thue-40","count":1},{"bp":380000000}]},{"unlock":54000,"rewards":[{"pack":"tcm-s10","count":1},{"pack":"phieu-thue-40","count":1},{"bp":380000000}]},{"unlock":63000,"rewards":[{"pack":"tcm-s11","count":1},{"pack":"phieu-thue-40","count":1},{"bp":400000000}]},{"unlock":63000,"rewards":[{"pack":"tcm-s12","count":1},{"pack":"phieu-thue-40","count":1},{"bp":400000000}]}],"gifts":[{"pack":"tc-gift-1","count":1},{"pack":"tc-gift-2","count":1},{"pack":"tc-gift-3","count":1},{"pack":"tc-gift-4","count":1},{"pack":"tc-gift-5","count":1},{"fc":20},{"pack":"tc-gift-6","count":1},{"pack":"tc-gift-7","count":1},{"pack":"tc-gift-8","count":1},{"pack":"tc-gift-9","count":1}],"giftWeights":[58,7,100,11,4,60,8,8,66,44]}'::jsonb
$fn$;
revoke all on function public.fco_tcss_data() from public, anon, authenticated;

create or replace function public.fco_tcss_open() returns boolean language sql stable set search_path = '' as $$
  select now() < (public.fco_tcss_rules()->>'endsAt')::timestamptz
$$;

-- Chọn chỉ số (0..) theo trọng số.
create or replace function public.fco_tcss_pick(p_w integer[]) returns integer language plpgsql volatile set search_path = '' as $$
declare total bigint := 0; acc bigint := 0; r double precision; i integer; n integer := coalesce(array_length(p_w, 1), 0);
begin
  for i in 1 .. n loop total := total + greatest(coalesce(p_w[i], 0), 0); end loop;
  if total <= 0 then return 0; end if;
  r := random() * total;
  for i in 1 .. n loop
    acc := acc + greatest(coalesce(p_w[i], 0), 0);
    if r < acc then return i - 1; end if;
  end loop;
  return n - 1;
end;
$$;

-- Nhân một phần quà lên p_n lần (bóng X2, nhận nhiều lượt một mốc).
create or replace function public.fco_tcss_times(p_r jsonb, p_n integer) returns jsonb language sql immutable set search_path = '' as $$
  select case when p_r ? 'bp' then jsonb_build_object('bp', (p_r->>'bp')::bigint * p_n)
              when p_r ? 'fc' then jsonb_build_object('fc', (p_r->>'fc')::bigint * p_n)
              else p_r || jsonb_build_object('count', coalesce((p_r->>'count')::integer, 1) * p_n) end
$$;

-- Lượt vòng quay đã đạt theo số lượt trả FC (5, 10 … 50; mốc 50 thêm 1).
create or replace function public.fco_tcss_wheel_earned(p_paid integer) returns integer language sql immutable set search_path = '' as $$
  select least(p_paid / (w->>'every')::integer, (w->>'goals')::integer)
       + case when p_paid >= (w->>'every')::integer * (w->>'goals')::integer then (w->>'bonus')::integer else 0 end
  from (select public.fco_tcss_rules()->'wheel' w) x
$$;

-- Số lần nhận được ở một mốc (chưa trừ số đã nhận).
create or replace function public.fco_tcss_ms_reach(p_points bigint, p_ms integer, p_once boolean, p_paid integer) returns integer
language sql immutable set search_path = '' as $$
  select case when p_points < p_ms then 0 when p_ms = 1 and p_paid < 1 then 0 when p_once then 1
              else ((p_points - p_ms) / (public.fco_tcss_data()->>'round')::integer)::integer + 1 end
$$;

create or replace function public.fco_tcss_view(p_uid uuid) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'points', coalesce(s.points, 0), 'plays', coalesce(s.plays, 0), 'paidPlays', coalesce(s.paid_plays, 0), 'free', coalesce(s.free, 0),
    'cards', jsonb_build_object('chance', coalesce(s.card_chance, 0), 'luck', coalesce(s.card_luck, 0)),
    'badges', coalesce(s.badges, 0), 'draftOpened', coalesce(s.draft_count, 0),
    'ms', coalesce(s.ms, '{}'::jsonb), 'shop', to_jsonb(coalesce(s.shop, '{}'::integer[])),
    'roundAvail', greatest(0, (coalesce(s.points, 0) / (public.fco_tcss_data()->>'round')::integer)::integer - coalesce(s.round_used, 0)),
    'wheel', jsonb_build_object('earned', public.fco_tcss_wheel_earned(coalesce(s.paid_plays, 0)), 'used', coalesce(s.wheel_used, 0)),
    'mission', jsonb_build_object('accepted', s.mission_day is not distinct from public.fco_today(), 'done', s.free_day is not distinct from public.fco_today()),
    'pending', s.pending,
    'open', public.fco_tcss_open())
  from (select 1) one left join public.fco_tcss_players s on s.user_id = p_uid
$$;

-- Tạo dòng người chơi + cộng lượt miễn phí của nhiệm vụ GLXH (đã nhận nhiệm vụ hôm nay, có trận thắng GLXH sau lúc nhận). Gọi khi đã khoá ví.
create or replace function public.fco_tcss_sync(p_uid uuid) returns void language plpgsql volatile security definer set search_path = '' as $$
declare st public.fco_tcss_players; today date := public.fco_today();
begin
  insert into public.fco_tcss_players (user_id) values (p_uid) on conflict (user_id) do nothing;
  select * into st from public.fco_tcss_players where user_id = p_uid for update;
  if st.mission_day is not distinct from today and st.free_day is distinct from today and exists (
       select 1 from public.fco_ranked_matches m where m.user_id = p_uid and m.goals_for > m.goals_against
         and m.at >= st.mission_at and (m.at at time zone 'Asia/Ho_Chi_Minh')::date = today) then
    update public.fco_tcss_players set free = free + 1, free_day = today, updated_at = now() where user_id = p_uid;
  end if;
end;
$$;

-- Trao một bộ quà: vật phẩm sự kiện vào bảng người chơi, FC vào ví (sổ 'tcss_win'), BP / gói vào kho máy chủ. Ghi lịch sử nếu p_kind có.
create or replace function public.fco_tcss_give(p_uid uuid, p_rewards jsonb, p_title text, p_kind text, p_log jsonb) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare fc bigint; ch integer; lk integer; bd integer; grants jsonb; txt text;
begin
  select coalesce(sum((r->>'fc')::bigint) filter (where r ? 'fc'), 0),
         coalesce(sum(coalesce((r->>'count')::integer, 1)) filter (where r->>'item' = 'chance'), 0),
         coalesce(sum(coalesce((r->>'count')::integer, 1)) filter (where r->>'item' = 'luck'), 0),
         coalesce(sum(coalesce((r->>'count')::integer, 1)) filter (where r->>'item' = 'badge'), 0)
    into fc, ch, lk, bd from jsonb_array_elements(coalesce(p_rewards, '[]'::jsonb)) r;
  grants := coalesce((select jsonb_agg(r) from jsonb_array_elements(coalesce(p_rewards, '[]'::jsonb)) r where r ? 'bp' or r ? 'pack'), '[]'::jsonb);
  if ch + lk + bd > 0 then
    update public.fco_tcss_players set card_chance = card_chance + ch, card_luck = card_luck + lk, badges = badges + bd, updated_at = now() where user_id = p_uid;
  end if;
  if fc > 0 then perform public.fco_apply_fc(p_uid, fc, 'tcss_win', jsonb_build_object('kind', coalesce(p_kind, 'got'))); end if;
  if p_kind is not null then insert into public.fco_tcss_log (user_id, kind, data) values (p_uid, p_kind, p_log); end if;
  txt := concat_ws(', ', nullif(public.fco_inv_reward_text(coalesce(p_rewards, '[]'::jsonb)), ''),
    case when ch > 0 then 'Thẻ cơ hội x ' || ch end, case when lk > 0 then 'Thẻ khí vận x ' || lk end, case when bd > 0 then 'Huy Hiệu Tuyển Chọn x ' || bd end);
  if jsonb_array_length(grants) = 0 then return null; end if;
  return public.fco_inv_grant(p_uid, grants, 'event', p_title, coalesce(nullif(txt, ''), 'Không có quà'));
end;
$$;

-- Quay p_count lượt. p_jp: {pot, sub, sp, mini} (quỹ lúc chơi, acc phụ, còn lượt Giải đặc biệt / mini) — chỉ QUYẾT loại giải, số FC tính lúc trả (fco_tcss_settle).
create or replace function public.fco_tcss_roll(p_count integer, p_skip text[], p_jp jsonb) returns jsonb
language plpgsql volatile set search_path = '' as $$
declare
  rules jsonb := public.fco_tcss_rules(); tiers jsonb := public.fco_tcss_data()->'tiers'; jr jsonb := rules->'jackpot';
  pw integer[]; t jsonb; k integer; slot integer; ball text; r double precision; reward jsonb; i integer;
  pot bigint := (p_jp->>'pot')::bigint; sub boolean := (p_jp->>'sub')::boolean; sp boolean := (p_jp->>'sp')::boolean; mini boolean := (p_jp->>'mini')::boolean;
  red boolean := not ('red' = any(coalesce(p_skip, '{}'::text[]))); shots jsonb := '[]'; pts integer := 0;
begin
  select array_agg(case when x->>'ped' = any(coalesce(p_skip, '{}'::text[])) then 0 else (rules->'pedWeights'->>(x->>'ped'))::integer end order by n)
    into pw from jsonb_array_elements(tiers) with ordinality e(x, n);
  for i in 1 .. p_count loop
    if not sub then pot := pot + (jr->>'potPerPlay')::bigint; end if;
    if red and not sub and pot >= (jr->>'min')::bigint and sp and random() < (jr->>'special')::double precision then
      shots := shots || jsonb_build_array(jsonb_build_object('ped', 'red', 'slot', -1, 'ball', 'normal', 'points', (jr->>'specialPoints')::integer, 'jackpot', 'special', 'reward', jsonb_build_object('fc', 0)));
      pts := pts + (jr->>'specialPoints')::integer; sp := false; pot := (jr->>'reset')::bigint;
      continue;
    end if;
    if red and not sub and pot >= (jr->>'min')::bigint and mini and random() < (jr->>'mini')::double precision then
      shots := shots || jsonb_build_array(jsonb_build_object('ped', 'red', 'slot', -1, 'ball', 'normal', 'points', (jr->>'miniPoints')::integer, 'jackpot', 'mini', 'reward', jsonb_build_object('fc', 0)));
      pts := pts + (jr->>'miniPoints')::integer; mini := false; pot := greatest((jr->>'reset')::bigint, pot - pot / 10);
      continue;
    end if;
    k := public.fco_tcss_pick(pw);
    t := tiers->k;
    slot := public.fco_tcss_pick(array(select value::integer from jsonb_array_elements_text(t->'weights') with ordinality w(value, n) order by n));
    reward := t->'rewards'->slot;
    r := random();
    ball := case when r < (rules->>'ballX2')::double precision then 'x2'
                 when r < (rules->>'ballX2')::double precision + (rules->>'ballFree')::double precision then 'free' else 'normal' end;
    if ball = 'x2' then reward := public.fco_tcss_times(reward, 2); end if;
    shots := shots || jsonb_build_array(jsonb_build_object('ped', t->>'ped', 'slot', slot, 'ball', ball, 'points', (t->>'points')::integer, 'reward', reward));
    pts := pts + (t->>'points')::integer;
  end loop;
  return jsonb_build_object('shots', shots, 'points', pts);
end;
$$;

-- Chốt một bộ lượt đã quay: góp quỹ (p_contrib), trả Giải đặc biệt / mini theo quỹ lúc này, cộng điểm + lượt FREE, trao quà, ghi lịch sử từng lượt.
create or replace function public.fco_tcss_settle(p_uid uuid, p_shots jsonb, p_contrib boolean, p_title text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  jr jsonb := public.fco_tcss_rules()->'jackpot'; j public.fco_jackpot; sub boolean := public.fco_is_sub(p_uid); st public.fco_tcss_players;
  s jsonb; out jsonb := '[]'; amount bigint; pts integer := 0; frees integer := 0; rewards jsonb := '[]';
  now_ms bigint := (extract(epoch from now()) * 1000)::bigint; save jsonb; keep bigint;
begin
  select * into st from public.fco_tcss_players where user_id = p_uid for update;
  select * into j from public.fco_jackpot where id = 1 for update;
  for s in select x from jsonb_array_elements(p_shots) with ordinality e(x, n) order by n loop
    if p_contrib and not sub then j.pot := j.pot + (jr->>'potPerPlay')::bigint; end if;
    if s ? 'jackpot' and not sub then
      if s->>'jackpot' = 'special' then
        amount := j.pot; j.pot := (jr->>'reset')::bigint; st.jp_prev := st.jp_at; st.jp_at := now();
      else
        amount := floor(j.pot / 10); j.pot := greatest((jr->>'reset')::bigint, j.pot - amount); st.mini_prev := st.mini_at; st.mini_at := now();
      end if;
      s := s || jsonb_build_object('reward', jsonb_build_object('fc', amount, 'jackpot', s->>'jackpot'));
      j.feed := public.fco_jackpot_push(j.feed, jsonb_build_object('name', public.fco_public_name(p_uid), 'uid', p_uid, 'amount', amount, 'kind', s->>'jackpot', 'time', now_ms));
    end if;
    pts := pts + (s->>'points')::integer;
    if s->>'ball' = 'free' then frees := frees + 1; end if;
    rewards := rewards || jsonb_build_array(s->'reward');
    out := out || jsonb_build_array(s);
    insert into public.fco_tcss_log (user_id, kind, data) values (p_uid, 'got', s);
  end loop;
  update public.fco_jackpot set pot = j.pot, feed = j.feed where id = 1;
  perform public.fco_jackpot_tick();  -- bot săn quỹ SAU lượt của người chơi (bài học 202612130001)
  update public.fco_tcss_players set points = points + pts, free = free + frees, jp_at = st.jp_at, jp_prev = st.jp_prev,
    mini_at = st.mini_at, mini_prev = st.mini_prev, updated_at = now() where user_id = p_uid;
  -- Giữ 300 dòng lịch sử lượt gần nhất.
  select id into keep from public.fco_tcss_log where user_id = p_uid and kind = 'got' order by id desc offset 300 limit 1;
  if keep is not null then delete from public.fco_tcss_log where user_id = p_uid and kind = 'got' and id <= keep; end if;
  save := public.fco_tcss_give(p_uid, rewards, p_title, null, null);
  return jsonb_build_object('shots', out, 'points', pts, 'free', frees, 'save', save);
end;
$$;

-- ===== Hàm người chơi gọi =====

create or replace function public.fco_tcss_state() returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare uid uuid := public.fco_require_user(); j public.fco_jackpot;
begin
  perform public.fco_wallet_lock(uid);
  perform public.fco_tcss_sync(uid);
  j := public.fco_jackpot_tick();
  return jsonb_build_object('state', public.fco_tcss_view(uid), 'jackpot', public.fco_jackpot_view(j, uid));
end;
$$;

create or replace function public.fco_tcss_mission() returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare uid uuid := public.fco_require_user();
begin
  if not public.fco_tcss_open() then raise exception 'FCO_EVENT_CLOSED' using errcode = 'P0001'; end if;
  perform public.fco_wallet_lock(uid);
  perform public.fco_tcss_sync(uid);
  update public.fco_tcss_players set mission_day = public.fco_today(), mission_at = now(), updated_at = now()
    where user_id = uid and mission_day is distinct from public.fco_today();
  return jsonb_build_object('state', public.fco_tcss_view(uid));
end;
$$;

-- Chơi p_count lượt (1 / 10 / 50 / 100). p_free: dùng 1 lượt miễn phí (chỉ 1 lượt). p_chance: Thẻ cơ hội (2 bộ, chờ chọn). p_luck: Thẻ khí vận, 2 bệ bị loại.
create or replace function public.fco_tcss_play(p_count integer, p_free boolean default false, p_chance boolean default false, p_luck text[] default null) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  uid uuid := public.fco_require_user(); st public.fco_tcss_players; rules jsonb := public.fco_tcss_rules();
  use_free boolean := coalesce(p_free, false); use_chance boolean := coalesce(p_chance, false); skip text[] := p_luck;
  price integer := 0; j public.fco_jackpot; sub boolean := public.fco_is_sub(uid); jp jsonb; set1 jsonb; set2 jsonb; out jsonb; pend jsonb; title text;
begin
  if not public.fco_tcss_open() then raise exception 'FCO_EVENT_CLOSED' using errcode = 'P0001'; end if;
  if p_count is null or p_count not in (1, 10, 50, 100) or (use_free and p_count <> 1) then raise exception 'FCO_BAD_COUNT' using errcode = '22023'; end if;
  if skip is not null and (cardinality(skip) <> 2 or skip[1] is null or skip[2] is null or skip[1] = skip[2]
      or not (skip <@ array['yellow', 'green', 'blue', 'orange', 'cyan', 'pink', 'red'])) then
    raise exception 'FCO_TCSS_BAD_LUCK' using errcode = '22023';
  end if;
  perform public.fco_wallet_lock(uid);
  perform public.fco_tcss_sync(uid);
  select * into st from public.fco_tcss_players where user_id = uid for update;
  if st.pending is not null then raise exception 'FCO_TCSS_PENDING' using errcode = 'P0001'; end if;
  if use_chance and st.card_chance < 1 then raise exception 'FCO_TCSS_NO_CARD' using errcode = 'P0001'; end if;
  if skip is not null and st.card_luck < 1 then raise exception 'FCO_TCSS_NO_CARD' using errcode = 'P0001'; end if;
  if use_free then
    if st.free < 1 then raise exception 'FCO_TCSS_NO_FREE' using errcode = 'P0001'; end if;
  else
    price := case when p_count = 1 and st.paid_plays = 0 then (rules->'prices'->>'first')::integer else (rules->'prices'->>p_count::text)::integer end;
    perform public.fco_apply_fc(uid, -price, 'tcss', jsonb_build_object('count', p_count, 'chance', use_chance, 'luck', to_jsonb(skip)));
  end if;
  select * into j from public.fco_jackpot where id = 1 for update;
  jp := jsonb_build_object('pot', j.pot, 'sub', sub,
    'sp', st.jp_at is null or (st.jp_at at time zone 'Asia/Ho_Chi_Minh')::date < public.fco_today(),
    'mini', st.mini_prev is null or st.mini_prev <= now() - interval '24 hours');
  set1 := public.fco_tcss_roll(p_count, skip, jp);
  update public.fco_tcss_players set plays = plays + p_count, paid_plays = paid_plays + case when use_free then 0 else p_count end,
    free = free - case when use_free then 1 else 0 end,
    card_chance = card_chance - case when use_chance then 1 else 0 end, card_luck = card_luck - case when skip is not null then 1 else 0 end,
    updated_at = now() where user_id = uid;
  title := 'Tuyển chọn siêu sao · ' || p_count || ' lượt' || case when use_free then ' miễn phí' else ' · −' || public.fco_inv_money(price) || ' FC' end
    || case when skip is not null then ' · Thẻ khí vận' else '' end;
  if use_chance then
    set2 := public.fco_tcss_roll(p_count, skip, jp);
    if not sub then update public.fco_jackpot set pot = pot + p_count * (rules->'jackpot'->>'potPerPlay')::bigint where id = 1; end if;
    pend := jsonb_build_object('count', p_count, 'paid', price, 'free', use_free, 'luck', to_jsonb(skip), 'title', title || ' · Thẻ cơ hội',
      'sets', jsonb_build_array(set1->'shots', set2->'shots'));
    update public.fco_tcss_players set pending = pend where user_id = uid;
    j := public.fco_jackpot_tick();
    return jsonb_build_object('pending', pend, 'paid', price, 'state', public.fco_tcss_view(uid), 'wallet', public.fco_wallet_json(uid), 'jackpot', public.fco_jackpot_view(j, uid));
  end if;
  out := public.fco_tcss_settle(uid, set1->'shots', true, title);
  select * into j from public.fco_jackpot where id = 1;
  return jsonb_build_object('plays', out->'shots', 'points', out->'points', 'paid', price, 'save', out->'save',
    'state', public.fco_tcss_view(uid), 'wallet', public.fco_wallet_json(uid), 'jackpot', public.fco_jackpot_view(j, uid));
end;
$$;

-- Thẻ cơ hội: chọn bộ 0 / 1.
create or replace function public.fco_tcss_choose(p_set integer) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare uid uuid := public.fco_require_user(); st public.fco_tcss_players; out jsonb; j public.fco_jackpot;
begin
  if p_set is null or p_set not in (0, 1) then raise exception 'FCO_BAD_COUNT' using errcode = '22023'; end if;
  perform public.fco_wallet_lock(uid);
  select * into st from public.fco_tcss_players where user_id = uid for update;
  if not found or st.pending is null then raise exception 'FCO_TCSS_NO_PENDING' using errcode = 'P0001'; end if;
  update public.fco_tcss_players set pending = null where user_id = uid;
  out := public.fco_tcss_settle(uid, st.pending->'sets'->p_set, false, coalesce(st.pending->>'title', 'Tuyển chọn siêu sao · Thẻ cơ hội'));
  select * into j from public.fco_jackpot where id = 1;
  return jsonb_build_object('plays', out->'shots', 'points', out->'points', 'save', out->'save',
    'state', public.fco_tcss_view(uid), 'wallet', public.fco_wallet_json(uid), 'jackpot', public.fco_jackpot_view(j, uid));
end;
$$;

-- Nhận quà mốc: p_points = mốc (1 … 1.650, hoặc 1.800 = mốc vòng), p_option = phần quà (chọn 1 trong 3 / 4), p_times = số lần nhận cùng lúc.
create or replace function public.fco_tcss_claim(p_points integer, p_option integer default 0, p_times integer default 1) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  uid uuid := public.fco_require_user(); st public.fco_tcss_players; data jsonb := public.fco_tcss_data(); rnd integer := (data->>'round')::integer;
  m jsonb; opts jsonb; opt jsonb; avail integer; times integer := greatest(1, least(coalesce(p_times, 1), 200)); rewards jsonb; save jsonb;
begin
  perform public.fco_wallet_lock(uid);
  perform public.fco_tcss_sync(uid);
  select * into st from public.fco_tcss_players where user_id = uid for update;
  if p_points = rnd then
    opts := data->'roundPrizes';
    avail := (st.points / rnd)::integer - st.round_used;
  else
    select x into m from jsonb_array_elements(data->'milestones') x where (x->>'points')::integer = p_points;
    if m is null then raise exception 'FCO_TCSS_BAD_MS' using errcode = '22023'; end if;
    opts := m->'options';
    avail := public.fco_tcss_ms_reach(st.points, p_points, (m->>'once')::boolean, st.paid_plays) - coalesce((st.ms->>p_points::text)::integer, 0);
  end if;
  opt := opts->coalesce(p_option, 0);
  if opt is null or p_option < 0 then raise exception 'FCO_TCSS_BAD_MS' using errcode = '22023'; end if;
  if avail < times then raise exception 'FCO_TCSS_MS_NONE' using errcode = 'P0001'; end if;
  rewards := (select jsonb_agg(public.fco_tcss_times(r, times)) from jsonb_array_elements(opt) r);
  if p_points = rnd then
    update public.fco_tcss_players set round_used = round_used + times, updated_at = now() where user_id = uid;
  else
    update public.fco_tcss_players set ms = ms || jsonb_build_object(p_points::text, coalesce((ms->>p_points::text)::integer, 0) + times), updated_at = now() where user_id = uid;
  end if;
  save := public.fco_tcss_give(uid, rewards, 'Tuyển chọn siêu sao · Quà mốc ' || public.fco_inv_money(p_points) || ' điểm' || case when times > 1 then ' x ' || times else '' end,
    'accum', jsonb_build_object('points', p_points, 'option', coalesce(p_option, 0), 'times', times, 'rewards', rewards));
  return jsonb_build_object('rewards', rewards, 'save', save, 'state', public.fco_tcss_view(uid), 'wallet', public.fco_wallet_json(uid));
end;
$$;

-- Đổi 1 ô Shop quà tích lũy đặc biệt (chỉ số 0..): đủ điểm mở khoá, ô chưa đổi, còn lượt mốc 1.800 → trừ 1 lượt.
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
  if (st.points / (data->>'round')::integer)::integer - st.round_used < 1 then raise exception 'FCO_TCSS_MS_NONE' using errcode = 'P0001'; end if;
  update public.fco_tcss_players set round_used = round_used + 1, shop = shop || p_item, updated_at = now() where user_id = uid;
  save := public.fco_tcss_give(uid, it->'rewards', 'Tuyển chọn siêu sao · Shop quà tích lũy đặc biệt',
    'accum', jsonb_build_object('shop', p_item, 'points', (it->>'unlock')::integer, 'rewards', it->'rewards'));
  return jsonb_build_object('rewards', it->'rewards', 'save', save, 'state', public.fco_tcss_view(uid), 'wallet', public.fco_wallet_json(uid));
end;
$$;

-- Vòng quay đặc biệt: quay p_count lượt (≤ lượt còn), mỗi lượt 1 trong 10 quà hộp quà theo trọng số.
create or replace function public.fco_tcss_wheel(p_count integer) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  uid uuid := public.fco_require_user(); st public.fco_tcss_players; data jsonb := public.fco_tcss_data(); w integer[]; k integer; i integer;
  slots jsonb := '[]'; rewards jsonb := '[]'; save jsonb;
begin
  if p_count is null or p_count < 1 or p_count > 20 then raise exception 'FCO_BAD_COUNT' using errcode = '22023'; end if;
  perform public.fco_wallet_lock(uid);
  perform public.fco_tcss_sync(uid);
  select * into st from public.fco_tcss_players where user_id = uid for update;
  if public.fco_tcss_wheel_earned(st.paid_plays) - st.wheel_used < p_count then raise exception 'FCO_TCSS_NO_SPIN' using errcode = 'P0001'; end if;
  w := array(select value::integer from jsonb_array_elements_text(data->'giftWeights') with ordinality x(value, n) order by n);
  for i in 1 .. p_count loop
    k := public.fco_tcss_pick(w);
    slots := slots || to_jsonb(k);
    rewards := rewards || jsonb_build_array(data->'gifts'->k);
  end loop;
  update public.fco_tcss_players set wheel_used = wheel_used + p_count, updated_at = now() where user_id = uid;
  save := public.fco_tcss_give(uid, rewards, 'Tuyển chọn siêu sao · Vòng quay đặc biệt x ' || p_count, 'wheel', jsonb_build_object('slots', slots, 'rewards', rewards));
  return jsonb_build_object('slots', slots, 'rewards', rewards, 'save', save, 'state', public.fco_tcss_view(uid), 'wallet', public.fco_wallet_json(uid));
end;
$$;

-- Tuyển chọn (như fco_dcss_draft, 202612040010): đúng N cầu thủ khác nhau trong danh sách, tổng giá ≤ trần → trừ 1 Huy Hiệu, nhận 1 người (tỷ lệ nghịch giá).
create or replace function public.fco_tcss_draft(p_players integer[]) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  uid uuid := public.fco_require_user(); st public.fco_tcss_players; rules jsonb := public.fco_tcss_rules()->'draft'; sizes jsonb := rules->'sizes';
  need integer; n integer := coalesce(array_length(p_players, 1), 0);
  total numeric := 0; inv_sum double precision := 0; r double precision; acc double precision := 0; picked integer; lvl integer; rec record;
  d jsonb; card jsonb; chances jsonb := '[]';
begin
  if not public.fco_tcss_open() then raise exception 'FCO_EVENT_CLOSED' using errcode = 'P0001'; end if;
  perform public.fco_wallet_lock(uid);
  perform public.fco_tcss_sync(uid);
  select * into st from public.fco_tcss_players where user_id = uid for update;
  if st.badges < 1 then raise exception 'FCO_TCSS_NO_BADGE' using errcode = 'P0001'; end if;
  need := (sizes->>least(st.draft_count, jsonb_array_length(sizes) - 1))::integer;
  if n <> need or (select count(distinct x) from unnest(p_players) x) <> need then raise exception 'FCO_DCSS_DRAFT_SIZE' using errcode = '22023'; end if;
  create temp table if not exists _tcss_draft (player_id integer, level integer, price bigint) on commit drop;
  delete from _tcss_draft where true; -- pg_safeupdate chặn DELETE không WHERE (202612210002_fco_tcss_draft_itm.sql)
  insert into _tcss_draft select x, p.level, public.fco_inv_price(x, p.level) from unnest(p_players) x left join public.fco_tcss_draft_pool p on p.player_id = x;
  if exists (select 1 from _tcss_draft where level is null) then raise exception 'FCO_DCSS_DRAFT_PLAYER' using errcode = '22023'; end if;
  if exists (select 1 from _tcss_draft where coalesce(price, 0) <= 0) then raise exception 'FCO_DCSS_DRAFT_PRICE' using errcode = 'P0001'; end if;
  select sum(price), sum(1.0 / price) into total, inv_sum from _tcss_draft;
  if total > (rules->>'cap')::bigint then raise exception 'FCO_TCSS_DRAFT_CAP' using errcode = 'P0001'; end if;
  r := random() * inv_sum;
  for rec in select * from _tcss_draft order by player_id loop
    acc := acc + 1.0 / rec.price;
    chances := chances || jsonb_build_object('playerId', rec.player_id, 'level', rec.level, 'price', rec.price, 'chance', round((1.0 / rec.price / inv_sum)::numeric, 6));
    if picked is null and r < acc then picked := rec.player_id; lvl := rec.level; end if;
  end loop;
  if picked is null then select player_id, level into picked, lvl from _tcss_draft order by price limit 1; end if;
  update public.fco_tcss_players set badges = badges - 1, draft_count = draft_count + 1, updated_at = now() where user_id = uid;
  d := public.fco_inv_lock(uid);
  card := public.fco_inv_new_card(picked, lvl);
  d := d || jsonb_build_object('cards', jsonb_build_array(card) || coalesce(d->'cards', '[]'));
  d := public.fco_inv_history(d, 'event', 'Tuyển chọn siêu sao · Tuyển chọn (lần ' || (st.draft_count + 1) || ')',
    public.fco_inv_name(picked) || ' +' || lvl || ' · OVR ' || public.fco_inv_ovr(picked, lvl) || ' · chọn từ ' || need || ' cầu thủ, tổng ' || public.fco_inv_money(total::bigint) || ' BP');
  insert into public.fco_tcss_log (user_id, kind, data) values (uid, 'pick', jsonb_build_object('playerId', picked, 'level', lvl, 'total', total::bigint, 'size', need));
  return jsonb_build_object('card', card, 'playerId', picked, 'level', lvl, 'chances', chances, 'total', total::bigint,
    'state', public.fco_tcss_view(uid), 'wallet', public.fco_wallet_json(uid), 'save', public.fco_inv_store(uid, d));
end;
$$;

-- Lịch sử: 50 dòng mới nhất của một loại (got / accum / pick / wheel), at = mili giây.
create or replace function public.fco_tcss_history(p_kind text) returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('at', (extract(epoch from l.at) * 1000)::bigint, 'data', l.data) order by l.id desc), '[]'::jsonb)
  from (select * from public.fco_tcss_log where user_id = public.fco_require_user() and kind = p_kind order by id desc limit 50) l
$$;

revoke all on function public.fco_tcss_open(), public.fco_tcss_pick(integer[]), public.fco_tcss_times(jsonb, integer), public.fco_tcss_wheel_earned(integer),
  public.fco_tcss_ms_reach(bigint, integer, boolean, integer), public.fco_tcss_view(uuid), public.fco_tcss_sync(uuid),
  public.fco_tcss_give(uuid, jsonb, text, text, jsonb), public.fco_tcss_roll(integer, text[], jsonb), public.fco_tcss_settle(uuid, jsonb, boolean, text)
  from public, anon, authenticated;
revoke all on function public.fco_tcss_state(), public.fco_tcss_mission(), public.fco_tcss_play(integer, boolean, boolean, text[]), public.fco_tcss_choose(integer),
  public.fco_tcss_claim(integer, integer, integer), public.fco_tcss_shop(integer), public.fco_tcss_wheel(integer), public.fco_tcss_draft(integer[]),
  public.fco_tcss_history(text) from public, anon;
grant execute on function public.fco_tcss_state(), public.fco_tcss_mission(), public.fco_tcss_play(integer, boolean, boolean, text[]), public.fco_tcss_choose(integer),
  public.fco_tcss_claim(integer, integer, integer), public.fco_tcss_shop(integer), public.fco_tcss_wheel(integer), public.fco_tcss_draft(integer[]),
  public.fco_tcss_history(text) to authenticated;

commit;

notify pgrst, 'reload schema';
