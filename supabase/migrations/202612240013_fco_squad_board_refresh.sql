begin;

-- BXH GIÁ TRỊ ĐỘI HÌNH TỰ CẬP NHẬT (người dùng 2026-12-24: "Tại sao bxh không cập nhật giá trị đh").
-- Nguyên nhân: fco_ranks.squad_value là số LƯU SẴN, chỉ tính lại khi chính HLV đó mở game / lưu đội hình. Giá thẻ đổi (bảng giá mới, chia BP 32,
-- nâng OVR 34 mùa, dao động mỗi 2 giờ) thì HLV không vào game vẫn giữ số cũ → bảng xếp lẫn số cũ và số mới.
-- Từ đây:
--   · Chạy file này: tính lại một lần cho mọi HLV đang có dòng BXH.
--   · Mỗi lần có người mở BXH (fco_leaderboard), nếu lượt trước đã quá 10 phút: tính lại 40 HLV đầu bảng + 20 HLV kế tiếp (xoay vòng hết danh sách).
--   · Sau khi admin bấm Đồng bộ dữ liệu (fco_inventory.synced_at đổi): quét nhanh 100 HLV mỗi 20 giây cho tới hết danh sách.
--   · Chỉ ghi dòng có số đổi; nhiều người mở cùng lúc thì chỉ một người tính (skip locked); lỗi khi tính lại không làm hỏng BXH.
--   · fco_squad_value: cùng kết quả như 202611140009 (11 người đá chính của đội hình đang dùng), nhưng đọc danh sách thẻ 1 lần thay vì 11 lần.
-- Test: tests/squad-board-refresh.test.ts, supabase/tests/fco-squad-board-refresh.pglite.mjs.
-- Chạy SAU 202612240012_fco_tcdc.sql. Chạy lại được. Không cần cập nhật game.

