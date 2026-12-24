begin;

-- GLXH dùng CHỈ SỐ THẬT của từng thẻ (người dùng 2026-12-23: thông tin cầu thủ phải đúng như fcoplayers.com → "Lấy hết, áp dụng cả GLXH").
-- Trước đây (202611130001) máy chủ tự tạo chỉ số theo vị trí sở trường (fco_stat_values: hệ số vị trí + độ lệch theo mã cầu thủ).
-- Từ bản này:
--   · Danh mục cầu thủ có thêm cột st = 5 nhóm chỉ số [att, cre, def, pace, gk] của thẻ, ghi độ lệch so với OVR (game tính từ chỉ số thật:
--     src/player-stats.ts statGroups, gửi ở phần tử thứ 15 khi admin bấm Đồng bộ dữ liệu). Nhóm trái sở trường không thấp hơn −15 (gk: −25) như luật cũ.
--   · Chỉ số một ô = OVR của ô (đã gồm trái vị trí + team color) + độ lệch của thẻ đang đá ô đó (fco_slot_rating).
--   · Đội máy / thẻ chưa có st: dáng trung bình theo nhóm vị trí, game gửi trong luật (rules.ranked.statProfiles); chưa đồng bộ thì dùng bảng
--     dự phòng ghi sẵn dưới đây (cùng số liệu lúc viết migration).
--   · Cách tính sức công / thủ đội, chênh chỉ số ±8, người ghi bàn / kiến tạo: GIỮ NGUYÊN (fco_team_rating, fco_ranked_pick_weight).
-- Chạy sau 202612230007_fco_ranked_gold_traits.sql (bản này viết lại fco_admin_catalog_players, giữ cột gold của 0007). Chạy lại được.
-- Sau khi chạy + deploy game: admin bấm Đồng bộ dữ liệu. Chưa đồng bộ thì mọi thẻ tạm dùng dáng trung bình theo vị trí.

-- ---------- 1) Danh mục cầu thủ: thêm 5 nhóm chỉ số ----------
-- Hai bảng phải cùng thứ tự cột (bước công bố chép bằng select *): thêm gold trước (đã có từ 0007 thì bỏ qua) rồi mới tới st.
alter table public.fco_cat_players add column if not exists gold text not null default '';
alter table public.fco_cat_players_next add column if not exists gold text not null default '';
alter table public.fco_cat_players add column if not exists st double precision[] not null default '{}';
alter table public.fco_cat_players_next add column if not exists st double precision[] not null default '{}';

-- Viết lại bản 202612230007, chỉ thêm cột st (phần tử thứ 15 của mỗi dòng; bản game cũ không gửi → '{}').
create or replace function public.fco_admin_catalog_players(p_version text, p_rows jsonb)
 returns integer
 language plpgsql
 security definer
 set search_path to ''
as $function$
declare n integer;
begin
  perform public.fco_require_catalog_writer();
  if p_version is distinct from (select staging from public.fco_inventory where id = 1) then raise exception 'FCO_CATALOG_INVALID' using errcode = '22023'; end if;
  insert into public.fco_cat_players_next(id, name, ovrs, prices, fixed, insurance, wage, pos, positions, clubs, nation, season, grp, gold, st)
  select distinct on ((r->>0)::integer) (r->>0)::integer, r->>1,
    array(select v::integer from jsonb_array_elements_text(r->2) with ordinality x(v, o) order by o),
    array(select case when v = 'null' then null else v::bigint end from jsonb_array_elements_text(r->3) with ordinality x(v, o) order by o),
    (r->>4)::boolean, (r->>5)::double precision, greatest(0, coalesce((r->>6)::integer, 0)), left(coalesce(nullif(r->>7, ''), 'CM'), 4),
    array(select v from jsonb_array_elements_text(coalesce(r->8, '[]')) with ordinality x(v, o) order by o),
    array(select v from jsonb_array_elements_text(coalesce(r->9, '[]')) with ordinality x(v, o) order by o),
    coalesce(r->>10, ''), coalesce(r->>11, ''), coalesce((r->>12)::integer, 0), left(coalesce(r->>13, ''), 4),
    case when jsonb_typeof(r->14) = 'array' and jsonb_array_length(r->14) = 5
      then array(select v::double precision from jsonb_array_elements_text(r->14) with ordinality x(v, o) order by o)
      else '{}'::double precision[] end
  from jsonb_array_elements(p_rows) r
  on conflict (id) do update set name = excluded.name, ovrs = excluded.ovrs, prices = excluded.prices, fixed = excluded.fixed, insurance = excluded.insurance,
    wage = excluded.wage, pos = excluded.pos, positions = excluded.positions, clubs = excluded.clubs, nation = excluded.nation, season = excluded.season, grp = excluded.grp,
    gold = excluded.gold, st = excluded.st;
  get diagnostics n = row_count;
  return n;
