-- BXH ĐẬP THẺ (người dùng 2026-12-13: "Đưa bxh đập thẻ ra ngoài, thành BXH ĐẬP THẺ, tạo bxh đập thẻ đặc biệt ovr cao nhất và thêm vào BXH ĐẬP THẺ").
--   · Bảng "Đập thẻ OVR cao nhất" (fco_ranks.best_ovr) giữ nguyên, chỉ chuyển sang trang BXH ĐẬP THẺ ở game.
--   · Bảng MỚI "Thẻ đặc biệt OVR cao nhất": kỷ lục OVR khi đập THÀNH CÔNG thẻ đặc biệt (thẻ riêng sự kiện Tạo thẻ, fco_custom_cards) — loại thẻ
--     mà bảng thường bỏ qua (trigger fco_ranks_skip_custom, 202612100023). Bảng fco_custom_ranks, mỗi HLV 1 dòng, chỉ ghi khi cao hơn kỷ lục cũ
--     (bằng thì giữ người đạt trước). Acc phụ không ghi (a_fco_sub_skip như mọi BXH).
--   · Ghi ở fco_inv_upgrade (đập trên máy chủ): sửa thẳng bản đang chạy bằng pg_get_functiondef, thêm 1 dòng gọi fco_custom_rank_record ngay
--     trước chỗ ghi BXH thường — giữ mọi thay đổi trước (hệ số đập 202611180018, khôi phục 202611280001 / 202611290001…).
--   · Kỷ lục cũ: lấy từ kho hiện tại — thẻ đặc biệt cao nhất mỗi HLV đang giữ, chỉ thẻ từ +2 (đã đập lên ít nhất 1 lần; thẻ +1 admin tặng chưa tính).
--   · fco_custom_leaderboard(): top 10 + hạng của người xem. fco_view_lineup thêm bảng 'special' (bấm HLV xem đội hình).
-- Chạy lại được. Sau khi chạy không cần Đồng bộ dữ liệu (OVR thẻ lấy từ catalog đã đồng bộ).
begin;

create table if not exists public.fco_custom_ranks (
  user_id uuid primary key references auth.users(id) on delete cascade,
  best_ovr integer not null check (best_ovr between 1 and 999),
  best_player integer not null,
  best_level smallint not null,
  best_at timestamptz not null default now()
);
create index if not exists fco_custom_ranks_ovr on public.fco_custom_ranks(best_ovr desc, best_at);
alter table public.fco_custom_ranks enable row level security;
revoke all on public.fco_custom_ranks from anon, authenticated;
drop trigger if exists a_fco_sub_skip on public.fco_custom_ranks;
create trigger a_fco_sub_skip before insert or update on public.fco_custom_ranks for each row execute function public.fco_sub_skip();

-- Ghi kỷ lục thẻ đặc biệt (thẻ khác thì bỏ qua). OVR theo catalog máy chủ như BXH thường.
create or replace function public.fco_custom_rank_record(p_uid uuid, p_player integer, p_level integer) returns void
language plpgsql security definer set search_path = '' as $$
declare o integer;
begin
  if p_uid is null or p_player is null or p_level is null or not public.fco_is_custom_card(p_player) then return; end if;
  o := public.fco_inv_ovr(p_player, p_level);
  if o is null or o not between 1 and 999 then return; end if;
  insert into public.fco_custom_ranks as r (user_id, best_ovr, best_player, best_level, best_at) values (p_uid, o, p_player, p_level, now())
  on conflict (user_id) do update set best_ovr = excluded.best_ovr, best_player = excluded.best_player, best_level = excluded.best_level, best_at = excluded.best_at
  where excluded.best_ovr > r.best_ovr;
end;
$$;
revoke all on function public.fco_custom_rank_record(uuid, integer, integer) from public, anon, authenticated;

