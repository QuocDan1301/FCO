-- BXH ĐẬP THẺ — bản thay 202612130011 (0011 lỗi trên máy chủ thật: "fco_inv_upgrade đang chạy khác bản mong đợi", cả file đã tự huỷ nên
-- máy chủ chưa đổi gì). CHẠY FILE NÀY, KHÔNG chạy 0011. Nội dung như 0011 (người dùng 2026-12-13: "Đưa bxh đập thẻ ra ngoài, thành BXH ĐẬP THẺ,
-- tạo bxh đập thẻ đặc biệt ovr cao nhất và thêm vào BXH ĐẬP THẺ"), khác ở chỗ:
--   · Không vá fco_inv_upgrade nữa — ghi kỷ lục thẻ đặc biệt trong trigger fco_ranks_skip_custom (chạy mỗi lần đập thành công ghi fco_ranks).
--   · Vá fco_view_lineup bằng biểu thức chính quy, không thấy chỗ chèn thì cảnh báo chứ không huỷ.
--   · Cuối file có 1 dòng kết quả để kiểm tra.
-- Bảng fco_custom_ranks: mỗi HLV 1 dòng, chỉ ghi khi cao hơn (bằng thì giữ người đạt trước); acc phụ không ghi (a_fco_sub_skip).
-- Kỷ lục ban đầu lấy từ kho: thẻ đặc biệt từ +2 cao nhất mỗi HLV. Chạy lại được. Không cần Đồng bộ dữ liệu sau khi chạy.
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

-- Đập thành công → ghi thêm BXH thẻ đặc biệt. KHÔNG sửa fco_inv_upgrade (bản trên máy chủ khác repo, 0011 hỏng ở đây): móc vào trigger
-- fco_ranks_skip_custom (202612100023) — fco_inv_upgrade ghi fco_ranks sau mỗi lần đập thành công, trigger này chặn thẻ đặc biệt khỏi BXH thường;
-- ngay trước khi chặn, ghi kỷ lục bảng đặc biệt. Chỉ tài khoản có kho trên máy chủ (fco_rank_upgrade trình duyệt gửi đã bị bỏ qua với họ);
-- OVR tính lại từ catalog (fco_custom_rank_record), không tin số trong dòng.
create or replace function public.fco_ranks_skip_custom() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if public.fco_is_custom_card(new.best_player) then
    if new.best_level is not null and public.fco_inv_server_owned(new.user_id) then
      perform public.fco_custom_rank_record(new.user_id, new.best_player, new.best_level);  /* 202612130012: BXH thẻ đặc biệt */
    end if;
    if tg_op = 'UPDATE' then
      new.best_ovr := old.best_ovr; new.best_player := old.best_player; new.best_level := old.best_level; new.best_at := old.best_at;
    else
      new.best_ovr := 0; new.best_player := null; new.best_level := null; new.best_at := null;
    end if;
  end if;
  return new;
end;
$$;
revoke all on function public.fco_ranks_skip_custom() from public, anon, authenticated;
drop trigger if exists fco_ranks_skip_custom on public.fco_ranks;
create trigger fco_ranks_skip_custom before insert or update on public.fco_ranks for each row execute function public.fco_ranks_skip_custom();

-- Máy chủ nào đã chạy được 0011 (vá thẳng fco_inv_upgrade) thì gỡ dòng vá đó, để không ghi 2 lần.
do $$
declare def text;
begin
  def := pg_get_functiondef('public.fco_inv_upgrade(text, text, text[], integer)'::regprocedure);
  if position('202612130011' in def) > 0 then
    execute regexp_replace(def, E'[ \\t]*perform public\\.fco_custom_rank_record\\(uid, t_player, new_level\\);[^\\n]*\\n', '');
  end if;
end $$;

-- Xem đội hình HLV từ bảng thẻ đặc biệt (board 'special'). Tìm chỗ chèn bằng biểu thức chính quy (chịu được khác khoảng trắng / xuống dòng CRLF);
-- không thấy thì chỉ cảnh báo (bảng vẫn chạy, chỉ bấm HLV ở bảng đặc biệt chưa xem được đội hình) — xem dòng kết quả cuối file.
do $$
declare def text; pat text := E'([ \\t]*)else([ \\t]*\\r?\\n[ \\t]*)raise exception ''FCO_BAD_BOARD''';
begin
  def := pg_get_functiondef('public.fco_view_lineup(text, integer)'::regprocedure);
  if def ~ '2026121300(11|12)' then return; end if;
  if def !~ pat then raise warning 'fco_view_lineup khác bản mong đợi (không thấy FCO_BAD_BOARD) — chưa thêm bảng special'; return; end if;
  execute regexp_replace(def, pat,
    E'\\1elsif p_board = ''special'' then  /* 202612130012: BXH thẻ đặc biệt */\n'
    || E'    select t.user_id into target from public.fco_custom_ranks t order by t.best_ovr desc, t.best_at offset p_rank - 1 limit 1;\n'
    || E'\\1else\\2raise exception ''FCO_BAD_BOARD''');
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

-- Kết quả (chỉ đọc): móc trigger, hàm đập thẻ có ghi BXH thường, xem đội hình bảng special, số HLV có kỷ lục ban đầu.
select position('202612130012' in pg_get_functiondef('public.fco_ranks_skip_custom()'::regprocedure)) > 0 as "đã móc trigger",
       position('public.fco_ranks' in pg_get_functiondef('public.fco_inv_upgrade(text, text, text[], integer)'::regprocedure)) > 0 as "đập thẻ có ghi fco_ranks",
       pg_get_functiondef('public.fco_view_lineup(text, integer)'::regprocedure) ~ 'p_board = ''special''' as "xem đội hình bảng special",
       (select count(*) from public.fco_custom_ranks) as "số HLV có kỷ lục";