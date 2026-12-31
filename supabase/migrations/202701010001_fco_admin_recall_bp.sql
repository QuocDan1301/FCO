-- Admin thu hồi BP (người dùng 2027-01-01 "Thêm tính năng thu hồi bp và fc cho admin"): Quản trị → Tài khoản → Quản lý → "Thu hồi BP / FC",
-- hoặc chọn nhiều tài khoản → "Thu hồi". FC đã có sẵn từ 202611130003_fco_admin_deduct.sql, file này thêm phần BP, cùng cách làm.
--   · Trừ thẳng số dư BP trong kho máy chủ; người chơi thấy dòng "Admin thu hồi BP" kèm lý do trong lịch sử.
--   · Chỉ trừ BP trong số dư. BP đang nằm ở lệnh mua trên chợ, tiền bán chưa nhận, quà Admin chưa nhận: không đụng.
--   · p_clamp = false: không đủ thì bỏ qua tài khoản đó. true: không đủ thì trừ hết số đang có (về 0, không bao giờ âm).
--   · Mỗi lần gọi tối đa 50 tài khoản; remaining = số còn lại, game gọi tiếp tới 0.
--   · p_batch: tài khoản đã xử lý trong đợt thì bỏ qua → bấm lại sau lỗi mạng không trừ hai lần.
--   · "Tất cả khớp bộ lọc" (p_all) bỏ qua tài khoản admin.
--   · Người chơi đang online còn giữ số BP cũ trên máy: lần đồng bộ kế tiếp không bị ghi nhầm là "Sửa bản lưu" (fco_flag).
-- Chạy sau 202611140010_fco_cheat_guard.sql. Chạy lại được. Không cần Đồng bộ dữ liệu.
begin;

do $$ begin
  if to_regprocedure('public.fco_flag(uuid, text, jsonb)') is null then raise exception 'Chạy 202611140010_fco_cheat_guard.sql trước.'; end if;
end $$;

-- Sổ thu hồi BP. bp = 0: tài khoản được xét trong đợt nhưng không đủ BP nên bỏ qua.
create table if not exists public.fco_bp_recalls (
  batch uuid not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  admin_id uuid,
  requested bigint not null check (requested > 0),
  bp bigint not null check (bp >= 0),
  before_bp bigint not null default 0,
  note text not null default '',
  created_at timestamptz not null default now(),
  primary key (batch, user_id)
);
create index if not exists fco_bp_recalls_user on public.fco_bp_recalls (user_id, created_at desc) where bp > 0;
alter table public.fco_bp_recalls enable row level security;
revoke all on public.fco_bp_recalls from public, anon, authenticated;

create or replace function public.fco_admin_recall_bp(p_batch uuid, p_amount bigint, p_users uuid[] default null, p_all boolean default false, p_search text default null,
  p_status text default null, p_clamp boolean default false, p_note text default '') returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  admin_id uuid := public.fco_require_admin();
  q text := nullif(lower(trim(coalesce(p_search, ''))), '');
  note text := left(trim(coalesce(p_note, '')), 200);
  need bigint;
  targets uuid[];
  chunk uuid[];
  no_save integer;
  t uuid;
  d jsonb;
  have bigint;
  take bigint;
  balance bigint := null;