-- Đập thành công trên máy chủ → ghi thêm BXH thẻ đặc biệt.
do $$
declare def text; anchor text := E'  if success then\n    insert into public.fco_ranks as r';
begin
  def := pg_get_functiondef('public.fco_inv_upgrade(text, text, text[], integer)'::regprocedure);
  if position('202612130011' in def) > 0 then return; end if;
  if position(anchor in def) = 0 then
    raise exception 'fco_inv_upgrade đang chạy khác bản mong đợi (không thấy chỗ ghi BXH đập thẻ), không sửa được';
  end if;
  execute replace(def, anchor,
    E'  if success then\n    perform public.fco_custom_rank_record(uid, t_player, new_level);  /* 202612130011: BXH thẻ đặc biệt */\n    insert into public.fco_ranks as r');
end $$;

-- Xem đội hình HLV từ bảng thẻ đặc biệt (board 'special').
do $$
declare def text; anchor text := E'  else\n    raise exception ''FCO_BAD_BOARD''';
begin
  def := pg_get_functiondef('public.fco_view_lineup(text, integer)'::regprocedure);
  if position('202612130011' in def) > 0 then return; end if;
  if position(anchor in def) = 0 then
    raise exception 'fco_view_lineup đang chạy khác bản mong đợi (không thấy FCO_BAD_BOARD), không sửa được';
  end if;
  execute replace(def, anchor,
    E'  elsif p_board = ''special'' then  /* 202612130011: BXH thẻ đặc biệt */\n'
    || E'    select t.user_id into target from public.fco_custom_ranks t order by t.best_ovr desc, t.best_at offset p_rank - 1 limit 1;\n'
    || anchor);
end $$;

-- Top 10 + hạng của người xem (null nếu chưa có kỷ lục).
create or replace function public.fco_custom_leaderboard() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare uid uuid := public.fco_require_user(); me public.fco_custom_ranks;
begin
  select * into me from public.fco_custom_ranks where user_id = uid;
  return jsonb_build_object(
    'top', coalesce((select jsonb_agg(jsonb_build_object('name', public.fco_public_name(t.user_id), 'ovr', t.best_ovr, 'playerId', t.best_player,
             'level', t.best_level, 'mine', t.user_id = uid, 'effect', public.fco_name_effect(t.user_id), 'club', public.fco_club_logo(t.user_id)) order by t.best_ovr desc, t.best_at)
           from (select * from public.fco_custom_ranks order by best_ovr desc, best_at limit 10) t), '[]'::jsonb),
    'me', case when me.user_id is null then null else jsonb_build_object('ovr', me.best_ovr, 'rank', 1 + (select count(*) from public.fco_custom_ranks o
             where o.best_ovr > me.best_ovr or (o.best_ovr = me.best_ovr and o.best_at < me.best_at))) end);
end;
$$;
revoke all on function public.fco_custom_leaderboard() from public, anon;
grant execute on function public.fco_custom_leaderboard() to authenticated;

-- Kỷ lục từ kho hiện tại: thẻ đặc biệt từ +2 cao nhất mỗi HLV (acc phụ bị trigger bỏ qua).
insert into public.fco_custom_ranks as r (user_id, best_ovr, best_player, best_level, best_at)
select distinct on (s.user_id) s.user_id, public.fco_inv_ovr(c.player, c.level), c.player, c.level, now()
from public.fco_game_saves s
cross join lateral (select (x->>'playerId')::integer as player, (x->>'level')::integer as level
                    from jsonb_array_elements(case when jsonb_typeof(s.data->'cards') = 'array' then s.data->'cards' else '[]'::jsonb end) x
                    where jsonb_typeof(x) = 'object' and x->>'playerId' ~ '^[0-9]+$' and x->>'level' ~ '^[0-9]+$') c
where c.level between 2 and 30 and public.fco_is_custom_card(c.player) and public.fco_inv_ovr(c.player, c.level) between 1 and 999
order by s.user_id, public.fco_inv_ovr(c.player, c.level) desc, c.level desc
on conflict (user_id) do update set best_ovr = excluded.best_ovr, best_player = excluded.best_player, best_level = excluded.best_level, best_at = excluded.best_at
where excluded.best_ovr > r.best_ovr;

notify pgrst, 'reload schema';
commit;