begin;

-- SỰ KIỆN THĂNG CẤP ĐỈNH CAO — MÁY CHỦ (người dùng 2026-12-24: "Đồng ý, bắt đầu nối máy chủ đi"). Chạy SAU 202612240011_fco_tcss_end.sql. Chạy lại được.
-- Luật theo 5 ảnh hướng dẫn (src/TcdcGuide.tsx) + danh-sach-qua.md (quà: scripts/build-tcdc-packs.py, gói td-* / tdm-* trong src/packs.json):
--   · Giá: lượt trả phí đầu tiên 10 FC, 1 lượt 20, 10 lượt 190, 50 lượt 900, 100 lượt 1.800 (sổ FC 'tcdc'; quà FC 'tcdc_win').
--   · Mỗi lượt trúng 1 trong 8 ô của CẤP HIỆN TẠI (lên cấp giữa chừng thì các lượt sau dùng bàn của cấp mới) + điểm của ô. Điểm cộng dồn, tự lên cấp, không tụt.
--   · Quỹ Jackpot FC CHUNG (fco_jackpot): mỗi lượt góp 1 FC; Giải đặc biệt 0,03 % / lượt (cả quỹ, +30 điểm, 1 lần / ngày), Giải mini 0,2 % / lượt
--     (1/10 quỹ, trừ thẳng vào quỹ, +25 điểm, 2 lần / 24 giờ); quỹ từ 10.000 FC mới nổ. Acc phụ không góp, không trúng.
--   · TỶ LỆ Ô (Claude chọn, theo tỉ lệ người dùng đã chốt ở Tuyển chọn siêu sao 202612180013): 20 điểm 1 %, 10 điểm 2 %, 5 điểm 4 %, 3 điểm 10 %, 2 điểm 23 %,
--     hai ô 1 điểm 30 % mỗi ô; ô FC (15 điểm) 0,6 % ở cấp 1 (100 FC) giảm dần tới 0,05 % ở cấp 8 (1.500 FC) ≈ 0,6 FC / lượt. Trung bình ≈ 2 điểm / lượt.
--   · Lên cấp 2 … 8 lần đầu: quà lên cấp tự trao. Mốc 1 … 75 điểm (một phần quà) tự nhận; mốc 100 … 1.200 chọn 1 trong 3; các mốc lặp mỗi vòng 1.300 điểm (mốc 1 chỉ 1 lần, cần lượt trả phí).
--   · Shop: mỗi vòng 1.300 điểm = 1 lượt chọn; quà ghi N vòng đổi được lần k khi tổng điểm ≥ k × N × 1.300.
--   · Quà hằng ngày: cấp cao nhất trong ngày (có ≥ 1 lượt trả phí trong ngày) → trao ở lần đầu người chơi mở trang / chơi sau 0 giờ.
--   · Thẻ cơ hội: quay 2 bộ quà, chọn 1. Thẻ khí vận: loại 1 ô khỏi lần chơi đó. Lượt miễn phí: Nhận nhiệm vụ rồi thắng 1 trận GLXH → +1 (mỗi ngày 1 lượt).
--   · Vòng quay đặc biệt: mỗi 5 lượt trả phí mở 1 mốc (tối đa 10), bấm nhận 1 lượt quay, mốc 10 nhận 2.
--   · Tuyển chọn: 1 Huy Hiệu → chọn 10 / 9 / 7 / 5 cầu thủ, tổng ≤ 300M BP, nhận 1 người (tỷ lệ nghịch giá).
--   · Kết thúc 0h 03/01/2027 giờ VN: hết chơi / nhận nhiệm vụ; vẫn nhận quà mốc, Shop, vòng quay, tuyển chọn đã có.
-- Game: src/TcdcPage.tsx, gọi qua src/wallet.ts (fco_tcdc_*). Sau khi đẩy bản game: admin Đồng bộ dữ liệu (gói td-* / tdm-*, phiếu thuế 20 / 25 / 45 / 60 %).

create table if not exists public.fco_tcdc_players (
  user_id uuid primary key references auth.users(id) on delete cascade,
  points bigint not null default 0 check (points >= 0),
  plays integer not null default 0 check (plays >= 0),            -- mọi lượt đã chơi
  paid_plays integer not null default 0 check (paid_plays >= 0),  -- lượt trả FC
  free integer not null default 0 check (free >= 0),
  mission_day date, mission_at timestamptz, free_day date,          -- nhiệm vụ GLXH trong ngày
  stage smallint not null default 1 check (stage between 1 and 8),  -- cấp cao nhất đã trao quà lên cấp
  day date, day_level smallint not null default 0, day_paid boolean not null default false,  -- quà hằng ngày: ngày đang ghi, cấp cao nhất, có lượt trả phí
  card_chance integer not null default 0 check (card_chance >= 0),
  card_luck integer not null default 0 check (card_luck >= 0),
  badges integer not null default 0 check (badges >= 0),
  draft_count integer not null default 0 check (draft_count >= 0),
  ms jsonb not null default '{}'::jsonb,                            -- {"<mốc>": số lần đã nhận}
  shop jsonb not null default '{}'::jsonb,                          -- {"<ô Shop 0..>": số lần đã đổi}
  wheel_used integer not null default 0 check (wheel_used >= 0),
  wheel_claimed integer[] not null default '{}',
  pending jsonb,                                                    -- Thẻ cơ hội: 2 bộ quà chờ chọn
  jp_at timestamptz, mini_at timestamptz, mini_prev timestamptz,
  updated_at timestamptz not null default now()
);
alter table public.fco_tcdc_players enable row level security;
revoke all on public.fco_tcdc_players from public, anon, authenticated;

create table if not exists public.fco_tcdc_log (
  id bigserial primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('got', 'accum', 'pick', 'wheel')),
  at timestamptz not null default now(),
  data jsonb not null
);
create index if not exists fco_tcdc_log_user on public.fco_tcdc_log(user_id, kind, id desc);
alter table public.fco_tcdc_log enable row level security;
revoke all on public.fco_tcdc_log from public, anon, authenticated;
revoke all on sequence public.fco_tcdc_log_id_seq from public, anon, authenticated;

create table if not exists public.fco_tcdc_draft_pool (
  player_id integer primary key,
  level smallint not null check (level between 1 and 16),
  uncapped boolean not null default false
);
alter table public.fco_tcdc_draft_pool enable row level security;
revoke all on public.fco_tcdc_draft_pool from public, anon, authenticated;
delete from public.fco_tcdc_draft_pool where true;

create or replace function public.fco_tcdc_rules() returns jsonb language sql immutable set search_path = '' as $$
  select '{"prices": {"first": 10, "1": 20, "10": 190, "50": 900, "100": 1800},
    "slotWeights": [100, 0, 200, 400, 1000, 2300, 3000, 3000],
    "fcWeights": [60, 20, 12, 9, 7, 6, 5, 5],
    "jackpot": {"potPerPlay": 1, "min": 10000, "reset": 2000, "special": 0.0003, "mini": 0.002, "specialPoints": 30, "miniPoints": 25},
    "wheel": {"every": 5, "goals": 10, "bonus": 1},
    "draft": {"cap": 300000000, "sizes": [10, 9, 7, 5]},
    "endsAt": "2027-01-03T00:00:00+07:00"}'::jsonb
$$;
revoke all on function public.fco_tcdc_rules() from public, anon, authenticated;