end;
$function$;

-- ---------- 2) Dáng trung bình theo nhóm vị trí (đội máy, thẻ chưa có st) ----------
create or replace function public.fco_stat_profile_groups(p_profile text) returns double precision[]
language sql stable set search_path = '' as $$
  select coalesce(
    (select array(select v::double precision from jsonb_array_elements_text(t.g) with ordinality x(v, o) order by o)
       from (select public.fco_inv_rules()->'ranked'->'statProfiles'->p_profile as g) t
      where jsonb_typeof(t.g) = 'array' and jsonb_array_length(t.g) = 5),
    case p_profile
      -- PROFILE-DEFAULTS-BEGIN (scripts/fcoplayers/profile-sql.mts)
      when 'st' then array[0.8, -8.3, -15, 0.1, -25]::double precision[]
      when 'wing' then array[-2.8, -1.2, -15, 2.6, -25]::double precision[]
      when 'mid' then array[-3.9, 0.4, -15, -3.2, -25]::double precision[]
      when 'dm' then array[-10.8, -2.8, -1.3, -5.6, -25]::double precision[]
      when 'fb' then array[-11.8, -2.5, -2.5, 2.3, -25]::double precision[]
      when 'cb' then array[-15, -10.9, 1.1, -3.8, -25]::double precision[]
      when 'gk' then array[-15, -15, -15, -15, 1.3]::double precision[]
      -- PROFILE-DEFAULTS-END
      else array[-3.9, 0.4, -15, -3.2, -25]::double precision[] end)
$$;
revoke all on function public.fco_stat_profile_groups(text) from public, anon, authenticated;

-- ---------- 3) Chỉ số một ô (khớp slotRating ở src/ranked-ratings.ts) ----------
-- Đọc danh mục nên chuyển từ immutable sang stable; hai hàm gọi nó cũng vậy (thân hàm giữ nguyên).
create or replace function public.fco_slot_rating(p_pid integer, p_pos text, p_role text, p_ovr double precision) returns jsonb
language plpgsql stable set search_path = '' as $$
declare offs double precision[];
begin
  if p_pid is not null and p_pid > 0 then
    select c.st into offs from public.fco_cat_players c where c.id = p_pid;
  end if;
  if offs is null or coalesce(array_length(offs, 1), 0) <> 5 then
    offs := public.fco_stat_profile_groups(public.fco_stat_profile(coalesce(nullif(p_pos, ''), p_role)));
  end if;
  return jsonb_build_object('att', p_ovr + offs[1], 'cre', p_ovr + offs[2], 'def', p_ovr + offs[3], 'pace', p_ovr + offs[4], 'gk', p_ovr + offs[5]);
end;
$$;
alter function public.fco_team_rating(jsonb) stable;
alter function public.fco_rate_slots(jsonb) stable;
revoke all on function public.fco_slot_rating(integer, text, text, double precision) from public, anon, authenticated;

commit;