begin
  if p_batch is null or p_all is null then raise exception 'Invalid recall request' using errcode = '22023'; end if;
  if p_amount is null or p_amount <= 0 or p_amount > 9000000000000000 then raise exception 'FCO_BAD_BP' using errcode = '22023'; end if;
  if not p_all and coalesce(cardinality(p_users), 0) = 0 then raise exception 'FCO_NO_ACCOUNTS' using errcode = '22023'; end if;
  if not p_all and cardinality(p_users) > 5000 then raise exception 'FCO_TOO_MANY_ACCOUNTS' using errcode = '22023'; end if;
  need := case when coalesce(p_clamp, false) then 1 else p_amount end;
  -- Không đọc số dư ở đây (bản lưu lớn, đọc hết mọi tài khoản mỗi lượt rất nặng): chỉ xét số dư của 50 tài khoản trong lượt.
  with picked as (
    select u.id, u.created_at, exists (select 1 from public.fco_game_saves s where s.user_id = u.id) as has_save from auth.users u
    where (case when p_all
        then (q is null or position(q in public.fco_login_name(u.email)) > 0) and public.fco_account_status_match(u.id, p_status)
          and not exists (select 1 from public.fco_admins a where a.user_id = u.id)
        else u.id = any(p_users) end)
      and not exists (select 1 from public.fco_bp_recalls r where r.batch = p_batch and r.user_id = u.id))
  select coalesce(array_agg(p.id order by p.created_at, p.id) filter (where p.has_save), '{}'), count(*) filter (where not p.has_save)
  into targets, no_save from picked p;
  chunk := targets[1:50];
  foreach t in array chunk loop
    d := public.fco_inv_lock(t);
    have := case when jsonb_typeof(d->'balance') = 'number' then floor((d->>'balance')::numeric)::bigint else 0 end;
    -- Kho chưa do máy chủ giữ thì máy người chơi sẽ ghi đè lại số cũ: bỏ qua.
    take := case when have >= need and public.fco_inv_server_owned(t) then least(p_amount, have) else 0 end;
    -- Hai lệnh cùng đợt chạy song song: lệnh sau đợi khoá ở trên rồi thấy dòng này, không trừ lần hai.
    insert into public.fco_bp_recalls (batch, user_id, admin_id, requested, bp, before_bp, note) values (p_batch, t, admin_id, p_amount, take, have, note)
      on conflict (batch, user_id) do nothing;
    if not found or take = 0 then continue; end if;
    balance := have - take;
    d := d || jsonb_build_object('balance', balance);
    d := public.fco_inv_history(d, 'gift', 'Admin thu hồi BP', '−' || public.fco_inv_money(take) || ' BP' || case when note <> '' then ' · ' || note else '' end);
    perform public.fco_inv_store(t, d);
  end loop;
  return jsonb_build_object('balance', balance, 'remaining', greatest(cardinality(targets) - cardinality(chunk), 0),
    'skipped', no_save + (select count(*) from public.fco_bp_recalls r where r.batch = p_batch and r.bp = 0),
    'done', (select count(*) from public.fco_bp_recalls r where r.batch = p_batch and r.bp > 0),
    'doneBp', (select coalesce(sum(r.bp), 0) from public.fco_bp_recalls r where r.batch = p_batch));
end;
$$;

-- Lịch sử thu hồi BP của một tài khoản (BP không có sổ cái như FC).
create or replace function public.fco_admin_bp_recalls(p_user uuid) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
begin
  perform public.fco_require_admin();
  return jsonb_build_object(
    'totalBp', coalesce((select sum(bp) from public.fco_bp_recalls where user_id = p_user), 0),
    'items', coalesce((select jsonb_agg(jsonb_build_object('bp', x.bp, 'left', x.before_bp - x.bp, 'note', x.note,
        'time', (extract(epoch from x.created_at) * 1000)::bigint) order by x.created_at desc)
      from (select * from public.fco_bp_recalls where user_id = p_user and bp > 0 order by created_at desc limit 10) x), '[]'::jsonb));
end;
$$;

-- Như 202611140010, thêm: BP gửi lên không quá số người đó có trước lần thu hồi trong 7 ngày qua (và số thẻ bình thường) = máy chưa kịp nhận số mới, không phải sửa bản lưu.
create or replace function public.fco_flag(p_uid uuid, p_kind text, p_detail jsonb) returns integer
language plpgsql volatile security definer set search_path = '' as $$
declare n integer;
begin
  if p_uid is null then return 0; end if;
  if p_kind = 'save_tamper' and jsonb_typeof(p_detail->'bp') = 'number'
    and (p_detail->>'bp')::numeric > coalesce((p_detail->>'serverBp')::numeric, 0) * 10 + 10000000000
    and coalesce((p_detail->>'cards')::integer, 0) <= coalesce((p_detail->>'serverCards')::integer, 0) + 200
    and exists (select 1 from public.fco_bp_recalls r where r.user_id = p_uid and r.bp > 0 and r.created_at > now() - interval '7 days'
      and r.before_bp >= (p_detail->>'bp')::numeric) then
    return 0;
  end if;
  insert into public.fco_cheat_flags as f (user_id, kind, hits, detail, window_at, window_hits) values (p_uid, p_kind, 1, p_detail, now(), 1)
  on conflict (user_id, kind) do update set hits = f.hits + 1, last_at = now(), detail = coalesce(excluded.detail, f.detail),
    window_hits = case when f.window_at < now() - interval '10 minutes' then 1 else f.window_hits + 1 end,
    window_at = case when f.window_at < now() - interval '10 minutes' then now() else f.window_at end
  returning window_hits into n;
  return n;
end;
$$;

revoke all on function public.fco_admin_recall_bp(uuid, bigint, uuid[], boolean, text, text, boolean, text), public.fco_admin_bp_recalls(uuid), public.fco_flag(uuid, text, jsonb) from public, anon, authenticated;
grant execute on function public.fco_admin_recall_bp(uuid, bigint, uuid[], boolean, text, text, boolean, text), public.fco_admin_bp_recalls(uuid) to authenticated;

notify pgrst, 'reload schema';

commit;

-- Kết quả (chỉ đọc): phải là true.
select to_regprocedure('public.fco_admin_recall_bp(uuid, bigint, uuid[], boolean, text, text, boolean, text)') is not null as "thu hồi BP đã sẵn sàng";