-- Bảng quà (SINH bởi scripts/tcdc-sql-data.mts — đổi quà thì chạy lại script, tạo migration mới thay hàm này).
create or replace function public.fco_tcdc_data() returns jsonb language sql immutable set search_path = '' as $fn$
  select '{"round":1300,"levels":[0,20,50,100,300,1000,1800,2500],"ring":[[{"points":20,"reward":{"pack":"td-1-1","count":1}},{"points":15,"reward":{"fc":100}},{"points":10,"reward":{"pack":"td-1-3","count":1}},{"points":5,"reward":{"bp":50000000}},{"points":3,"reward":{"pack":"td-1-5","count":1}},{"points":2,"reward":{"bp":45000000}},{"points":1,"reward":{"pack":"td-1-7","count":1}},{"points":1,"reward":{"bp":40000000}}],[{"points":20,"reward":{"pack":"td-2-1","count":1}},{"points":15,"reward":{"fc":300}},{"points":10,"reward":{"pack":"td-2-3","count":1}},{"points":5,"reward":{"bp":60000000}},{"points":3,"reward":{"pack":"td-2-5","count":1}},{"points":2,"reward":{"bp":48000000}},{"points":1,"reward":{"pack":"td-2-7","count":1}},{"points":1,"reward":{"bp":43000000}}],[{"points":20,"reward":{"bp":450000000}},{"points":15,"reward":{"fc":500}},{"points":10,"reward":{"pack":"td-3-3","count":1}},{"points":5,"reward":{"bp":70000000}},{"points":3,"reward":{"pack":"td-3-5","count":1}},{"points":2,"reward":{"bp":55000000}},{"points":1,"reward":{"pack":"td-3-7","count":1}},{"points":1,"reward":{"bp":47000000}}],[{"points":20,"reward":{"pack":"td-4-1","count":1}},{"points":15,"reward":{"fc":700}},{"points":10,"reward":{"pack":"td-4-3","count":1}},{"points":5,"reward":{"bp":80000000}},{"points":3,"reward":{"pack":"td-4-5","count":1}},{"points":2,"reward":{"bp":58000000}},{"points":1,"reward":{"pack":"td-4-7","count":1}},{"points":1,"reward":{"bp":51000000}}],[{"points":20,"reward":{"pack":"td-5-1","count":1}},{"points":15,"reward":{"fc":900}},{"points":10,"reward":{"pack":"td-5-3","count":1}},{"points":5,"reward":{"bp":90000000}},{"points":3,"reward":{"pack":"td-5-5","count":1}},{"points":2,"reward":{"bp":65000000}},{"points":1,"reward":{"pack":"td-5-7","count":1}},{"points":1,"reward":{"bp":56000000}}],[{"points":20,"reward":{"pack":"td-6-1","count":1}},{"points":15,"reward":{"fc":1100}},{"points":10,"reward":{"pack":"td-6-3","count":1}},{"points":5,"reward":{"bp":100000000}},{"points":3,"reward":{"pack":"td-6-5","count":1}},{"points":2,"reward":{"bp":72000000}},{"points":1,"reward":{"pack":"td-6-7","count":1}},{"points":1,"reward":{"bp":63000000}}],[{"points":20,"reward":{"pack":"td-7-1","count":1}},{"points":15,"reward":{"fc":1300}},{"points":10,"reward":{"pack":"td-7-3","count":1}},{"points":5,"reward":{"bp":110000000}},{"points":3,"reward":{"pack":"td-7-5","count":1}},{"points":2,"reward":{"bp":78000000}},{"points":1,"reward":{"pack":"td-7-7","count":1}},{"points":1,"reward":{"bp":66000000}}],[{"points":20,"reward":{"pack":"td-8-1","count":1}},{"points":15,"reward":{"fc":1500}},{"points":10,"reward":{"pack":"td-8-3","count":1}},{"points":5,"reward":{"bp":120000000}},{"points":3,"reward":{"pack":"td-8-5","count":1}},{"points":2,"reward":{"bp":82000000}},{"points":1,"reward":{"pack":"td-8-7","count":1}},{"points":1,"reward":{"bp":75000000}}]],"stage":{"2":[{"pack":"tdm-lv2","count":1},{"bp":50000000}],"3":[{"pack":"tdm-lv3","count":1}],"4":[{"pack":"tdm-lv4","count":1},{"pack":"phieu-thue-30","count":1}],"5":[{"pack":"tdm-lv5","count":1}],"6":[{"pack":"tdm-lv6","count":1}],"7":[{"pack":"tdm-lv7","count":1},{"pack":"phieu-thue-35","count":1}],"8":[{"pack":"tdm-lv8","count":1},{"pack":"phieu-thue-40","count":1}]},"daily":[[{"pack":"phieu-thue-20","count":1}],[{"pack":"phieu-thue-25","count":1}],[{"pack":"phieu-thue-30","count":1}],[{"pack":"phieu-thue-35","count":1}],[{"pack":"phieu-thue-40","count":1}],[{"pack":"phieu-thue-45","count":1}],[{"pack":"phieu-thue-50","count":1}],[{"pack":"phieu-thue-60","count":1}]],"milestones":[{"points":1,"once":true,"options":[[{"pack":"tdm-1","count":1},{"pack":"phieu-thue-30","count":1}]]},{"points":10,"once":false,"options":[[{"pack":"tdm-10","count":1},{"bp":5000000}]]},{"points":25,"once":false,"options":[[{"pack":"tdm-25","count":1},{"bp":10000000}]]},{"points":50,"once":false,"options":[[{"pack":"tdm-50","count":1},{"bp":12000000}]]},{"points":75,"once":false,"options":[[{"pack":"tdm-75","count":1},{"bp":15000000}]]},{"points":100,"once":false,"options":[[{"pack":"tdm-100-1","count":1},{"bp":20000000}],[{"pack":"tdm-100-2","count":1},{"bp":20000000}],[{"pack":"tdm-100-3","count":1},{"bp":20000000}]]},{"points":150,"once":false,"options":[[{"pack":"tdm-150-1","count":1},{"bp":25000000}],[{"pack":"tdm-150-2","count":1},{"bp":25000000}],[{"pack":"tdm-150-3","count":1},{"bp":25000000}]]},{"points":200,"once":false,"options":[[{"pack":"tdm-200-1","count":1},{"item":"chance","count":1},{"pack":"phieu-thue-30","count":1},{"bp":30000000}],[{"pack":"tdm-200-2","count":1},{"item":"chance","count":1},{"pack":"phieu-thue-30","count":1},{"bp":30000000}],[{"pack":"tdm-200-3","count":1},{"item":"chance","count":1},{"pack":"phieu-thue-30","count":1},{"bp":30000000}]]},{"points":250,"once":false,"options":[[{"pack":"tdm-250-1","count":1},{"bp":40000000}],[{"pack":"tdm-250-2","count":1},{"bp":40000000}],[{"pack":"tdm-250-3","count":1},{"bp":40000000}]]},{"points":300,"once":false,"options":[[{"pack":"tdm-300-1","count":1},{"bp":50000000}],[{"pack":"tdm-300-2","count":1},{"bp":50000000}],[{"pack":"tdm-300-3","count":1},{"bp":50000000}]]},{"points":350,"once":false,"options":[[{"pack":"tdm-350-1","count":1},{"bp":60000000}],[{"pack":"tdm-350-2","count":1},{"bp":60000000}],[{"pack":"tdm-350-3","count":1},{"bp":60000000}]]},{"points":400,"once":false,"options":[[{"pack":"tdm-400-1","count":1},{"bp":70000000}],[{"pack":"tdm-400-2","count":1},{"bp":70000000}],[{"pack":"tdm-400-3","count":1},{"bp":70000000}]]},{"points":450,"once":false,"options":[[{"pack":"tdm-450-1","count":1},{"bp":80000000}],[{"pack":"tdm-450-2","count":1},{"bp":80000000}],[{"pack":"tdm-450-3","count":1},{"bp":80000000}]]},{"points":500,"once":false,"options":[[{"pack":"tdm-500-1","count":1},{"item":"luck","count":1},{"pack":"phieu-thue-30","count":1},{"bp":90000000}],[{"pack":"tdm-500-2","count":1},{"item":"luck","count":1},{"pack":"phieu-thue-30","count":1},{"bp":90000000}],[{"pack":"tdm-500-3","count":1},{"item":"luck","count":1},{"pack":"phieu-thue-30","count":1},{"bp":90000000}]]},{"points":650,"once":false,"options":[[{"pack":"tdm-650-1","count":1},{"bp":100000000}],[{"pack":"tdm-650-2","count":1},{"bp":100000000}],[{"pack":"tdm-650-3","count":1},{"bp":100000000}]]},{"points":700,"once":false,"options":[[{"pack":"tdm-700-1","count":1},{"bp":110000000}],[{"pack":"tdm-700-2","count":1},{"bp":110000000}],[{"pack":"tdm-700-3","count":1},{"bp":110000000}]]},{"points":750,"once":false,"options":[[{"pack":"tdm-750-1","count":1},{"bp":120000000}],[{"pack":"tdm-750-2","count":1},{"bp":120000000}],[{"pack":"tdm-750-3","count":1},{"bp":120000000}]]},{"points":800,"once":false,"options":[[{"pack":"tdm-800-1","count":1},{"bp":130000000}],[{"pack":"tdm-800-2","count":1},{"bp":130000000}],[{"pack":"tdm-800-3","count":1},{"bp":130000000}]]},{"points":850,"once":false,"options":[[{"pack":"tdm-850-1","count":1},{"bp":140000000}],[{"pack":"tdm-850-2","count":1},{"bp":140000000}],[{"pack":"tdm-850-3","count":1},{"bp":140000000}]]},{"points":900,"once":false,"options":[[{"pack":"tdm-900-1","count":1},{"bp":150000000}],[{"pack":"tdm-900-2","count":1},{"bp":150000000}],[{"pack":"tdm-900-3","count":1},{"bp":150000000}]]},{"points":950,"once":false,"options":[[{"pack":"tdm-950-1","count":1},{"bp":160000000}],[{"pack":"tdm-950-2","count":1},{"bp":160000000}],[{"pack":"tdm-950-3","count":1},{"bp":160000000}]]},{"points":1000,"once":false,"options":[[{"pack":"tdm-1000-1","count":1},{"bp":170000000}],[{"pack":"tdm-1000-2","count":1},{"bp":170000000}],[{"pack":"tdm-1000-3","count":1},{"bp":170000000}]]},{"points":1100,"once":false,"options":[[{"pack":"tdm-1100-1","count":1},{"bp":180000000}],[{"pack":"tdm-1100-2","count":1},{"bp":180000000}],[{"pack":"tdm-1100-3","count":1},{"bp":180000000}]]},{"points":1200,"once":false,"options":[[{"pack":"tdm-1200-1","count":1},{"bp":190000000}],[{"pack":"tdm-1200-2","count":1},{"bp":190000000}],[{"pack":"tdm-1200-3","count":1},{"bp":190000000}]]}],"shop":[{"rounds":1,"rewards":[{"pack":"tdm-s1","count":1},{"pack":"phieu-thue-30","count":1},{"bp":200000000}]},{"rounds":1,"rewards":[{"pack":"tdm-s2","count":1},{"pack":"phieu-thue-30","count":1},{"bp":200000000}]},{"rounds":1,"rewards":[{"pack":"tdm-s3","count":1},{"pack":"phieu-thue-30","count":1},{"bp":200000000}]},{"rounds":1,"rewards":[{"pack":"tdm-s4","count":1},{"pack":"phieu-thue-30","count":1},{"bp":200000000}]},{"rounds":5,"rewards":[{"pack":"tdm-s5","count":1},{"pack":"phieu-thue-35","count":1},{"bp":230000000}]},{"rounds":7,"rewards":[{"pack":"tdm-s6","count":1},{"pack":"phieu-thue-35","count":1},{"bp":250000000}]},{"rounds":7,"rewards":[{"item":"badge","count":1},{"pack":"phieu-thue-35","count":1},{"bp":250000000}]},{"rounds":10,"rewards":[{"pack":"tdm-s8","count":1},{"pack":"phieu-thue-40","count":1},{"bp":280000000}]},{"rounds":10,"rewards":[{"pack":"tdm-s9","count":1},{"pack":"phieu-thue-40","count":1},{"bp":280000000}]},{"rounds":15,"rewards":[{"pack":"tdm-s10","count":1},{"pack":"phieu-thue-40","count":1},{"bp":300000000}]},{"rounds":20,"rewards":[{"pack":"tdm-s11","count":1},{"pack":"phieu-thue-40","count":1},{"bp":330000000}]},{"rounds":25,"rewards":[{"pack":"tdm-s12","count":1},{"pack":"phieu-thue-40","count":1},{"bp":350000000}]},{"rounds":30,"rewards":[{"pack":"tdm-s13","count":1},{"pack":"phieu-thue-40","count":1},{"bp":380000000}]},{"rounds":30,"rewards":[{"pack":"tdm-s14","count":1},{"pack":"phieu-thue-40","count":1},{"bp":380000000}]},{"rounds":35,"rewards":[{"pack":"tdm-s15","count":1},{"pack":"phieu-thue-40","count":1},{"bp":400000000}]},{"rounds":35,"rewards":[{"pack":"tdm-s16","count":1},{"pack":"phieu-thue-40","count":1},{"bp":400000000}]}],"gifts":[{"pack":"td-4-5","count":1},{"pack":"td-gift-2","count":1},{"pack":"td-gift-3","count":1},{"pack":"td-gift-4","count":1},{"pack":"td-gift-5","count":1},{"fc":20},{"pack":"td-gift-7","count":1},{"pack":"td-gift-8","count":1},{"pack":"td-gift-9","count":1},{"pack":"td-gift-10","count":1}],"giftWeights":[2,6,18,31,1,60,3,11,53,100]}'::jsonb
