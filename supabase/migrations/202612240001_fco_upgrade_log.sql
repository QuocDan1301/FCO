-- Nhật ký đập thẻ (người dùng 2026-12-24: "Vậy làm sao để kiểm tra các lần đập" — lịch sử trong dữ liệu lưu chỉ giữ 200 mục gần nhất cho MỌI
-- thao tác và chỉ ghi tên cầu thủ, nên không tra lại được các lượt đập thẻ đặc biệt #4917 của một HLV chỉ sau hơn một ngày).
--   · Bảng fco_upgrade_log: mỗi lượt đập một dòng — ai, mã thẻ, cấp trước → cấp sau, thành công / thất bại, có được Bảo vệ giữ cấp hay
--     Khôi phục cấp không, cấp rơi xuống, % bảo vệ, BP đã trừ, và danh sách phôi [[mã thẻ, cấp], …]. Không giới hạn số dòng, không tự xoá.
--   · Chỉ ghi từ lúc chạy file này trở đi; các lượt trước đó không dựng lại được.
--   · Người chơi không đọc / ghi được bảng (RLS bật, không cấp quyền). Tra bằng SQL Editor (mẫu lệnh ở cuối file).
--   · Cách gắn: chèn MỘT dòng vào thân hàm đập đang chạy (fco_inv_upgrade_core, hoặc fco_inv_upgrade nếu chưa có hàm bọc) ngay trước dòng
--     "transition := …" — lúc đó kết quả đã quyết xong mà kho (d) còn đủ phôi. Thân hàm khác bản mong đợi thì báo lỗi và không đổi gì.
--   · Ghi nhật ký lỗi (bảng bị xoá, …) thì chỉ cảnh báo, KHÔNG làm hỏng lượt đập.
--   · Chạy lại được. Không cần Đồng bộ dữ liệu.
begin;

create table if not exists public.fco_upgrade_log (
  id bigserial primary key,
  at timestamptz not null default now(),
  user_id uuid not null references auth.users(id) on delete cascade,
  player_id integer not null,
  from_level smallint not null,
  to_level smallint not null,
  success boolean not null,
  shielded boolean not null default false,   -- thất bại nhưng Bảo vệ nâng cấp giữ nguyên cấp
  restored boolean not null default false,   -- thất bại, rơi cấp rồi được Khôi phục cấp thẻ
  drop_to smallint,                          -- cấp rơi xuống khi thất bại (trước khi bảo vệ / khôi phục); thành công thì null
  protect smallint not null default 0,       -- % Bảo vệ nâng cấp đã mua
  cost bigint not null default 0,            -- BP đã trừ cho bảo vệ
  materials jsonb not null default '[]'::jsonb   -- phôi: [[mã thẻ, cấp], …]
);
create index if not exists fco_upgrade_log_user on public.fco_upgrade_log(user_id, at desc);
create index if not exists fco_upgrade_log_player on public.fco_upgrade_log(player_id, at desc);
alter table public.fco_upgrade_log enable row level security;
revoke all on public.fco_upgrade_log from public, anon, authenticated;
revoke all on sequence public.fco_upgrade_log_id_seq from public, anon, authenticated;

-- Ghi một lượt đập. p_data = kho TRƯỚC khi bỏ phôi (để đọc mã thẻ + cấp của từng phôi).
create or replace function public.fco_upgrade_log_add(p_uid uuid, p_player integer, p_from integer, p_to integer, p_success boolean, p_shielded boolean,
  p_restored integer, p_drop integer, p_protect integer, p_cost bigint, p_data jsonb, p_materials text[]) returns void
language plpgsql volatile security definer set search_path = '' as $$
begin
  insert into public.fco_upgrade_log(user_id, player_id, from_level, to_level, success, shielded, restored, drop_to, protect, cost, materials)
  values (p_uid, p_player, p_from, p_to, coalesce(p_success, false), coalesce(p_shielded, false), p_restored is not null and not coalesce(p_success, false),
    case when coalesce(p_success, false) then null else p_drop end, coalesce(p_protect, 0), coalesce(p_cost, 0),
    coalesce((select jsonb_agg(jsonb_build_array((c->>'playerId')::integer, (c->>'level')::integer) order by o)
              from unnest(p_materials) with ordinality m(card_uid, o) cross join lateral (select public.fco_inv_card(p_data, m.card_uid) as c) x
              where c is not null), '[]'::jsonb));
exception when others then
  raise warning 'fco_upgrade_log_add: % (%)', sqlerrm, sqlstate;   -- nhật ký hỏng không được làm hỏng lượt đập
end;
$$;
revoke all on function public.fco_upgrade_log_add(uuid, integer, integer, integer, boolean, boolean, integer, integer, integer, bigint, jsonb, text[]) from public, anon, authenticated;

do $$
declare
  fn regprocedure := coalesce(to_regprocedure('public.fco_inv_upgrade_core(text, text, text[], integer)'),
                              to_regprocedure('public.fco_inv_upgrade(text, text, text[], integer)'));
  def text; v text;
  pat text := '(\n[ \t]*)(transition\s*:=\s*case\s+when\s+shielded)';
begin
  if fn is null then raise exception 'Máy chủ chưa có hàm đập thẻ: chạy 202611100013_fco_inventory_server.sql trước.'; end if;
  def := pg_get_functiondef(fn);
  if position('202612240001' in def) > 0 then raise notice '% đã ghi nhật ký đập thẻ, bỏ qua', fn; return; end if;
  if def !~ pat then raise exception 'Hàm % khác bản mong đợi (không thấy dòng "transition := case when shielded") — chưa gắn nhật ký đập thẻ.', fn; end if;
  foreach v in array array['uid', 't_player', 't_level', 'new_level', 'success', 'shielded', 'restored', 'drop_to', 'pct', 'cost', 'd', 'p_materials'] loop
    if def !~ ('\m' || v || '\M') then raise exception 'Hàm % khác bản mong đợi (thiếu biến %) — chưa gắn nhật ký đập thẻ.', fn, v; end if;
  end loop;
  execute regexp_replace(def, pat,
    '\1perform public.fco_upgrade_log_add(uid, t_player, t_level, new_level, success, shielded, restored, drop_to, pct, cost, d, p_materials);'
    || ' /* 202612240001: nhật ký đập thẻ */\1\2');
  raise notice 'Đã gắn nhật ký đập thẻ vào %', fn;
end $$;

notify pgrst, 'reload schema';
commit;

-- Kết quả (chỉ đọc): hàm đập thẻ đã ghi nhật ký chưa.
select position('202612240001' in pg_get_functiondef(coalesce(to_regprocedure('public.fco_inv_upgrade_core(text, text, text[], integer)'),
  to_regprocedure('public.fco_inv_upgrade(text, text, text[], integer)')))) > 0 as "đập thẻ có ghi nhật ký";

-- Mẫu lệnh tra (chạy riêng trong SQL Editor):
--   Các lượt đập một thẻ, ví dụ thẻ đặc biệt #4917:
--     select l.at at time zone 'Asia/Ho_Chi_Minh' as luc, u.email, l.from_level, l.to_level, l.success, l.shielded, l.restored, l.drop_to, l.protect, l.cost, l.materials
--     from public.fco_upgrade_log l join auth.users u on u.id = l.user_id where l.player_id = 4917 order by l.at desc;
--   Các lượt đập của một HLV:
--     select l.at at time zone 'Asia/Ho_Chi_Minh' as luc, p.name, l.player_id, l.from_level, l.to_level, l.success, l.shielded, l.restored, l.protect, l.cost, l.materials
--     from public.fco_upgrade_log l join auth.users u on u.id = l.user_id left join public.fco_cat_players p on p.id = l.player_id
--     where lower(u.email) = lower('<email>') order by l.at desc;
