begin;

-- Đường chuyền siêu sao · LỊCH SỬ NHẬN QUÀ trên máy chủ (người dùng 2026-12-04: "thay đổi giao diện lịch sử trong sự kiện", ảnh mẫu 4 tab).
-- Chạy SAU 202612040019_fco_dcss_rank.sql. Chạy lại được.
--   · Bảng fco_dcss_log: mỗi lần nhận quà 1 dòng, 4 loại: 'shot' (từng cú sút của lượt chơi / bộ Thẻ Cơ Hội đã chọn), 'ms' (quà tích luỹ: mốc tự nhận, mốc chọn 1 trong 3,
--     mở thưởng mốc 750 / 1.500, Shop), 'wheel' (Vòng Quay Đặc Biệt), 'tactic' (Góc chiến thuật: thẻ đã chọn + quà Thẻ quà tặng, nhiệm vụ chiến thuật hoàn thành).
--     Giữ 100 lần ghi gần nhất mỗi loại mỗi tài khoản. Chỉ ghi từ lúc chạy file này (lượt cũ không có chi tiết xu / điểm).
--   · Ghi bằng cách BỌC hàm: fco_dcss_play_cards / fco_dcss_choose / fco_dcss_wheel_spin / fco_dcss_tactic_pick / fco_dcss_tactic_quick được đổi tên thành ..._core
--     (thân giữ nguyên), hàm cùng tên mới gọi _core rồi ghi lịch sử từ kết quả trả về. Migration SAU NÀY sửa 5 hàm này thì sửa bản _core, đừng create or replace tên cũ
--     (sẽ mất phần ghi lịch sử) — tests/dcss.test.ts kiểm tra điều này.
--   · fco_dcss_ms_give (202612040016) và trigger fco_dcss_ms_quick_trigger (202612040009) chép nguyên, chỉ thêm 1 dòng ghi.
--   · Reset tài khoản (xoá fco_dcss_players) xoá luôn lịch sử DCSS của tài khoản đó.
--   · Người chơi đọc bằng fco_dcss_history(loại): 'shot' trả 200 cú gần nhất, loại khác 100 dòng gần nhất.

create table if not exists public.fco_dcss_log (
  id bigserial primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('shot', 'ms', 'wheel', 'tactic')),
  title text not null default '',
  data jsonb not null default '[]' check (jsonb_typeof(data) = 'array'),
  at timestamptz not null default now()
);
create index if not exists fco_dcss_log_user on public.fco_dcss_log(user_id, kind, id desc);
alter table public.fco_dcss_log enable row level security;
revoke all on public.fco_dcss_log from anon, authenticated;
revoke all on sequence public.fco_dcss_log_id_seq from anon, authenticated;