$fn$;
revoke all on function public.fco_tcdc_data() from public, anon, authenticated;

-- Danh sách Tuyển chọn (SINH từ luật mùa + cấp thẻ của game): (id đầu, id cuối, cấp thẻ).
insert into public.fco_tcdc_draft_pool (player_id, level)
  select generate_series(a, b), l from (values (1, 1, 1), (3, 6, 1), (8, 10, 1), (31, 122, 1), (236, 261, 1), (423, 442, 1), (443, 482, 9), (483, 491, 10), (759, 892, 9), (893, 1235, 8), (1236, 1616, 10), (1617, 1704, 8), (2129, 2323, 11), (2324, 2531, 9), (2862, 2977, 10), (2978, 3342, 11), (3343, 3522, 12), (3623, 3722, 12), (3737, 3770, 10), (3889, 3895, 1), (3984, 3984, 1), (4085, 4194, 1), (4346, 4386, 1), (4461, 4461, 1), (4462, 4462, 10), (4463, 4464, 9), (4834, 4835, 1)) v(a, b, l)
on conflict (player_id) do update set level = excluded.level;
update public.fco_tcdc_draft_pool set uncapped = true where player_id = 4106;  -- F. Rijkaard EL: ngoài trần tổng giá trị, như Tuyển chọn siêu sao

create or replace function public.fco_tcdc_open() returns boolean language sql stable set search_path = '' as $$
  select now() < (public.fco_tcdc_rules()->>'endsAt')::timestamptz
$$;

-- Chọn chỉ số (0..) theo trọng số.
create or replace function public.fco_tcdc_pick(p_w integer[]) returns integer language plpgsql volatile set search_path = '' as $$
declare total bigint := 0; acc bigint := 0; r double precision; i integer; n integer := coalesce(array_length(p_w, 1), 0);
begin
  for i in 1 .. n loop total := total + greatest(coalesce(p_w[i], 0), 0); end loop;
  if total <= 0 then raise exception 'FCO_BAD_COUNT' using errcode = '22023'; end if;
  r := random() * total;
  for i in 1 .. n loop
    acc := acc + greatest(coalesce(p_w[i], 0), 0);
    if r < acc then return i - 1; end if;
  end loop;
  return n - 1;
end;
$$;

