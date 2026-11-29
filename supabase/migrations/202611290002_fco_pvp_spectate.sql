-- XEM TRỰC TIẾP trận Penalty đối kháng (người dùng 2026-11-29: "Thêm cơ chế người chơi có thể xem trận đấu penalty đang diễn ra" — "Xem trực tiếp").
--   · fco_pvp_live(): danh sách trận đang đá (cả hai bên còn online), mới nhất trước, tối đa 30, bỏ trận của chính mình.
--   · fco_pvp_watch(p_id): diễn biến một trận theo góc NGƯỜI XEM: tên / CLB / điểm hai bên, tỉ số, quả hiện tại ai sút, hai bên đã chốt chưa,
--     các quả ĐÃ CÓ KẾT QUẢ (điểm sút, hướng bay người, vào / cản / hỏng). Lựa chọn đang giấu của quả hiện tại KHÔNG trả về.
--   · Chỉ đọc: không ghi, không khoá dòng (người xem hỏi 1,5 giây/lần — bài học Disk IO 2026-11-14). Trận cả hai bên đã rời mà chưa ai chốt
--     thì trả 'stale' = true để game báo, việc xử thua vẫn do người chơi trong trận / lượt hỏi sau của họ.
--   · Quyền: như chơi đối kháng — đã mở thì ai đăng nhập cũng xem được; đang thử nghiệm thì chỉ admin + acc phụ.
--   Khớp src/pvp.ts (PvpLiveRow, PvpWatch) — supabase/tests/fco-pvp-watch.pglite.mjs. Chạy SAU 202611290001_fco_restore_to_fodder_level.sql. Chạy lại được.
begin;

create or replace function public.fco_pvp_require_watch(p_uid uuid) returns void language plpgsql stable security definer set search_path = '' as $$
begin
  if public.fco_pvp_is_open() or public.fco_pvp_allowed(p_uid) then return; end if;
  raise exception 'FCO_PVP_CLOSED' using errcode = 'P0001';
end;
$$;

-- Một bên trong trận (tên công khai, logo CLB, điểm BXH đối kháng).
create or replace function public.fco_pvp_side(p_uid uuid) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('name', public.fco_public_name(p_uid), 'club', public.fco_club_logo(p_uid),
    'points', coalesce((select k.points from public.fco_pvp_ranks k where k.user_id = p_uid), (public.fco_pvp_rules()->>'start')::integer))
$$;

create or replace function public.fco_pvp_live() returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare uid uuid := public.fco_require_user(); away interval := make_interval(secs => (public.fco_pvp_rules()->>'awaySeconds')::integer);
begin
  perform public.fco_pvp_require_watch(uid);
  return coalesce((select jsonb_agg(jsonb_build_object('id', m.id, 'mode', m.mode, 'round', m.round, 'score', jsonb_build_array(m.score1, m.score2),
      'p1', public.fco_pvp_side(m.p1), 'p2', public.fco_pvp_side(m.p2), 'startedAt', (extract(epoch from m.started_at) * 1000)::bigint) order by m.started_at desc)
    from (select * from public.fco_pvp_matches x
           where x.status = 'playing' and x.p2 is not null and x.p1 <> uid and x.p2 <> uid
             and x.p1_seen > now() - away and coalesce(x.p2_seen, x.started_at) > now() - away
           order by x.started_at desc limit 30) m), '[]'::jsonb);
end;
$$;

create or replace function public.fco_pvp_watch(p_id bigint) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare uid uuid := public.fco_require_user(); m public.fco_pvp_matches; rules jsonb := public.fco_pvp_rules();
begin
  perform public.fco_pvp_require_watch(uid);
  select * into m from public.fco_pvp_matches where id = p_id and p2 is not null and status in ('playing', 'done');
  if not found then raise exception 'FCO_PVP_NOT_FOUND' using errcode = 'P0001'; end if;
  return jsonb_build_object('id', m.id, 'mode', m.mode, 'status', m.status, 'round', m.round,
    'now', (extract(epoch from now()) * 1000)::bigint, 'deadline', (extract(epoch from m.deadline) * 1000)::bigint,
    'shooter', case when m.status = 'playing' and m.round > 0 then public.fco_pvp_shooter(m.id, m.round) end,
    'score', jsonb_build_array(m.score1, m.score2),
    'picked', jsonb_build_array(m.pick1 is not null, m.pick2 is not null),
    'rounds', coalesce((select jsonb_agg(jsonb_build_object('r', x->'r', 'shooter', (x->>'shooter')::integer, 'shot', x->'shot', 'dive', x->'dive', 'o', x->>'o') order by n)
      from jsonb_array_elements(m.rounds) with ordinality t(x, n) where x ? 'shooter'), '[]'::jsonb),
    'p1', public.fco_pvp_side(m.p1), 'p2', public.fco_pvp_side(m.p2),
    'winner', case when m.status <> 'done' then null when m.winner is null then to_jsonb('draw'::text) when m.winner = m.p1 then to_jsonb(1) else to_jsonb(2) end,
    'reason', m.reason,
    'stale', m.status = 'playing' and least(m.p1_seen, coalesce(m.p2_seen, m.started_at)) < now() - make_interval(secs => (rules->>'awaySeconds')::integer + 15));
end;
$$;

revoke all on function public.fco_pvp_require_watch(uuid), public.fco_pvp_side(uuid) from public, anon, authenticated;
revoke all on function public.fco_pvp_live(), public.fco_pvp_watch(bigint) from public, anon;
grant execute on function public.fco_pvp_live(), public.fco_pvp_watch(bigint) to authenticated;

commit;