create or replace function public.fco_dcss_log_add(p_uid uuid, p_kind text, p_title text, p_data jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare cut bigint;
begin
  if p_uid is null or jsonb_typeof(p_data) is distinct from 'array' or jsonb_array_length(p_data) = 0 then return; end if;
  insert into public.fco_dcss_log (user_id, kind, title, data) values (p_uid, p_kind, coalesce(p_title, ''), p_data);
  select id into cut from public.fco_dcss_log where user_id = p_uid and kind = p_kind order by id desc offset 100 limit 1;
  if cut is not null then delete from public.fco_dcss_log where user_id = p_uid and kind = p_kind and id <= cut; end if;
end;
$$;

-- Đổi tên hàm gốc thành _core (chỉ lần chạy đầu).
do $$
begin
  if to_regprocedure('public.fco_dcss_play_cards_core(integer, integer, boolean, boolean, text[])') is null then
    alter function public.fco_dcss_play_cards(integer, integer, boolean, boolean, text[]) rename to fco_dcss_play_cards_core;
  end if;
  if to_regprocedure('public.fco_dcss_choose_core(integer)') is null then
    alter function public.fco_dcss_choose(integer) rename to fco_dcss_choose_core;
  end if;
  if to_regprocedure('public.fco_dcss_wheel_spin_core(integer)') is null then
    alter function public.fco_dcss_wheel_spin(integer) rename to fco_dcss_wheel_spin_core;
  end if;
  if to_regprocedure('public.fco_dcss_tactic_pick_core(integer)') is null then
    alter function public.fco_dcss_tactic_pick(integer) rename to fco_dcss_tactic_pick_core;
  end if;
  if to_regprocedure('public.fco_dcss_tactic_quick_core(integer, text[])') is null then
    alter function public.fco_dcss_tactic_quick(integer, text[]) rename to fco_dcss_tactic_quick_core;
  end if;
end $$;

-- Kết quả lượt chơi / bộ quà đã chọn: các cú sút + nhiệm vụ chiến thuật vừa xong.
create or replace function public.fco_dcss_log_play(p_out jsonb) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform public.fco_dcss_log_add(auth.uid(), 'shot', '', coalesce(p_out->'plays', '[]'));
  perform public.fco_dcss_log_add(auth.uid(), 'tactic', 'Nhiệm vụ chiến thuật',
    coalesce((select jsonb_agg(jsonb_build_object('mission', m)) from jsonb_array_elements(case when jsonb_typeof(p_out->'missions') = 'array' then p_out->'missions' else '[]' end) m), '[]'));
end;
$$;

create or replace function public.fco_dcss_play_cards(p_count integer, p_coupon integer default null, p_special boolean default false,
  p_chance boolean default false, p_luck text[] default null) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare o jsonb;
begin
  o := public.fco_dcss_play_cards_core(p_count, p_coupon, p_special, p_chance, p_luck);
  perform public.fco_dcss_log_play(o);
  return o;
end;
$$;

create or replace function public.fco_dcss_choose(p_set integer) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare o jsonb;
begin
  o := public.fco_dcss_choose_core(p_set);
  perform public.fco_dcss_log_play(o);
  return o;
end;
$$;

create or replace function public.fco_dcss_wheel_spin(p_count integer) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare o jsonb;
begin
  o := public.fco_dcss_wheel_spin_core(p_count);
  perform public.fco_dcss_log_add(auth.uid(), 'wheel', 'Vòng Quay Đặc Biệt ' || p_count || ' lần', coalesce(o->'spins', '[]'));
  return o;
end;
$$;

create or replace function public.fco_dcss_tactic_pick(p_index integer) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare o jsonb;
begin
  o := public.fco_dcss_tactic_pick_core(p_index);
  if o ? 'card' then
    perform public.fco_dcss_log_add(auth.uid(), 'tactic', 'Chọn thẻ chiến thuật', jsonb_build_array(jsonb_build_object('card', o->'card', 'prizes', coalesce(o->'prizes', '[]'))));
  end if;
  return o;
end;
$$;

create or replace function public.fco_dcss_tactic_quick(p_count integer, p_order text[] default '{}') returns jsonb
language plpgsql security definer set search_path = '' as $$
declare o jsonb; items jsonb;
begin
  o := public.fco_dcss_tactic_quick_core(p_count, p_order);
  items := coalesce((select jsonb_agg(jsonb_build_object('card', p->'cards'->((p->>'index')::integer)) order by n)
                     from jsonb_array_elements(case when jsonb_typeof(o->'picks') = 'array' then o->'picks' else '[]' end) with ordinality t(p, n)), '[]');
  if jsonb_typeof(o->'prizes') = 'array' and jsonb_array_length(o->'prizes') > 0 then items := items || jsonb_build_array(jsonb_build_object('prizes', o->'prizes')); end if;
  perform public.fco_dcss_log_add(auth.uid(), 'tactic', 'Chọn nhanh ' || p_count || ' Bảng chiến thuật', items);
  return o;
end;
$$;

-- Quà tích luỹ: mốc chọn 1 trong 3 / mở thưởng / Shop đi qua fco_dcss_ms_give; mốc ≤ 75 điểm qua trigger tự nhận.
create or replace function public.fco_dcss_ms_give(p_uid uuid, p_rewards jsonb, p_title text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare d jsonb; r jsonb; bp bigint := 0; card jsonb; names text[] := '{}'; chance integer := 0; luck integer := 0; badge integer := 0; txt text;
begin
  d := public.fco_inv_lock(p_uid);
  for r in select value from jsonb_array_elements(coalesce(p_rewards, '[]')) loop
    if r ? 'bp' then bp := bp + (r->>'bp')::bigint;
    elsif r ? 'pack' then d := public.fco_inv_set_stock(d, r->>'pack', public.fco_inv_stock(d, r->>'pack') + coalesce((r->>'count')::bigint, 1));
    elsif r ? 'voucher' then d := public.fco_inv_set_voucher(d, (r->>'voucher')::integer, public.fco_inv_voucher(d, (r->>'voucher')::integer) + coalesce((r->>'count')::bigint, 1));
    elsif r ? 'player' then
      card := public.fco_inv_new_card((r->>'player')::integer, (r->>'level')::integer);
      d := d || jsonb_build_object('cards', jsonb_build_array(card) || coalesce(d->'cards', '[]'));
      names := names || (public.fco_inv_name((r->>'player')::integer) || ' +' || (r->>'level') || ' · OVR ' || public.fco_inv_ovr((r->>'player')::integer, (r->>'level')::integer));
    elsif r ? 'card' then
      if r->>'card' = 'chance' then chance := chance + coalesce((r->>'count')::integer, 1); else luck := luck + coalesce((r->>'count')::integer, 1); end if;
    elsif r ? 'badge' then badge := badge + (r->>'badge')::integer;
    end if;
  end loop;
  if chance + luck + badge > 0 then
    update public.fco_dcss_players set card_chance = card_chance + chance, card_luck = card_luck + luck, badges = badges + badge, updated_at = now() where user_id = p_uid;
  end if;
  d := d || jsonb_build_object('balance', coalesce((d->>'balance')::bigint, 0) + bp);
  txt := concat_ws(', ',
    nullif(array_to_string(names, ', '), ''),
    nullif(public.fco_inv_reward_text(coalesce((select jsonb_agg(x) from jsonb_array_elements(p_rewards) x where x ? 'pack' or x ? 'bp'), '[]')), ''),
    (select string_agg('Phiếu giảm giá thuế các mùa ' || (x->>'voucher') || '%', ', ') from jsonb_array_elements(p_rewards) x where x ? 'voucher'),
    case when chance > 0 then 'Thẻ Cơ Hội' || case when chance > 1 then ' x ' || chance else '' end end,
    case when luck > 0 then 'Thẻ Khí Vận' || case when luck > 1 then ' x ' || luck else '' end end,
    case when badge > 0 then 'Huy Hiệu Nâng Cấp' || case when badge > 1 then ' x ' || badge else '' end end);
  d := public.fco_inv_history(d, 'event', p_title, coalesce(txt, ''));
  perform public.fco_dcss_log_add(p_uid, 'ms', p_title, p_rewards); -- Lịch sử nhận quà · Quà tích luỹ
  return public.fco_inv_store(p_uid, d);
end;
$$;

create or replace function public.fco_dcss_ms_quick_trigger() returns trigger
language plpgsql security definer set search_path = '' as $$
declare rules jsonb := public.fco_dcss_ms_quick_rules(); g jsonb; n bigint; raw jsonb := '[]'; hit text[] := '{}'; rewards jsonb; rw jsonb; extra text;
begin
  if new.points <= old.points and new.paid_plays <= old.paid_plays then return new; end if;
  for g in select value from jsonb_array_elements(rules->'goals') loop
    if (g->>'once')::boolean then
      n := case when new.paid_plays > 0 and new.points >= (g->>'points')::integer then 1 else 0 end
         - case when old.paid_plays > 0 and old.points >= (g->>'points')::integer then 1 else 0 end;
    else
      n := public.fco_dcss_ms_hits((g->>'points')::integer, (rules->>'round')::integer, new.points)
         - public.fco_dcss_ms_hits((g->>'points')::integer, (rules->>'round')::integer, old.points);
    end if;
    if n > 0 then
      hit := hit || ((g->>'points') || case when n > 1 then ' × ' || n else '' end);
      for rw in select value from jsonb_array_elements(g->'rewards') loop
        raw := raw || jsonb_build_array(case when rw ? 'bp' then jsonb_build_object('bp', (rw->>'bp')::bigint * n)
                                             else jsonb_set(rw, '{count}', to_jsonb(coalesce((rw->>'count')::bigint, 1) * n)) end);
      end loop;
    end if;
  end loop;
  if jsonb_array_length(raw) = 0 then return new; end if;
  -- Gộp quà cùng loại (gói cùng id, BP, phiếu cùng %).
  rewards := coalesce((select jsonb_agg(x) from (
      select jsonb_build_object('pack', r->>'pack', 'count', sum((r->>'count')::bigint)) x from jsonb_array_elements(raw) r where r ? 'pack' group by r->>'pack'
      union all select jsonb_build_object('bp', sum((r->>'bp')::bigint)) from jsonb_array_elements(raw) r where r ? 'bp' having count(*) > 0
      union all select jsonb_build_object('voucher', (r->>'voucher')::integer, 'count', sum((r->>'count')::bigint)) from jsonb_array_elements(raw) r where r ? 'voucher' group by (r->>'voucher')::integer) t), '[]');
  extra := (select string_agg('Phiếu giảm giá thuế các mùa ' || (r->>'voucher') || '%' || case when (r->>'count')::integer > 1 then ' x ' || (r->>'count') else '' end, ', ')
              from jsonb_array_elements(rewards) r where r ? 'voucher');
  if public.fco_inv_grant(new.user_id, rewards, 'event', 'Đường chuyền siêu sao · Quà mốc ' || array_to_string(hit, ', ') || ' điểm (tự nhận)',
    concat_ws(', ', nullif(public.fco_inv_reward_text(rewards), ''), nullif(extra, ''))) is not null then
    perform public.fco_dcss_log_add(new.user_id, 'ms', 'Quà mốc ' || array_to_string(hit, ', ') || ' điểm (tự nhận)', rewards); -- Lịch sử nhận quà (chỉ khi quà đã vào kho)
  end if;
  return new;
end;
$$;

-- Reset tài khoản DCSS: xoá luôn lịch sử.
create or replace function public.fco_dcss_log_reset() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.fco_dcss_log where user_id = old.user_id;
  return old;
end;
$$;
drop trigger if exists fco_dcss_log_reset on public.fco_dcss_players;
create trigger fco_dcss_log_reset after delete on public.fco_dcss_players for each row execute function public.fco_dcss_log_reset();

-- Đọc lịch sử của chính mình. 'shot': [{at, shot}] 200 cú mới nhất; loại khác: [{at, title, data}] 100 dòng mới nhất. at = mili giây.
create or replace function public.fco_dcss_history(p_kind text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare uid uuid := public.fco_require_user();
begin
  if p_kind is null or p_kind not in ('shot', 'ms', 'wheel', 'tactic') then raise exception 'Loại lịch sử không hợp lệ'; end if;
  if p_kind = 'shot' then
    return coalesce((select jsonb_agg(x.o order by x.id desc, x.n) from (
      select l.id, e.n, jsonb_build_object('at', (extract(epoch from l.at) * 1000)::bigint, 'shot', e.v) o
      from (select id, at, data from public.fco_dcss_log where user_id = uid and kind = 'shot' order by id desc limit 200) l
      cross join lateral jsonb_array_elements(l.data) with ordinality e(v, n)
      order by l.id desc, e.n limit 200) x), '[]');
  end if;
  return coalesce((select jsonb_agg(jsonb_build_object('at', (extract(epoch from l.at) * 1000)::bigint, 'title', l.title, 'data', l.data) order by l.id desc)
    from (select id, at, title, data from public.fco_dcss_log where user_id = uid and kind = p_kind order by id desc limit 100) l), '[]');
end;
$$;

revoke all on function public.fco_dcss_log_add(uuid, text, text, jsonb), public.fco_dcss_log_play(jsonb), public.fco_dcss_log_reset(),
  public.fco_dcss_play_cards_core(integer, integer, boolean, boolean, text[]), public.fco_dcss_choose_core(integer), public.fco_dcss_wheel_spin_core(integer),
  public.fco_dcss_tactic_pick_core(integer), public.fco_dcss_tactic_quick_core(integer, text[]) from public, anon, authenticated;
revoke all on function public.fco_dcss_play_cards(integer, integer, boolean, boolean, text[]), public.fco_dcss_choose(integer), public.fco_dcss_wheel_spin(integer),
  public.fco_dcss_tactic_pick(integer), public.fco_dcss_tactic_quick(integer, text[]), public.fco_dcss_history(text) from public, anon;
grant execute on function public.fco_dcss_play_cards(integer, integer, boolean, boolean, text[]), public.fco_dcss_choose(integer), public.fco_dcss_wheel_spin(integer),
  public.fco_dcss_tactic_pick(integer), public.fco_dcss_tactic_quick(integer, text[]), public.fco_dcss_history(text) to authenticated;

commit;