create or replace function public.fco_tcdc_times(p_r jsonb, p_n integer) returns jsonb language sql immutable set search_path = '' as $$
  select case when p_r ? 'bp' then jsonb_build_object('bp', (p_r->>'bp')::bigint * p_n)
              when p_r ? 'fc' then jsonb_build_object('fc', (p_r->>'fc')::bigint * p_n)
              else p_r || jsonb_build_object('count', coalesce((p_r->>'count')::integer, 1) * p_n) end
$$;

create or replace function public.fco_tcdc_level(p_points bigint) returns integer language sql immutable set search_path = '' as $$
  select count(*)::integer from jsonb_array_elements_text(public.fco_tcdc_data()->'levels') v where v::bigint <= greatest(p_points, 0)
$$;

-- Lượt vòng quay: từ các mốc đã nhận / số mốc đã mở theo lượt trả phí.
create or replace function public.fco_tcdc_wheel_spins(p_claimed integer[]) returns integer language sql immutable set search_path = '' as $$
  select coalesce(cardinality(p_claimed), 0) + case when (w->>'goals')::integer = any(coalesce(p_claimed, '{}')) then (w->>'bonus')::integer else 0 end
  from (select public.fco_tcdc_rules()->'wheel' w) x
$$;
create or replace function public.fco_tcdc_wheel_reached(p_paid integer) returns integer language sql immutable set search_path = '' as $$
  select least(p_paid / (w->>'every')::integer, (w->>'goals')::integer) from (select public.fco_tcdc_rules()->'wheel' w) x
$$;

-- Số lần nhận được ở một mốc (chưa trừ số đã nhận).
create or replace function public.fco_tcdc_ms_reach(p_points bigint, p_ms integer, p_once boolean, p_paid integer) returns integer language sql immutable set search_path = '' as $$
  select case when p_points < p_ms then 0 when p_once then least(p_paid, 1)
              else ((p_points - p_ms) / (public.fco_tcdc_data()->>'round')::integer)::integer + 1 end
$$;
create or replace function public.fco_tcdc_shop_used(p_shop jsonb) returns integer language sql immutable set search_path = '' as $$
  select coalesce(sum(v::integer), 0)::integer from jsonb_each_text(coalesce(p_shop, '{}'::jsonb)) x(k, v)
$$;

create or replace function public.fco_tcdc_view(p_uid uuid) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'points', coalesce(s.points, 0), 'level', public.fco_tcdc_level(coalesce(s.points, 0)), 'plays', coalesce(s.plays, 0), 'paidPlays', coalesce(s.paid_plays, 0), 'free', coalesce(s.free, 0),
    'cards', jsonb_build_object('chance', coalesce(s.card_chance, 0), 'luck', coalesce(s.card_luck, 0)),
    'badges', coalesce(s.badges, 0), 'draftOpened', coalesce(s.draft_count, 0),
    'ms', coalesce(s.ms, '{}'::jsonb), 'shop', coalesce(s.shop, '{}'::jsonb),
    'dayPaid', coalesce(s.day is not distinct from public.fco_today() and s.day_paid, false),
    'wheel', jsonb_build_object('earned', public.fco_tcdc_wheel_spins(s.wheel_claimed), 'used', coalesce(s.wheel_used, 0),
      'reached', public.fco_tcdc_wheel_reached(coalesce(s.paid_plays, 0)), 'claimed', to_jsonb(coalesce(s.wheel_claimed, '{}'::integer[]))),
    'mission', jsonb_build_object('accepted', s.mission_day is not distinct from public.fco_today(), 'done', s.free_day is not distinct from public.fco_today()),
    'pending', s.pending, 'open', public.fco_tcdc_open())
  from (select 1) one left join public.fco_tcdc_players s on s.user_id = p_uid
$$;

-- Trao một bộ quà: vật phẩm sự kiện vào bảng người chơi, FC vào ví (sổ 'tcdc_win'), BP / gói vào kho máy chủ. Ghi lịch sử nếu p_kind có. Trả bản lưu mới (null nếu kho không đổi).
create or replace function public.fco_tcdc_give(p_uid uuid, p_rewards jsonb, p_title text, p_kind text, p_log jsonb) returns jsonb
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
    update public.fco_tcdc_players set card_chance = card_chance + ch, card_luck = card_luck + lk, badges = badges + bd, updated_at = now() where user_id = p_uid;
  end if;
  if fc > 0 then perform public.fco_apply_fc(p_uid, fc, 'tcdc_win', jsonb_build_object('kind', coalesce(p_kind, 'got'))); end if;
  if p_kind is not null then insert into public.fco_tcdc_log (user_id, kind, data) values (p_uid, p_kind, p_log); end if;
  txt := concat_ws(', ', nullif(public.fco_inv_reward_text(coalesce(p_rewards, '[]'::jsonb)), ''),
    case when ch > 0 then 'Thẻ cơ hội x ' || ch end, case when lk > 0 then 'Thẻ khí vận x ' || lk end, case when bd > 0 then 'Huy Hiệu Thăng Cấp Đỉnh Cao x ' || bd end);
  if jsonb_array_length(grants) = 0 then return null; end if;
  return public.fco_inv_grant(p_uid, grants, 'event', p_title, coalesce(nullif(txt, ''), 'Không có quà'));
end;
$$;

-- Tạo dòng người chơi, cộng lượt miễn phí của nhiệm vụ GLXH, trao quà hằng ngày của ngày đã khép lại. Gọi khi đã khoá ví.
-- Trả {daily: {day, level, rewards}, save} khi vừa trao quà hằng ngày, không thì {}.
create or replace function public.fco_tcdc_sync(p_uid uuid) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare st public.fco_tcdc_players; today date := public.fco_today(); rewards jsonb; info jsonb; save jsonb;
begin
  insert into public.fco_tcdc_players (user_id) values (p_uid) on conflict (user_id) do nothing;
  select * into st from public.fco_tcdc_players where user_id = p_uid for update;
  if st.mission_day is not distinct from today and st.free_day is distinct from today and exists (
       select 1 from public.fco_ranked_matches m where m.user_id = p_uid and m.goals_for > m.goals_against
         and m.at >= st.mission_at and (m.at at time zone 'Asia/Ho_Chi_Minh')::date = today) then
    update public.fco_tcdc_players set free = free + 1, free_day = today, updated_at = now() where user_id = p_uid;
  end if;
  if st.day is null or st.day >= today then return '{}'::jsonb; end if;
  update public.fco_tcdc_players set day = null, day_level = 0, day_paid = false, updated_at = now() where user_id = p_uid;
  if not st.day_paid or st.day_level < 1 then return '{}'::jsonb; end if;
  rewards := public.fco_tcdc_data()->'daily'->(st.day_level - 1);
  info := jsonb_build_object('day', st.day, 'daily', st.day_level, 'rewards', rewards);
  save := public.fco_tcdc_give(p_uid, rewards, 'Thăng cấp đỉnh cao · Quà hằng ngày ' || to_char(st.day, 'DD/MM') || ' (cấp ' || st.day_level || ')', 'accum', info);
  return jsonb_build_object('daily', info, 'save', save);
end;
$$;

-- Gộp kết quả sync (quà hằng ngày vừa trao) vào kết quả một lệnh; bản lưu mới nhất là của lệnh nếu lệnh có đổi kho.
create or replace function public.fco_tcdc_merge(p_uid uuid, p_sync jsonb, p_out jsonb) returns jsonb language sql volatile security definer set search_path = '' as $$
  select case when p_sync ? 'daily' then p_out || jsonb_build_object('daily', p_sync->'daily', 'wallet', public.fco_wallet_json(p_uid),
    'save', case when jsonb_typeof(p_out->'save') = 'object' then p_out->'save' else p_sync->'save' end) else p_out end
$$;