create or replace function public.fco_squad_value(p_uid uuid) returns bigint
language plpgsql stable security definer set search_path = '' as $$
declare d jsonb; act integer := 0; s jsonb; total numeric;
begin
  if not exists (select 1 from public.fco_cat_players) then return null; end if;
  select data into d from public.fco_game_saves where user_id = p_uid;
  if d is null or jsonb_typeof(d->'lineups') is distinct from 'object' or jsonb_typeof(d->'lineups'->'sets') is distinct from 'array' then return 0; end if;
  if jsonb_typeof(d->'lineups'->'active') = 'number' then act := least(greatest(floor((d->'lineups'->>'active')::numeric), 0), 2)::integer; end if;
  s := d->'lineups'->'sets'->act;
  if jsonb_typeof(s) is distinct from 'object' or jsonb_typeof(s->'slots') is distinct from 'array'
     or jsonb_typeof(d->'squad') is distinct from 'array' or jsonb_typeof(d->'cards') is distinct from 'array' then return 0; end if;
  -- Số ngoài khoảng hợp lệ (bản lưu hỏng) tính 0, không báo lỗi — một bản lưu hỏng không được làm kẹt lượt tính của cả nhóm.
  select sum(case when (c.card->>'playerId')::numeric between 1 and 1000000000 and (c.card->>'level')::numeric between 1 and 100
    then coalesce(public.fco_inv_price((c.card->>'playerId')::numeric::integer, (c.card->>'level')::numeric::integer, now()), 0) else 0 end) into total
  from (
    select distinct on (e.card->>'uid') e.card
    from jsonb_array_elements(d->'cards') with ordinality e(card, o)
    where e.card->>'uid' in (
      select x.v #>> '{}' from jsonb_array_elements(s->'slots') with ordinality x(v, i)
      where x.i <= 11 and jsonb_typeof(x.v) = 'string' and (d->'squad') ? (x.v #>> '{}'))
    order by e.card->>'uid', e.o
  ) c
  where jsonb_typeof(c.card->'playerId') = 'number' and jsonb_typeof(c.card->'level') = 'number';
  return coalesce(total, 0)::bigint;
end;
$$;
revoke all on function public.fco_squad_value(uuid) from public, anon, authenticated;

create table if not exists public.fco_squad_board (
  id integer primary key default 1 check (id = 1),
  at timestamptz not null default '-infinity',  -- lượt tính gần nhất
  next_after uuid,                              -- xoay vòng: đã tính tới HLV này
  synced_at timestamptz,                        -- lần Đồng bộ dữ liệu mà bảng đang theo
  sweeping boolean not null default false       -- đang quét nhanh hết danh sách (vừa Đồng bộ dữ liệu)
);
alter table public.fco_squad_board enable row level security;
revoke all on public.fco_squad_board from public, anon, authenticated;
insert into public.fco_squad_board (id) values (1) on conflict (id) do nothing;

create or replace function public.fco_squad_board_refresh() returns integer
language plpgsql volatile security definer set search_path = '' as $$
declare st public.fco_squad_board; synced timestamptz; ids uuid[]; batch uuid[]; size integer; n integer := 0;
begin
  select * into st from public.fco_squad_board where id = 1;
  select i.synced_at into synced from public.fco_inventory i where i.id = 1;
  if not found or (st.at > now() - case when st.sweeping or st.synced_at is distinct from synced then interval '20 seconds' else interval '10 minutes' end) then return 0; end if;
  -- Người khác đang tính thì thôi; khoá xong đọc lại vì có thể họ vừa tính xong.
  select * into st from public.fco_squad_board where id = 1 for update skip locked;
  if not found then return 0; end if;
  if st.synced_at is distinct from synced then st.sweeping := true; st.next_after := null; st.synced_at := synced; st.at := '-infinity'; end if;
  if (st.at > now() - case when st.sweeping then interval '20 seconds' else interval '10 minutes' end) then return 0; end if;
  size := case when st.sweeping then 100 else 20 end;
  select array_agg(t.user_id order by t.user_id) into batch
  from (select r.user_id from public.fco_ranks r where st.next_after is null or r.user_id > st.next_after order by r.user_id limit size) t;
  if coalesce(array_length(batch, 1), 0) < size then st.next_after := null; st.sweeping := false; else st.next_after := batch[size]; end if;
  select array_agg(x.user_id) into ids from (
    select unnest(batch) as user_id
    union
    select t.user_id from (select r.user_id from public.fco_ranks r where r.squad_value > 0 order by r.squad_value desc, r.squad_at limit 40) t
  ) x;
  update public.fco_squad_board set at = now(), next_after = st.next_after, synced_at = st.synced_at, sweeping = st.sweeping where id = 1;
  -- Một câu lệnh cho cả nhóm: trigger tin LIVE "lên Top 1" chỉ thấy bảng sau khi mọi dòng đã đổi → không báo nhầm giữa chừng.
  with v as materialized (select u as user_id, public.fco_squad_value(u) as value from unnest(ids) u)
  update public.fco_ranks r set squad_value = v.value, squad_at = now()
  from v where r.user_id = v.user_id and v.value is not null and r.squad_value is distinct from v.value;
  get diagnostics n = row_count;
  return n;
exception when others then
  raise warning 'fco_squad_board_refresh: %', sqlerrm;
  return 0;
end;
$$;
revoke all on function public.fco_squad_board_refresh() from public, anon, authenticated;

-- fco_leaderboard: gọi tính lại trước khi đọc bảng. Vá thân hàm đang chạy (chịu CRLF) để giữ các bản vá trước (top 30…).
do $$
declare def text; fixed text;
begin
  def := pg_get_functiondef('public.fco_leaderboard()'::regprocedure);
  if position('fco_squad_board_refresh' in def) = 0 then
    fixed := regexp_replace(def, '(select\s+\*\s+into\s+me\s+from\s+public\.fco_ranks\s+where\s+user_id\s*=\s*uid\s*;)', 'perform public.fco_squad_board_refresh();  /* 202612240013 */ \1');
    if fixed = def then raise exception 'fco_leaderboard đang chạy khác bản mong đợi, không vá được'; end if;
    execute fixed;
  end if;
end $$;
-- Hàm nay có ghi dữ liệu nên không còn "stable" (PostgREST chạy hàm stable trong giao dịch chỉ đọc).
alter function public.fco_leaderboard() volatile;

-- Tính lại một lần cho mọi HLV.
with v as materialized (select r.user_id, public.fco_squad_value(r.user_id) as value from public.fco_ranks r)
update public.fco_ranks r set squad_value = v.value, squad_at = now()
from v where r.user_id = v.user_id and v.value is not null and r.squad_value is distinct from v.value;
update public.fco_squad_board set at = now(), next_after = null, sweeping = false,
  synced_at = (select synced_at from public.fco_inventory where id = 1) where id = 1;

notify pgrst, 'reload schema';
commit;

-- Kiểm tra: 10 HLV đầu bảng, số đang lưu phải bằng số tính ngay lúc này; kèm lần Đồng bộ dữ liệu gần nhất.
select public.fco_public_name(r.user_id) as hlv, r.squad_value as dang_luu, public.fco_squad_value(r.user_id) as tinh_lai,
  (select synced_at from public.fco_inventory where id = 1) as dong_bo_luc
from public.fco_ranks r where r.squad_value > 0 order by r.squad_value desc, r.squad_at limit 10;
