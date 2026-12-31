begin;

-- Sự kiện "Tạo thẻ cầu thủ của bạn" (người dùng 2026-12-31 "phục hồi lượt tạo cho người đã mất lượt"):
--   · Trước 202612310002, admin bấm "Đã tạo thẻ" là thanh về 0, ai nạp quá 40.000 FC thì mất phần vượt. File này trả lại phần vượt của lần bấm gần nhất:
--     vd. nạp 95.000 FC, tạo 1 thẻ → trả 55.000 FC tích luỹ = 1 vé 136 + 15.000 FC của vòng sau (vé 130).
--   · Chỉ là FC tích luỹ của sự kiện, KHÔNG cộng FC vào ví. FC nạp sau lần bấm đó vẫn giữ nguyên và cộng chung.
--   · Mỗi người chỉ được trả một lần (bảng fco_mycard_restores), chạy lại không trả thêm.
--   · Máy chủ không giữ mốc của các lần bấm cũ hơn: ai có thể đã mất thêm ở đó thì chỉ hiện "CẦN XEM TAY" ở kết quả, không tự trả.
-- Chạy sau 202612310002_fco_mycard_rounds.sql. Không cần Đồng bộ dữ liệu.

do $$ begin
  if to_regprocedure('public.fco_mycard_round_fc()') is null then raise exception 'Chạy 202612310002_fco_mycard_rounds.sql trước.'; end if;
end $$;

create table if not exists public.fco_mycard_restores (
  user_id uuid primary key references auth.users(id) on delete cascade,
  press_at timestamptz not null,   -- lần bấm "Đã tạo thẻ" làm mất phần vượt
  fc bigint not null check (fc > 0),
  restored_at timestamptz not null default now()
);
alter table public.fco_mycard_restores enable row level security;
revoke all on public.fco_mycard_restores from public, anon, authenticated;

-- FC nạp trong đợt, từ p_from (null = đầu đợt) tới trước p_to.
create or replace function public.fco_mycard_raw(p_uid uuid, p_from timestamptz, p_to timestamptz) returns bigint language sql stable security definer set search_path = '' as $$
  select coalesce(sum(l.delta), 0)::bigint from public.fco_fc_ledger l join public.fco_mycard_event e on e.id = 1
  where l.user_id = p_uid and l.reason = 'admin' and l.created_at >= greatest(e.starts_at, coalesce(p_from, e.starts_at)) and l.created_at < p_to
    and (e.ends_at is null or l.created_at < e.ends_at)
$$;
revoke all on function public.fco_mycard_raw(uuid, timestamptz, timestamptz) from public, anon, authenticated;

do $$
declare r public.fco_mycard_resets; u uuid; v_start timestamptz; v_from timestamptz; v_lost bigint; v_round bigint := public.fco_mycard_round_fc();
begin
  select starts_at into v_start from public.fco_mycard_event where id = 1;
  for u in select user_id from public.fco_mycard_resets order by user_id loop
    perform pg_advisory_xact_lock(hashtextextended('fco_mycard:' || u::text, 0));
    select * into r from public.fco_mycard_resets where user_id = u for update;
    continue when r.reset_at is null or r.reset_at < v_start or exists (select 1 from public.fco_mycard_restores s where s.user_id = u);
    if r.used_fc = 0 and r.card_at = r.reset_at and (r.prev_reset_at is not null or r.cards = 1) then
      -- Chưa tạo thêm thẻ nào từ lần bấm đó: đổi "về 0" thành "trừ một vòng 40.000 FC".
      v_from := r.prev_reset_at;
      v_lost := public.fco_mycard_raw(u, v_from, r.reset_at) - r.prev_used_fc - v_round;
      continue when v_lost <= 0;
      insert into public.fco_mycard_restores (user_id, press_at, fc) values (u, r.reset_at, v_lost);
      update public.fco_mycard_resets set reset_at = v_from, used_fc = r.prev_used_fc + v_round where user_id = u;
    elsif r.used_fc > 0 and r.cards - r.used_fc / v_round = 1 then
      -- Lần bấm đó là thẻ đầu tiên, sau đó đã tạo thêm thẻ theo luật mới: tính lại từ đầu đợt, trừ thêm một vòng (cả mốc dùng khi Trả lại vé).
      v_lost := public.fco_mycard_raw(u, null, r.reset_at) - v_round;
      continue when v_lost <= 0;
      insert into public.fco_mycard_restores (user_id, press_at, fc) values (u, r.reset_at, v_lost);
      update public.fco_mycard_resets set reset_at = null, used_fc = r.used_fc + v_round,
        prev_reset_at = case when r.prev_reset_at = r.reset_at then null else r.prev_reset_at end,
        prev_used_fc = case when r.prev_reset_at = r.reset_at then r.prev_used_fc + v_round else r.prev_used_fc end where user_id = u;
    end if;
  end loop;
end $$;

commit;

-- Kết quả (chỉ đọc, có Gmail người chơi: chỉ dùng nội bộ). Không có dòng nào = không ai mất phần vượt.
select 'ĐÃ TRẢ' as "việc", u.email as "Gmail", s.fc as "FC tích luỹ trả lại", public.fco_mycard_fc(u.id) as "FC tích luỹ đang có",
  public.fco_mycard_fc(u.id) / 40000 || ' vé OVR 136' || coalesce(' + 1 vé OVR ' || public.fco_mycard_max_ovr(public.fco_mycard_fc(u.id) % 40000), '') as "vé đang có",
  to_char(s.press_at at time zone 'Asia/Ho_Chi_Minh', 'HH24:MI DD/MM/YYYY') as "mất ở lần tạo thẻ lúc"
from public.fco_mycard_restores s join auth.users u on u.id = s.user_id
union all
select 'CẦN XEM TAY', u.email, x.fc - 40000, public.fco_mycard_fc(u.id), 'số FC ở cột 3 là mức nhiều nhất có thể đã mất ở các lần tạo thẻ cũ hơn',
  'trước ' || to_char(x.at at time zone 'Asia/Ho_Chi_Minh', 'HH24:MI DD/MM/YYYY')
from public.fco_mycard_resets r join auth.users u on u.id = r.user_id
cross join lateral (select t.at, public.fco_mycard_raw(r.user_id, null, t.at) as fc from (select
  case when exists (select 1 from public.fco_mycard_restores s where s.user_id = r.user_id) then r.reset_at else coalesce(r.prev_reset_at, r.reset_at) end as at) t) x
where x.at is not null and x.fc > 40000 and r.cards > 1
order by 1 desc, 3 desc;