-- Quay p_count lượt từ tổng điểm p_points; p_skip = ô bị Thẻ khí vận loại (0..7). p_jp: {pot, sub, sp, mini} — chỉ QUYẾT loại giải, số FC tính lúc trả (fco_tcdc_settle).
create or replace function public.fco_tcdc_roll(p_count integer, p_points bigint, p_skip integer, p_jp jsonb) returns jsonb
language plpgsql volatile set search_path = '' as $$
declare
  rules jsonb := public.fco_tcdc_rules(); data jsonb := public.fco_tcdc_data(); jr jsonb := rules->'jackpot'; lv integer; k integer; it jsonb; i integer; w integer[]; wlv integer := 0;
  pot bigint := (p_jp->>'pot')::bigint; sub boolean := (p_jp->>'sub')::boolean; sp boolean := (p_jp->>'sp')::boolean; mini boolean := (p_jp->>'mini')::boolean;
  shots jsonb := '[]'; pts integer := 0; gain integer;
begin
  for i in 1 .. p_count loop
    lv := public.fco_tcdc_level(p_points + pts);
    if not sub then pot := pot + (jr->>'potPerPlay')::bigint; end if;
    if not sub and pot >= (jr->>'min')::bigint and sp and random() < (jr->>'special')::double precision then
      gain := (jr->>'specialPoints')::integer; sp := false; pot := (jr->>'reset')::bigint;
      shots := shots || jsonb_build_array(jsonb_build_object('lv', lv, 'slot', -1, 'points', gain, 'jackpot', 'special', 'reward', jsonb_build_object('fc', 0)));
    elsif not sub and pot >= (jr->>'min')::bigint and mini and random() < (jr->>'mini')::double precision then
      gain := (jr->>'miniPoints')::integer; mini := false; pot := greatest((jr->>'reset')::bigint, pot - pot / 10);
      shots := shots || jsonb_build_array(jsonb_build_object('lv', lv, 'slot', -1, 'points', gain, 'jackpot', 'mini', 'reward', jsonb_build_object('fc', 0)));
    else
      if wlv <> lv then
        wlv := lv;
        w := array(select case when n - 1 = p_skip then 0 when n = 2 then (rules->'fcWeights'->>(lv - 1))::integer else v::integer end
          from jsonb_array_elements_text(rules->'slotWeights') with ordinality x(v, n) order by n);
      end if;
      k := public.fco_tcdc_pick(w);
      it := data->'ring'->(lv - 1)->k;
      gain := (it->>'points')::integer;
      shots := shots || jsonb_build_array(jsonb_build_object('lv', lv, 'slot', k, 'points', gain, 'reward', it->'reward'));
    end if;
    pts := pts + gain;
  end loop;
  return jsonb_build_object('shots', shots, 'points', pts);
end;
$$;

-- Tự trao quà lên cấp chưa nhận + mọi mốc một phần quà (1 … 75 điểm) còn lượt. Trả {stages: [{level, rewards}], claims: [{points, times, rewards}], save}.
create or replace function public.fco_tcdc_auto_claim(p_uid uuid) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare st public.fco_tcdc_players; data jsonb := public.fco_tcdc_data(); m jsonb; pts integer; avail integer; lv integer; rewards jsonb; stages jsonb := '[]'; claims jsonb := '[]'; save jsonb; s jsonb;
begin
  select * into st from public.fco_tcdc_players where user_id = p_uid for update;
  for lv in st.stage + 1 .. public.fco_tcdc_level(st.points) loop
    rewards := data->'stage'->lv::text;
    update public.fco_tcdc_players set stage = lv, updated_at = now() where user_id = p_uid;
    s := public.fco_tcdc_give(p_uid, rewards, 'Thăng cấp đỉnh cao · Quà lên cấp ' || lv, 'accum', jsonb_build_object('stage', lv, 'rewards', rewards));
    save := coalesce(s, save);
    stages := stages || jsonb_build_array(jsonb_build_object('level', lv, 'rewards', rewards));
  end loop;
  for m in select x from jsonb_array_elements(data->'milestones') x where jsonb_array_length(x->'options') = 1 order by (x->>'points')::integer loop
    pts := (m->>'points')::integer;
    avail := public.fco_tcdc_ms_reach(st.points, pts, (m->>'once')::boolean, st.paid_plays) - coalesce((st.ms->>pts::text)::integer, 0);
    continue when avail < 1;
    rewards := (select jsonb_agg(public.fco_tcdc_times(r, avail)) from jsonb_array_elements(m->'options'->0) r);
    st.ms := st.ms || jsonb_build_object(pts::text, coalesce((st.ms->>pts::text)::integer, 0) + avail);
    update public.fco_tcdc_players set ms = st.ms, updated_at = now() where user_id = p_uid;
    s := public.fco_tcdc_give(p_uid, rewards, 'Thăng cấp đỉnh cao · Quà mốc ' || pts || ' điểm' || case when avail > 1 then ' x ' || avail else '' end,
      'accum', jsonb_build_object('points', pts, 'option', 0, 'times', avail, 'rewards', rewards));
    save := coalesce(s, save);
    claims := claims || jsonb_build_array(jsonb_build_object('points', pts, 'times', avail, 'rewards', rewards));
  end loop;
  return jsonb_build_object('stages', stages, 'claims', claims, 'save', save);
end;
$$;

-- Chốt một bộ lượt đã quay: góp quỹ (p_contrib), trả Giải đặc biệt / mini theo quỹ lúc này, cộng điểm, trao quà, quà lên cấp + mốc tự nhận, ghi lịch sử từng lượt.
create or replace function public.fco_tcdc_settle(p_uid uuid, p_shots jsonb, p_contrib boolean, p_title text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  jr jsonb := public.fco_tcdc_rules()->'jackpot'; j public.fco_jackpot; sub boolean := public.fco_is_sub(p_uid); st public.fco_tcdc_players;
  s jsonb; shots jsonb := '[]'; amount bigint; pts integer := 0; rewards jsonb := '[]';
  now_ms bigint := (extract(epoch from now()) * 1000)::bigint; save jsonb; keep bigint; auto jsonb; today date := public.fco_today();
begin
  select * into st from public.fco_tcdc_players where user_id = p_uid for update;
  select * into j from public.fco_jackpot where id = 1 for update;
  for s in select x from jsonb_array_elements(p_shots) with ordinality e(x, n) order by n loop
    if p_contrib and not sub then j.pot := j.pot + (jr->>'potPerPlay')::bigint; end if;
    if s ? 'jackpot' then
      if s->>'jackpot' = 'special' then
        amount := j.pot; j.pot := (jr->>'reset')::bigint; st.jp_at := now();
      else
        amount := floor(j.pot / 10); j.pot := greatest((jr->>'reset')::bigint, j.pot - amount); st.mini_prev := st.mini_at; st.mini_at := now();
      end if;
      s := s || jsonb_build_object('reward', jsonb_build_object('fc', amount, 'jackpot', s->>'jackpot'));
      j.feed := public.fco_jackpot_push(j.feed, jsonb_build_object('name', public.fco_public_name(p_uid), 'uid', p_uid, 'amount', amount, 'kind', s->>'jackpot', 'time', now_ms));
    end if;
    pts := pts + (s->>'points')::integer;
    rewards := rewards || jsonb_build_array(s->'reward');
    shots := shots || jsonb_build_array(s);
    insert into public.fco_tcdc_log (user_id, kind, data) values (p_uid, 'got', s);
  end loop;
  update public.fco_jackpot set pot = j.pot, feed = j.feed where id = 1;
  perform public.fco_jackpot_tick();  -- bot săn quỹ SAU lượt của người chơi
  update public.fco_tcdc_players set points = points + pts, jp_at = st.jp_at, mini_at = st.mini_at, mini_prev = st.mini_prev,
    day = today, day_level = public.fco_tcdc_level(points + pts), updated_at = now() where user_id = p_uid;
  -- Giữ 300 dòng lịch sử lượt gần nhất.
  select id into keep from public.fco_tcdc_log where user_id = p_uid and kind = 'got' order by id desc offset 300 limit 1;
  if keep is not null then delete from public.fco_tcdc_log where user_id = p_uid and kind = 'got' and id <= keep; end if;
  save := public.fco_tcdc_give(p_uid, rewards, p_title, null, null);
  auto := public.fco_tcdc_auto_claim(p_uid);
  if jsonb_typeof(auto->'save') = 'object' then save := auto->'save'; end if;
  return jsonb_build_object('plays', shots, 'points', pts, 'save', save, 'stages', auto->'stages', 'auto', auto->'claims');
end;
$$;

-- ===== Hàm người chơi gọi =====

create or replace function public.fco_tcdc_state() returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare uid uuid := public.fco_require_user(); j public.fco_jackpot; sy jsonb;
begin
  perform public.fco_wallet_lock(uid);
  sy := public.fco_tcdc_sync(uid);
  j := public.fco_jackpot_tick();
  return public.fco_tcdc_merge(uid, sy, jsonb_build_object('state', public.fco_tcdc_view(uid), 'jackpot', public.fco_jackpot_view(j, uid)));
end;
$$;

create or replace function public.fco_tcdc_mission() returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare uid uuid := public.fco_require_user(); sy jsonb;
begin
  if not public.fco_tcdc_open() then raise exception 'FCO_EVENT_CLOSED' using errcode = 'P0001'; end if;
  perform public.fco_wallet_lock(uid);
  sy := public.fco_tcdc_sync(uid);
  update public.fco_tcdc_players set mission_day = public.fco_today(), mission_at = now(), updated_at = now()
    where user_id = uid and mission_day is distinct from public.fco_today();
  return public.fco_tcdc_merge(uid, sy, jsonb_build_object('state', public.fco_tcdc_view(uid)));
end;
$$;

-- Chơi: trả FC 1 / 10 / 50 / 100 lượt, hoặc p_free = 1 … 100 lượt miễn phí. p_chance: Thẻ cơ hội (2 bộ, chờ chọn). p_skip: Thẻ khí vận, ô bị loại (0..7).
create or replace function public.fco_tcdc_play(p_count integer, p_free boolean default false, p_chance boolean default false, p_skip integer default null) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  uid uuid := public.fco_require_user(); st public.fco_tcdc_players; rules jsonb := public.fco_tcdc_rules(); sy jsonb;
  use_free boolean := coalesce(p_free, false); use_chance boolean := coalesce(p_chance, false);
  price integer := 0; j public.fco_jackpot; sub boolean := public.fco_is_sub(uid); jp jsonb; set1 jsonb; set2 jsonb; res jsonb; pend jsonb; title text;
begin
  if not public.fco_tcdc_open() then raise exception 'FCO_EVENT_CLOSED' using errcode = 'P0001'; end if;
  if p_count is null or (not use_free and p_count not in (1, 10, 50, 100)) or p_count < 1 or p_count > 100 then raise exception 'FCO_BAD_COUNT' using errcode = '22023'; end if;
  if p_skip is not null and p_skip not between 0 and 7 then raise exception 'FCO_TCDC_BAD_LUCK' using errcode = '22023'; end if;
  perform public.fco_wallet_lock(uid);
  sy := public.fco_tcdc_sync(uid);
  select * into st from public.fco_tcdc_players where user_id = uid for update;
  if st.pending is not null then raise exception 'FCO_TCSS_PENDING' using errcode = 'P0001'; end if;
  if (use_chance and st.card_chance < 1) or (p_skip is not null and st.card_luck < 1) then raise exception 'FCO_TCSS_NO_CARD' using errcode = 'P0001'; end if;
  if use_free then
    if st.free < p_count then raise exception 'FCO_TCSS_NO_FREE' using errcode = 'P0001'; end if;
  else
    price := case when p_count = 1 and st.paid_plays = 0 then (rules->'prices'->>'first')::integer else (rules->'prices'->>p_count::text)::integer end;
    perform public.fco_apply_fc(uid, -price, 'tcdc', jsonb_build_object('count', p_count, 'chance', use_chance, 'skip', p_skip));
  end if;
  select * into j from public.fco_jackpot where id = 1 for update;
  jp := jsonb_build_object('pot', j.pot, 'sub', sub,
    'sp', st.jp_at is null or (st.jp_at at time zone 'Asia/Ho_Chi_Minh')::date < public.fco_today(),
    'mini', st.mini_prev is null or st.mini_prev <= now() - interval '24 hours');
  set1 := public.fco_tcdc_roll(p_count, st.points, p_skip, jp);
  update public.fco_tcdc_players set plays = plays + p_count, paid_plays = paid_plays + case when use_free then 0 else p_count end,
    free = free - case when use_free then p_count else 0 end,
    card_chance = card_chance - case when use_chance then 1 else 0 end, card_luck = card_luck - case when p_skip is not null then 1 else 0 end,
    day = public.fco_today(), day_level = public.fco_tcdc_level(points), day_paid = day_paid or not use_free, updated_at = now() where user_id = uid;
  title := 'Thăng cấp đỉnh cao · ' || p_count || ' lượt' || case when use_free then ' miễn phí' else ' · −' || public.fco_inv_money(price) || ' FC' end
    || case when p_skip is not null then ' · Thẻ khí vận' else '' end;
  if use_chance then
    set2 := public.fco_tcdc_roll(p_count, st.points, p_skip, jp);
    if not sub then update public.fco_jackpot set pot = pot + p_count * (rules->'jackpot'->>'potPerPlay')::bigint where id = 1; end if;
    pend := jsonb_build_object('count', p_count, 'paid', price, 'free', use_free, 'title', title || ' · Thẻ cơ hội', 'sets', jsonb_build_array(set1->'shots', set2->'shots'));
    update public.fco_tcdc_players set pending = pend where user_id = uid;
    j := public.fco_jackpot_tick();
    return public.fco_tcdc_merge(uid, sy, jsonb_build_object('pending', pend, 'paid', price, 'state', public.fco_tcdc_view(uid), 'wallet', public.fco_wallet_json(uid), 'jackpot', public.fco_jackpot_view(j, uid)));
  end if;
  res := public.fco_tcdc_settle(uid, set1->'shots', true, title);
  select * into j from public.fco_jackpot where id = 1;
  return public.fco_tcdc_merge(uid, sy, res || jsonb_build_object('paid', price, 'state', public.fco_tcdc_view(uid), 'wallet', public.fco_wallet_json(uid), 'jackpot', public.fco_jackpot_view(j, uid)));
end;
$$;

-- Thẻ cơ hội: chọn bộ 0 / 1 (chọn được cả sau khi sự kiện kết thúc).
create or replace function public.fco_tcdc_choose(p_set integer) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare uid uuid := public.fco_require_user(); st public.fco_tcdc_players; res jsonb; j public.fco_jackpot; sy jsonb;
begin
  if p_set is null or p_set not in (0, 1) then raise exception 'FCO_BAD_COUNT' using errcode = '22023'; end if;
  perform public.fco_wallet_lock(uid);
  sy := public.fco_tcdc_sync(uid);
  select * into st from public.fco_tcdc_players where user_id = uid for update;
  if st.pending is null then raise exception 'FCO_TCSS_NO_PENDING' using errcode = 'P0001'; end if;
  update public.fco_tcdc_players set pending = null where user_id = uid;
  res := public.fco_tcdc_settle(uid, st.pending->'sets'->p_set, false, coalesce(st.pending->>'title', 'Thăng cấp đỉnh cao · Thẻ cơ hội'));
  select * into j from public.fco_jackpot where id = 1;
  return public.fco_tcdc_merge(uid, sy, res || jsonb_build_object('state', public.fco_tcdc_view(uid), 'wallet', public.fco_wallet_json(uid), 'jackpot', public.fco_jackpot_view(j, uid)));
end;
$$;

-- Nhận quà mốc: p_choices = phần quà (0..) của từng lượt chọn, 1–100 lượt một lần (một lượt = mảng 1 phần tử).
create or replace function public.fco_tcdc_claim(p_points integer, p_choices integer[]) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  uid uuid := public.fco_require_user(); st public.fco_tcdc_players; m jsonb; avail integer; n integer := coalesce(cardinality(p_choices), 0);
  rewards jsonb := '[]'; picks jsonb := '{}'; k integer; c integer; save jsonb; sy jsonb;
begin
  if n < 1 or n > 100 or array_position(p_choices, null) is not null then raise exception 'FCO_BAD_COUNT' using errcode = '22023'; end if;
  select x into m from jsonb_array_elements(public.fco_tcdc_data()->'milestones') x where (x->>'points')::integer = p_points;
  if m is null or exists (select 1 from unnest(p_choices) x where x < 0 or x >= jsonb_array_length(m->'options')) then raise exception 'FCO_TCSS_BAD_MS' using errcode = '22023'; end if;
  perform public.fco_wallet_lock(uid);
  sy := public.fco_tcdc_sync(uid);
  select * into st from public.fco_tcdc_players where user_id = uid for update;
  avail := public.fco_tcdc_ms_reach(st.points, p_points, (m->>'once')::boolean, st.paid_plays) - coalesce((st.ms->>p_points::text)::integer, 0);
  if avail < n then raise exception 'FCO_TCSS_MS_NONE' using errcode = 'P0001'; end if;
  for k, c in select x, count(*)::integer from unnest(p_choices) x group by x order by x loop
    rewards := rewards || (select jsonb_agg(public.fco_tcdc_times(r, c)) from jsonb_array_elements(m->'options'->k) r);
    picks := picks || jsonb_build_object(k::text, c);
  end loop;
  update public.fco_tcdc_players set ms = ms || jsonb_build_object(p_points::text, coalesce((ms->>p_points::text)::integer, 0) + n), updated_at = now() where user_id = uid;
  save := public.fco_tcdc_give(uid, rewards, 'Thăng cấp đỉnh cao · Quà mốc ' || public.fco_inv_money(p_points) || ' điểm' || case when n > 1 then ' x ' || n else '' end,
    'accum', jsonb_build_object('points', p_points, 'picks', picks, 'times', n, 'rewards', rewards));
  return public.fco_tcdc_merge(uid, sy, jsonb_build_object('rewards', rewards, 'save', save, 'state', public.fco_tcdc_view(uid), 'wallet', public.fco_wallet_json(uid)));
end;
$$;

-- Đổi 1 quà Shop (chỉ số 0..): đủ (số lần đã đổi + 1) × số vòng × 1.300 điểm và còn lượt chọn (vòng đã xong − tổng lần đã đổi).
create or replace function public.fco_tcdc_shop(p_item integer) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare uid uuid := public.fco_require_user(); st public.fco_tcdc_players; data jsonb := public.fco_tcdc_data(); it jsonb; rnd bigint; used integer; save jsonb; sy jsonb;
begin
  if p_item is null or p_item < 0 or data->'shop'->p_item is null then raise exception 'FCO_TCSS_BAD_MS' using errcode = '22023'; end if;
  it := data->'shop'->p_item; rnd := (data->>'round')::bigint;
  perform public.fco_wallet_lock(uid);
  sy := public.fco_tcdc_sync(uid);
  select * into st from public.fco_tcdc_players where user_id = uid for update;
  used := coalesce((st.shop->>p_item::text)::integer, 0);
  if st.points < (used + 1) * (it->>'rounds')::bigint * rnd then raise exception 'FCO_TCSS_SHOP_LOCKED' using errcode = 'P0001'; end if;
  if st.points / rnd - public.fco_tcdc_shop_used(st.shop) < 1 then raise exception 'FCO_TCSS_MS_NONE' using errcode = 'P0001'; end if;
  update public.fco_tcdc_players set shop = shop || jsonb_build_object(p_item::text, used + 1), updated_at = now() where user_id = uid;
  save := public.fco_tcdc_give(uid, it->'rewards', 'Thăng cấp đỉnh cao · Shop quà tích lũy đặc biệt', 'accum', jsonb_build_object('shop', p_item, 'rewards', it->'rewards'));
  return public.fco_tcdc_merge(uid, sy, jsonb_build_object('rewards', it->'rewards', 'save', save, 'state', public.fco_tcdc_view(uid), 'wallet', public.fco_wallet_json(uid)));
end;
$$;

-- Vòng quay đặc biệt: nhận lượt ở mọi mốc đã mở (p_goal null) hoặc một mốc.
create or replace function public.fco_tcdc_wheel_claim(p_goal integer default null) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare uid uuid := public.fco_require_user(); st public.fco_tcdc_players; reached integer; goals integer[]; sy jsonb;
begin
  perform public.fco_wallet_lock(uid);
  sy := public.fco_tcdc_sync(uid);
  select * into st from public.fco_tcdc_players where user_id = uid for update;
  reached := public.fco_tcdc_wheel_reached(st.paid_plays);
  if p_goal is null then
    goals := array(select g from generate_series(1, reached) g where not g = any(st.wheel_claimed));
    if cardinality(goals) = 0 then raise exception 'FCO_TCSS_WHEEL_NONE' using errcode = 'P0001'; end if;
  else
    if p_goal < 1 or p_goal > (public.fco_tcdc_rules()->'wheel'->>'goals')::integer then raise exception 'FCO_BAD_COUNT' using errcode = '22023'; end if;
    if p_goal > reached then raise exception 'FCO_TCSS_WHEEL_LOCKED' using errcode = 'P0001'; end if;
    if p_goal = any(st.wheel_claimed) then raise exception 'FCO_TCSS_WHEEL_CLAIMED' using errcode = 'P0001'; end if;
    goals := array[p_goal];
  end if;
  update public.fco_tcdc_players set wheel_claimed = wheel_claimed || goals, updated_at = now() where user_id = uid;
  return public.fco_tcdc_merge(uid, sy, jsonb_build_object('goals', to_jsonb(goals), 'state', public.fco_tcdc_view(uid)));
end;
$$;

create or replace function public.fco_tcdc_wheel(p_count integer) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare uid uuid := public.fco_require_user(); st public.fco_tcdc_players; data jsonb := public.fco_tcdc_data(); w integer[]; k integer; i integer; slots jsonb := '[]'; rewards jsonb := '[]'; save jsonb; sy jsonb;
begin
  if p_count is null or p_count < 1 or p_count > 20 then raise exception 'FCO_BAD_COUNT' using errcode = '22023'; end if;
  perform public.fco_wallet_lock(uid);
  sy := public.fco_tcdc_sync(uid);
  select * into st from public.fco_tcdc_players where user_id = uid for update;
  if public.fco_tcdc_wheel_spins(st.wheel_claimed) - st.wheel_used < p_count then raise exception 'FCO_TCSS_NO_SPIN' using errcode = 'P0001'; end if;
  w := array(select v::integer from jsonb_array_elements_text(data->'giftWeights') with ordinality x(v, n) order by n);
  for i in 1 .. p_count loop
    k := public.fco_tcdc_pick(w);
    slots := slots || to_jsonb(k);
    rewards := rewards || jsonb_build_array(data->'gifts'->k);
  end loop;
  update public.fco_tcdc_players set wheel_used = wheel_used + p_count, updated_at = now() where user_id = uid;
  save := public.fco_tcdc_give(uid, rewards, 'Thăng cấp đỉnh cao · Vòng quay đặc biệt x ' || p_count, 'wheel', jsonb_build_object('slots', slots, 'rewards', rewards));
  return public.fco_tcdc_merge(uid, sy, jsonb_build_object('slots', slots, 'rewards', rewards, 'save', save, 'state', public.fco_tcdc_view(uid), 'wallet', public.fco_wallet_json(uid)));
end;
$$;

-- Tuyển chọn: đúng N cầu thủ khác nhau trong danh sách, tổng giá ≤ trần → trừ 1 Huy Hiệu, nhận 1 người (tỷ lệ nghịch giá).
create or replace function public.fco_tcdc_draft(p_players integer[]) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  uid uuid := public.fco_require_user(); st public.fco_tcdc_players; rules jsonb := public.fco_tcdc_rules()->'draft'; sizes jsonb := rules->'sizes';
  need integer; n integer := coalesce(cardinality(p_players), 0); grp jsonb; total numeric := 0; inv_sum double precision := 0; r double precision; acc double precision := 0;
  picked integer; lvl integer; rec jsonb; d jsonb; card jsonb; chances jsonb := '[]'; sy jsonb;
begin
  perform public.fco_wallet_lock(uid);
  sy := public.fco_tcdc_sync(uid);
  select * into st from public.fco_tcdc_players where user_id = uid for update;
  if st.badges < 1 then raise exception 'FCO_TCDC_NO_BADGE' using errcode = 'P0001'; end if;
  need := (sizes->>least(st.draft_count, jsonb_array_length(sizes) - 1))::integer;
  if n <> need or (select count(distinct x) from unnest(p_players) x) <> need then raise exception 'FCO_DCSS_DRAFT_SIZE' using errcode = '22023'; end if;
  select jsonb_agg(jsonb_build_object('id', x, 'level', p.level, 'price', case when p.level is not null then public.fco_inv_price(x, p.level) end, 'uncapped', p.uncapped) order by x)
    into grp from unnest(p_players) x left join public.fco_tcdc_draft_pool p on p.player_id = x;
  if exists (select 1 from jsonb_array_elements(grp) g where g->>'level' is null) then raise exception 'FCO_DCSS_DRAFT_PLAYER' using errcode = '22023'; end if;
  if exists (select 1 from jsonb_array_elements(grp) g where coalesce((g->>'price')::bigint, 0) <= 0) then raise exception 'FCO_DCSS_DRAFT_PRICE' using errcode = 'P0001'; end if;
  select coalesce(sum((g->>'price')::numeric) filter (where not (g->>'uncapped')::boolean), 0), sum(1.0 / (g->>'price')::double precision) into total, inv_sum from jsonb_array_elements(grp) g;
  if total > (rules->>'cap')::numeric then raise exception 'FCO_TCDC_DRAFT_CAP' using errcode = 'P0001'; end if;
  r := random() * inv_sum;
  for rec in select g from jsonb_array_elements(grp) g loop
    acc := acc + 1.0 / (rec->>'price')::double precision;
    chances := chances || jsonb_build_array(jsonb_build_object('playerId', (rec->>'id')::integer, 'level', (rec->>'level')::integer, 'price', (rec->>'price')::bigint,
      'chance', round((1.0 / (rec->>'price')::double precision / inv_sum)::numeric, 6)));
    if picked is null and (r < acc or rec = grp->-1) then picked := (rec->>'id')::integer; lvl := (rec->>'level')::integer; end if;
  end loop;
  update public.fco_tcdc_players set badges = badges - 1, draft_count = draft_count + 1, updated_at = now() where user_id = uid;
  d := public.fco_inv_lock(uid);
  card := public.fco_inv_new_card(picked, lvl);
  d := d || jsonb_build_object('cards', jsonb_build_array(card) || coalesce(d->'cards', '[]'));
  d := public.fco_inv_history(d, 'event', 'Thăng cấp đỉnh cao · Tuyển chọn (lần ' || (st.draft_count + 1) || ')',
    public.fco_inv_name(picked) || ' +' || lvl || ' · OVR ' || public.fco_inv_ovr(picked, lvl) || ' · chọn từ ' || need || ' cầu thủ, tổng ' || public.fco_inv_money(total::bigint) || ' BP');
  insert into public.fco_tcdc_log (user_id, kind, data) values (uid, 'pick', jsonb_build_object('playerId', picked, 'level', lvl, 'total', total::bigint, 'size', need));
  return public.fco_tcdc_merge(uid, sy, jsonb_build_object('card', card, 'playerId', picked, 'level', lvl, 'chances', chances, 'total', total::bigint,
    'state', public.fco_tcdc_view(uid), 'wallet', public.fco_wallet_json(uid), 'save', public.fco_inv_store(uid, d)));
end;
$$;

-- Lịch sử: 50 dòng mới nhất của một loại (got / accum / pick / wheel), at = mili giây.
create or replace function public.fco_tcdc_history(p_kind text) returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('at', (extract(epoch from l.at) * 1000)::bigint, 'data', l.data) order by l.id desc), '[]'::jsonb)
  from (select * from public.fco_tcdc_log where user_id = public.fco_require_user() and kind = p_kind order by id desc limit 50) l
$$;

revoke all on function public.fco_tcdc_open(), public.fco_tcdc_pick(integer[]), public.fco_tcdc_times(jsonb, integer), public.fco_tcdc_level(bigint),
  public.fco_tcdc_wheel_spins(integer[]), public.fco_tcdc_wheel_reached(integer), public.fco_tcdc_ms_reach(bigint, integer, boolean, integer), public.fco_tcdc_shop_used(jsonb),
  public.fco_tcdc_view(uuid), public.fco_tcdc_sync(uuid), public.fco_tcdc_merge(uuid, jsonb, jsonb), public.fco_tcdc_give(uuid, jsonb, text, text, jsonb),
  public.fco_tcdc_roll(integer, bigint, integer, jsonb), public.fco_tcdc_auto_claim(uuid), public.fco_tcdc_settle(uuid, jsonb, boolean, text)
  from public, anon, authenticated;
revoke all on function public.fco_tcdc_state(), public.fco_tcdc_mission(), public.fco_tcdc_play(integer, boolean, boolean, integer), public.fco_tcdc_choose(integer),
  public.fco_tcdc_claim(integer, integer[]), public.fco_tcdc_shop(integer), public.fco_tcdc_wheel_claim(integer), public.fco_tcdc_wheel(integer),
  public.fco_tcdc_draft(integer[]), public.fco_tcdc_history(text) from public, anon;
grant execute on function public.fco_tcdc_state(), public.fco_tcdc_mission(), public.fco_tcdc_play(integer, boolean, boolean, integer), public.fco_tcdc_choose(integer),
  public.fco_tcdc_claim(integer, integer[]), public.fco_tcdc_shop(integer), public.fco_tcdc_wheel_claim(integer), public.fco_tcdc_wheel(integer),
  public.fco_tcdc_draft(integer[]), public.fco_tcdc_history(text) to authenticated;

-- Reset tài khoản xoá luôn tiến trình sự kiện này (vá hàm đang chạy như 202612180010).
do $$
declare def text := pg_get_functiondef('public.fco_admin_account_reset(uuid, boolean)'::regprocedure); fixed text;
begin
  if position('fco_tcdc_players' in def) > 0 then return; end if;
  fixed := regexp_replace(def, '(insert\s+into\s+public\.fco_fc_ledger\s*\()',
    '/* 202612240012: Thăng cấp đỉnh cao */ delete from public.fco_tcdc_players where user_id = p_user; delete from public.fco_tcdc_log where user_id = p_user;' || E'\n  ' || '\1');
  if fixed = def then raise exception 'không thấy dòng ghi sổ FC trong fco_admin_account_reset, không vá được'; end if;
  execute fixed;
end $$;

notify pgrst, 'reload schema';

commit;

-- Kiểm tra sau khi chạy (chỉ đọc): 8 cấp · 24 mốc · 16 quà Shop · số cầu thủ tuyển chọn · true (người chơi gọi được) · true (reset tài khoản xoá sự kiện).
select jsonb_array_length(public.fco_tcdc_data()->'ring') as "cấp", jsonb_array_length(public.fco_tcdc_data()->'milestones') as "mốc", jsonb_array_length(public.fco_tcdc_data()->'shop') as "Shop",
  (select count(*) from public.fco_tcdc_draft_pool) as "cầu thủ tuyển chọn", has_function_privilege('authenticated', 'public.fco_tcdc_play(integer, boolean, boolean, integer)', 'execute') as "chơi được",
  position('fco_tcdc_players' in pg_get_functiondef('public.fco_admin_account_reset(uuid, boolean)'::regprocedure)) > 0 as "reset xoá sự kiện";
