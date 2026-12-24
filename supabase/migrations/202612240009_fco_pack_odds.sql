-- QUẢN LÝ TỶ LỆ MỞ THẺ (người dùng 2026-12-24): tỷ lệ từng gói cấu hình được từ trang Quản trị, có phiên bản, giảm trùng mềm, máy chủ quyết kết quả.
--
--   · KHÔNG đổi gói nào khi chạy file này: gói chưa xuất bản cấu hình vẫn rút theo fco_cat_packs (Đồng bộ dữ liệu) như trước.
--   · Cấu hình đã xuất bản = danh sách NHÓM CUỐI (mùa → cấp → khoảng OVR / TOP), mỗi nhóm có xác suất cố định p (tổng đúng 10^15 = 100 %) và các
--     thẻ kèm trọng số nguyên w. P(thẻ) = p / 10^15 × w / Σw. Game tính bảng này (src/pack-odds/engine.ts), máy chủ kiểm tra lại rồi lưu nguyên;
--     người chơi xem tỷ lệ bằng chính bảng này (fco_pack_odds) nên số công bố luôn khớp số máy chủ dùng.
--   · Giá BP tham chiếu chụp lúc xuất bản từ bảng giá chuẩn (không phải giá dao động / giá chợ).
--   · Chống trùng chỉ đổi trọng số TRONG nhóm đã trúng → tỷ lệ mùa / cấp / OVR / TOP không đổi.
--   · Gói người chơi đang giữ lúc đổi cấu hình vẫn mở theo tỷ lệ lúc nhận (fco_odds_lots), mở gói cũ trước.
--   · fco_inv_open_tx: mở gói có mã yêu cầu; gửi lại cùng mã (mạng chập chờn) thì trả đúng kết quả cũ, không mở thêm. Ghi sổ fco_pack_openings.
--   · Mọi lần rút (kể cả gói chưa cấu hình và gói chỉ định) chuyển sang bộ sinh ngẫu nhiên mật mã; phân bố không đổi.
-- Chạy SAU 202612010001_fco_voucher_packs.sql. Chạy lại được. Không cần Đồng bộ dữ liệu.
begin;

create table if not exists public.fco_odds_versions (
  id bigserial primary key,
  pack_id text not null,
  version integer not null check (version >= 1),
  pool_id text not null,
  rules jsonb not null,          -- luật admin nhập (để sửa tiếp / khôi phục)
  dup jsonb not null,            -- {mode, window, same[], repeat, other, season, batch}, hệ số tính theo phần vạn
  catalog text not null,         -- mã bộ dữ liệu dùng làm giá BP tham chiếu
  cards integer not null default 0,
  note text not null default '',
  source_version integer,        -- khôi phục từ phiên bản nào
  admin_id uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  unique (pack_id, version)
);
create table if not exists public.fco_odds_groups (
  version_id bigint not null references public.fco_odds_versions(id) on delete cascade,
  grp integer not null,
  p bigint not null check (p > 0),
  cum bigint not null,
  total bigint not null default 0,
  n integer not null default 0,
  label jsonb not null default '{}',
  primary key (version_id, grp)
);
create table if not exists public.fco_odds_items (
  version_id bigint not null references public.fco_odds_versions(id) on delete cascade,
  grp integer not null,
  cum bigint not null,
  w bigint not null check (w > 0),
  player_id integer not null,
  level smallint not null,
  base_key text not null,        -- danh tính cầu thủ giữa các mùa (mã cầu thủ FC Online)
  season text not null,
  ovr integer not null,
  bp bigint not null check (bp > 0),
  primary key (version_id, grp, cum),
  unique (version_id, player_id, level)
);
-- Không có dòng / version_id null = theo tỷ lệ gốc của game.
create table if not exists public.fco_odds_active (
  pack_id text primary key,
  version_id bigint references public.fco_odds_versions(id),
  updated_at timestamptz not null default now(),
  admin_id uuid references auth.users(id) on delete set null
);
create table if not exists public.fco_odds_drafts (
  pack_id text primary key,
  rules jsonb not null,
  updated_at timestamptz not null default now(),
  admin_id uuid references auth.users(id) on delete set null
);
-- Gói người chơi đang giữ lúc admin đổi cấu hình: count gói vẫn theo version_id (null = tỷ lệ gốc). Lô nhỏ id trước = cũ trước.
create table if not exists public.fco_odds_lots (
  id bigserial primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  pack_id text not null,
  version_id bigint references public.fco_odds_versions(id),
  count bigint not null check (count > 0)
);
create index if not exists fco_odds_lots_user on public.fco_odds_lots(user_id, pack_id, id);
create index if not exists fco_odds_lots_pack on public.fco_odds_lots(pack_id);
-- Các thẻ vừa mở theo nhóm lịch sử (pool). Bán / xoá / nâng cấp thẻ không đụng tới bảng này. Giữ 200 dòng mới nhất mỗi người mỗi nhóm.
create table if not exists public.fco_odds_history (
  user_id uuid not null references auth.users(id) on delete cascade,
  pool_id text not null,
  seq bigint not null,
  version_id bigint not null references public.fco_odds_versions(id),
  player_id integer not null,
  level smallint not null,
  base_key text not null,
  season text not null,
  tx bigint not null default txid_current(),
  at timestamptz not null default now(),
  primary key (user_id, pool_id, seq)
);
-- Chế độ cam kết không trùng: thẻ đã ra trong vòng hiện tại.
create table if not exists public.fco_odds_taken (
  user_id uuid not null references auth.users(id) on delete cascade,
  pool_id text not null,
  player_id integer not null,
  level smallint not null,
  primary key (user_id, pool_id, player_id, level)
);
-- Sổ mở gói + chống mở hai lần. Giữ 90 ngày.
create table if not exists public.fco_pack_openings (
  id bigserial primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  request_id uuid not null,
  packs text[] not null,
  requested integer,             -- null = mở hết các gói đã chọn
  lead_pack text,
  cards jsonb not null,
  tx bigint not null default txid_current(),
  at timestamptz not null default now(),
  unique (user_id, request_id)
);
create index if not exists fco_pack_openings_at on public.fco_pack_openings(user_id, at desc);

do $$
declare t text;
begin
  foreach t in array array['fco_odds_versions', 'fco_odds_groups', 'fco_odds_items', 'fco_odds_active', 'fco_odds_drafts', 'fco_odds_lots', 'fco_odds_history', 'fco_odds_taken', 'fco_pack_openings'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from public, anon, authenticated', t);
  end loop;
end $$;
revoke all on sequence public.fco_odds_versions_id_seq, public.fco_odds_lots_id_seq, public.fco_pack_openings_id_seq from public, anon, authenticated;

-- ===== Ngẫu nhiên mật mã =====

-- Số nguyên đều trong [0, p_max): 63 bit từ pgcrypto, bỏ phần dư cuối dải nên không lệch.
create or replace function public.fco_secure_int(p_max bigint) returns bigint language plpgsql volatile set search_path = '' as $$
declare v bigint; lim bigint;
begin
  if p_max is null or p_max < 1 then raise exception 'FCO_ODDS_RANGE' using errcode = '22023'; end if;
  lim := 9223372036854775807 - (9223372036854775807 % p_max);
  loop
    v := ('x' || encode(extensions.gen_random_bytes(8), 'hex'))::bit(64)::bigint & 9223372036854775807;
    if v < lim then return v % p_max; end if;
  end loop;
end;
$$;

-- Như 202611100013 (chọn chỉ số 1…n theo trọng số, dùng cho gói chưa cấu hình), đổi random() → fco_secure_int; trọng số ≤ 0 không bao giờ được chọn.
create or replace function public.fco_inv_pick(p_weights double precision[]) returns integer language plpgsql volatile set search_path = '' as $$
declare total double precision := 0; acc double precision := 0; r double precision; last_i integer; n integer := coalesce(array_length(p_weights, 1), 0);
begin
  for i in 1 .. n loop if p_weights[i] > 0 then total := total + p_weights[i]; last_i := i; end if; end loop;
  if last_i is null then raise exception 'FCO_PACK_EMPTY' using errcode = 'P0001'; end if;
  r := public.fco_secure_int(4503599627370496)::double precision / 4503599627370496 * total;
  for i in 1 .. n loop if p_weights[i] > 0 then acc := acc + p_weights[i]; if r < acc then return i; end if; end if; end loop;
  return last_i;
end;
$$;

-- ===== Rút thẻ theo cấu hình =====

-- Hệ số giảm trùng (phần vạn) của một thẻ, lịch sử mới nhất đứng đầu. Đúng dupMultiplier trong src/pack-odds/engine.ts:
-- lấy hệ số NHỎ NHẤT trong các loại đang bật, không nhân chồng, luôn tính từ trọng số gốc.
create or replace function public.fco_odds_mult(p_player integer, p_level integer, p_key text, p_ids integer[], p_levels integer[], p_keys text[],
  p_same integer[], p_repeat integer, p_other integer, p_season integer) returns integer
language plpgsql immutable set search_path = '' as $$
declare same integer := 0; other boolean := false; season boolean := false; m integer := 10000; n integer := coalesce(array_length(p_ids, 1), 0);
begin
  for i in 1 .. n loop
    if p_ids[i] = p_player then
      if p_levels[i] = p_level then same := same + 1; else other := true; end if;
    elsif p_keys[i] = p_key then season := true; end if;
  end loop;
  if p_same is not null then m := least(m, p_same[least(same + 1, array_length(p_same, 1))]); end if;
  if p_repeat is not null and n > 0 and p_ids[1] = p_player and p_levels[1] = p_level then m := least(m, p_repeat); end if;
  if p_other is not null and other then m := least(m, p_other); end if;
  if p_season is not null and season then m := least(m, p_season); end if;
  return m;
end;
$$;

-- Rút p_n thẻ liên tiếp cho một người theo một phiên bản, mỗi lượt thấy lịch sử đã cập nhật của lượt trước. Trả mảng thẻ (có thể ít hơn p_n khi
-- p_strict = false và chế độ cam kết không trùng sắp hết thẻ). Người gọi PHẢI đang khoá bản lưu của người chơi (fco_inv_lock).
create or replace function public.fco_odds_roll(p_uid uuid, p_version bigint, p_n integer, p_strict boolean) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare
  v public.fco_odds_versions; mode text; win integer; same integer[]; rep integer; oth integer; sea integer; batch integer;
  ids integer[]; lvs integer[]; keys text[]; at_seq bigint; n integer := p_n; k text; m integer; r bigint; rn numeric; tries integer;
  taken jsonb := '{}'; cnt integer[]; left_n integer[]; ps bigint[]; totals bigint[]; free bigint; uniq boolean; g integer; it record; hit boolean;
  cards jsonb := '[]'; o_ids integer[] := '{}'; o_lvs integer[] := '{}'; o_keys text[] := '{}'; o_seasons text[] := '{}';
begin
  select * into strict v from public.fco_odds_versions where id = p_version;
  mode := v.dup->>'mode'; win := (v.dup->>'window')::integer; batch := (v.dup->>'batch')::integer;
  if mode = 'SOFT_ANTI_DUPLICATE' then
    if jsonb_typeof(v.dup->'same') = 'array' then same := array(select x::integer from jsonb_array_elements_text(v.dup->'same') with ordinality e(x, o) order by o); end if;
    rep := (v.dup->>'repeat')::integer; oth := (v.dup->>'other')::integer; sea := (v.dup->>'season')::integer;
  end if;
  select array_agg(x.n order by x.grp), array_agg(x.p order by x.grp), array_agg(x.total order by x.grp) into cnt, ps, totals from public.fco_odds_groups x where x.version_id = p_version;
  left_n := cnt;
  select coalesce(max(h.seq), 0) into at_seq from public.fco_odds_history h where h.user_id = p_uid and h.pool_id = v.pool_id;
  if mode = 'SOFT_ANTI_DUPLICATE' then
    select coalesce(array_agg(h.player_id order by h.seq desc), '{}'), coalesce(array_agg(h.level::integer order by h.seq desc), '{}'), coalesce(array_agg(h.base_key order by h.seq desc), '{}')
      into ids, lvs, keys from (select * from public.fco_odds_history x where x.user_id = p_uid and x.pool_id = v.pool_id order by x.seq desc limit win) h;
  elsif mode in ('BATCH_UNIQUE', 'GUARANTEED_UNIQUE') then
    -- Loạt = từng `batch` lượt liên tiếp trong nhóm lịch sử, nên mở lẻ từng gói hay mở một lần đều như nhau.
    for it in
      select i.grp, i.player_id, i.level from public.fco_odds_items i where i.version_id = p_version and (
        (mode = 'GUARANTEED_UNIQUE' and exists (select 1 from public.fco_odds_taken t where t.user_id = p_uid and t.pool_id = v.pool_id and t.player_id = i.player_id and t.level = i.level))
        or (mode = 'BATCH_UNIQUE' and exists (select 1 from public.fco_odds_history h where h.user_id = p_uid and h.pool_id = v.pool_id and h.seq > at_seq - at_seq % batch and h.player_id = i.player_id and h.level = i.level)))
    loop
      taken := taken || jsonb_build_object(it.player_id || ':' || it.level, 1);
      left_n[it.grp] := left_n[it.grp] - 1;
    end loop;
    if mode = 'GUARANTEED_UNIQUE' then
      select sum(x) into free from unnest(left_n) x;
      if free = 0 then free := v.cards; end if;   -- đã ra đủ mọi thẻ: lượt này bắt đầu vòng mới
      if free < n then
        if p_strict then raise exception 'FCO_ODDS_UNIQUE_LEFT %', free using errcode = 'P0001'; end if;
        n := free;
      end if;
    end if;
  end if;

  for i in 1 .. n loop
    if mode = 'BATCH_UNIQUE' and at_seq % batch = 0 then taken := '{}'; left_n := cnt; end if;
    if mode = 'GUARANTEED_UNIQUE' and not exists (select 1 from unnest(left_n) x where x > 0) then
      delete from public.fco_odds_taken t using public.fco_odds_items i where t.user_id = p_uid and t.pool_id = v.pool_id and i.version_id = p_version and i.player_id = t.player_id and i.level = t.level;
      taken := '{}'; left_n := cnt;
    end if;
    -- 1. Nhóm: xác suất công bố, không phụ thuộc lịch sử (riêng cam kết không trùng: bỏ nhóm đã ra hết thẻ).
    if mode = 'GUARANTEED_UNIQUE' then
      select sum(ps[x]) into free from generate_series(1, array_length(ps, 1)) x where left_n[x] > 0;
      r := public.fco_secure_int(free); g := null;
      for x in 1 .. array_length(ps, 1) loop
        continue when left_n[x] = 0;
        if r < ps[x] then g := x; exit; end if;
        r := r - ps[x];
      end loop;
    else
      r := public.fco_secure_int(1000000000000000);
      select x.grp into g from public.fco_odds_groups x where x.version_id = p_version and x.cum > r order by x.cum limit 1;
    end if;
    -- 2. Thẻ trong nhóm: rút theo trọng số gốc rồi nhận với xác suất = hệ số (tương đương đúng trọng số × hệ số, chỉ đọc vài dòng).
    uniq := mode in ('BATCH_UNIQUE', 'GUARANTEED_UNIQUE') and left_n[g] > 0;
    hit := false;
    for tries in 1 .. 12 loop
      r := public.fco_secure_int(totals[g]);
      select x.player_id, x.level, x.base_key, x.season into it from public.fco_odds_items x where x.version_id = p_version and x.grp = g and x.cum > r order by x.cum limit 1;
      if uniq then hit := not taken ? (it.player_id || ':' || it.level);
      elsif mode = 'SOFT_ANTI_DUPLICATE' and cnt[g] > 1 and it.base_key = any(keys) then
        m := public.fco_odds_mult(it.player_id, it.level, it.base_key, ids, lvs, keys, same, rep, oth, sea);
        hit := m >= 10000 or public.fco_secure_int(10000) < m;
      else hit := true; end if;
      exit when hit;
    end loop;
    -- Bị từ chối liên tiếp (nhóm nhỏ, gần như thẻ nào cũng vừa ra): tính thẳng trọng số hiệu lực của cả nhóm. Cùng phân bố, luôn kết thúc.
    if not hit then
      select sum(x.w::numeric * case when uniq then case when taken ? (x.player_id || ':' || x.level) then 0 else 10000 end
          when x.base_key = any(keys) then public.fco_odds_mult(x.player_id, x.level, x.base_key, ids, lvs, keys, same, rep, oth, sea) else 10000 end)
        into rn from public.fco_odds_items x where x.version_id = p_version and x.grp = g;
      rn := floor(rn * public.fco_secure_int(4611686018427387904) / 4611686018427387904);
      select y.player_id, y.level, y.base_key, y.season into it from (
        select x.*, e.m as em, sum(x.w::numeric * e.m) over (order by x.cum) as c2 from public.fco_odds_items x cross join lateral (select case
            when uniq then case when taken ? (x.player_id || ':' || x.level) then 0 else 10000 end
            when x.base_key = any(keys) then public.fco_odds_mult(x.player_id, x.level, x.base_key, ids, lvs, keys, same, rep, oth, sea) else 10000 end as m) e
        where x.version_id = p_version and x.grp = g) y
      where y.em > 0 and y.c2 > rn order by y.c2 limit 1;
    end if;
    if it.player_id is null then raise exception 'FCO_ODDS_BROKEN' using errcode = 'P0001'; end if;
    -- 3. Ghi thẻ + cập nhật lịch sử cho lượt sau.
    cards := cards || jsonb_build_array(public.fco_inv_new_card(it.player_id, it.level));
    at_seq := at_seq + 1;
    o_ids := o_ids || it.player_id; o_lvs := o_lvs || it.level::integer; o_keys := o_keys || it.base_key; o_seasons := o_seasons || it.season;
    if mode = 'SOFT_ANTI_DUPLICATE' then
      ids := (it.player_id || ids)[1:win]; lvs := (it.level::integer || lvs)[1:win]; keys := (it.base_key || keys)[1:win];
    elsif uniq then
      k := it.player_id || ':' || it.level;
      if not taken ? k then
        taken := taken || jsonb_build_object(k, 1); left_n[g] := left_n[g] - 1;
        if mode = 'GUARANTEED_UNIQUE' then insert into public.fco_odds_taken(user_id, pool_id, player_id, level) values (p_uid, v.pool_id, it.player_id, it.level) on conflict do nothing; end if;
      end if;
    end if;
  end loop;

  insert into public.fco_odds_history(user_id, pool_id, seq, version_id, player_id, level, base_key, season)
  select p_uid, v.pool_id, at_seq - n + x, p_version, o_ids[x], o_lvs[x], o_keys[x], o_seasons[x] from generate_series(1, n) x;
  -- Loạt không trùng có thể dài 500 lượt nên giữ đủ 500 dòng cho chế độ đó; còn lại 200.
  delete from public.fco_odds_history h where h.user_id = p_uid and h.pool_id = v.pool_id and h.seq <= at_seq - greatest(200, batch);
  return cards;
end;
$$;

-- Phần thẻ theo cấu hình của một lượt mở p_n gói: {cards, legacy}. legacy = số gói còn lại phải rút theo tỷ lệ gốc của game.
create or replace function public.fco_odds_cards(p_uid uuid, p_pack text, p_stock bigint, p_n integer, p_strict boolean) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare act bigint; held bigint; extra bigint; need integer := p_n; k integer; legacy integer := 0; cards jsonb := '[]'; got jsonb; lot record; clipped boolean := false;
begin
  -- Không cho admin đổi cấu hình của gói này giữa lúc đang mở (khoá chia sẻ, người chơi không chặn nhau).
  perform pg_advisory_xact_lock_shared(hashtextextended('fco_odds:' || p_pack, 0));
  select a.version_id into act from public.fco_odds_active a where a.pack_id = p_pack;
  select coalesce(sum(l.count), 0) into held from public.fco_odds_lots l where l.user_id = p_uid and l.pack_id = p_pack;
  if act is null and held = 0 then return jsonb_build_object('cards', cards, 'legacy', p_n); end if;
  extra := held - p_stock;   -- kho gói bị giảm bằng cách khác (đặt lại tài khoản…): bỏ bớt lô cũ nhất
  for lot in select * from public.fco_odds_lots l where l.user_id = p_uid and l.pack_id = p_pack order by l.id for update loop
    if extra > 0 then
      if lot.count <= extra then delete from public.fco_odds_lots where id = lot.id; extra := extra - lot.count; continue; end if;
      lot.count := lot.count - extra; extra := 0;
      update public.fco_odds_lots set count = lot.count where id = lot.id;
    end if;
    exit when need = 0;
    k := least(lot.count, need);
    if lot.version_id is null then legacy := legacy + k;
    else
      got := public.fco_odds_roll(p_uid, lot.version_id, k, p_strict); cards := got || cards;
      if jsonb_array_length(got) < k then k := jsonb_array_length(got); clipped := true; end if;
    end if;
    if lot.count = k then delete from public.fco_odds_lots where id = lot.id; else update public.fco_odds_lots set count = count - k where id = lot.id; end if;
    need := need - k;
    exit when clipped;
  end loop;
  if need > 0 and not clipped then
    if act is null then legacy := legacy + need; else cards := public.fco_odds_roll(p_uid, act, need, p_strict) || cards; end if;
  end if;
  return jsonb_build_object('cards', cards, 'legacy', legacy);
end;
$$;

-- Gắn vào hàm mở gói đang chạy (giữ nguyên trừ gói, lịch sử, dòng LIVE, giới hạn kho…). Neo từng dòng nên không phụ thuộc CRLF / LF.
do $$
declare def text; i integer;
  olds constant text[] := array['first_pack text; card jsonb; k integer;', 'for i in 1 .. n loop', 'return jsonb_build_object(''cards'', all_cards'];
  news constant text[] := array['first_pack text; card jsonb; k integer; odds jsonb;',
    '-- 202612240009: gói có cấu hình tỷ lệ → fco_odds_cards rút; phần còn lại (legacy) rút theo tỷ lệ gốc như cũ.
    odds := public.fco_odds_cards(uid, pack_id, stock, n, p_count is not null);
    fresh := odds->''cards'';
    n := jsonb_array_length(fresh) + (odds->>''legacy'')::integer;
    for i in 1 .. (odds->>''legacy'')::integer loop', 'return jsonb_build_object(''cards'', all_cards'];
begin
  def := pg_get_functiondef('public.fco_inv_open(text, text[], integer)'::regprocedure);
  if position('202612240009' in def) = 0 then
    if position('202612010001' in def) = 0 then raise exception 'Chạy 202612010001_fco_voucher_packs.sql trước.'; end if;
    for i in 1 .. 3 loop
      if (length(def) - length(replace(def, olds[i], ''))) / length(olds[i]) <> 1 then raise exception 'fco_inv_open đang chạy khác bản mong đợi (%), không vá được', olds[i]; end if;
      def := replace(def, olds[i], news[i]);
    end loop;
    execute def;
  end if;
  -- Gói chỉ định: vẫn 1/N, chỉ đổi nguồn ngẫu nhiên.
  def := pg_get_functiondef('public.fco_inv_open_draft(text, text, integer[], integer)'::regprocedure);
  if position('fco_secure_int' in def) = 0 then
    if position('floor(random() * size)::integer' in def) = 0 then raise exception 'fco_inv_open_draft đang chạy khác bản mong đợi, không vá được'; end if;
    execute replace(def, 'floor(random() * size)::integer', 'public.fco_secure_int(size)::integer');
  end if;
end $$;

-- Mở gói có mã yêu cầu. Bản lưu bị khoá trước khi tra sổ nên hai yêu cầu cùng lúc của một người luôn chạy lần lượt.
create or replace function public.fco_inv_open_tx(p_catalog text, p_packs text[], p_count integer, p_request uuid) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare uid uuid := public.fco_require_user(); o public.fco_pack_openings; r jsonb; s record;
begin
  if p_request is null then raise exception 'FCO_ODDS_REQUEST' using errcode = '22023'; end if;
  perform public.fco_inv_lock(uid);
  select * into o from public.fco_pack_openings where user_id = uid and request_id = p_request;
  if found then
    if o.packs is distinct from p_packs or o.requested is distinct from p_count then raise exception 'FCO_ODDS_REQUEST' using errcode = '22023'; end if;
    select g.revision, g.data into s from public.fco_game_saves g where g.user_id = uid;
    return jsonb_build_object('cards', o.cards, 'pack', o.lead_pack, 'replay', true, 'save', jsonb_build_object('revision', s.revision, 'data', s.data));
  end if;
  r := public.fco_inv_open(p_catalog, p_packs, p_count);
  insert into public.fco_pack_openings(user_id, request_id, packs, requested, lead_pack, cards) values (uid, p_request, p_packs, p_count, r->>'pack', r->'cards');
  delete from public.fco_pack_openings where user_id = uid and at < now() - interval '90 days';
  return r;
end;
$$;

-- ===== Người chơi xem tỷ lệ =====

-- Đúng dữ liệu máy chủ đang dùng để rút. p_version null = bản đang áp dụng. recent / taken: lịch sử của chính người gọi. lots: gói đang giữ theo bản cũ.
create or replace function public.fco_pack_odds(p_pack text, p_version integer default null) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare uid uuid := public.fco_require_user(); v public.fco_odds_versions; act integer; lots jsonb;
begin
  select x.version into act from public.fco_odds_active a join public.fco_odds_versions x on x.id = a.version_id where a.pack_id = p_pack;
  select coalesce(jsonb_agg(jsonb_build_object('version', x.version, 'count', l.count) order by l.id), '[]') into lots
    from public.fco_odds_lots l left join public.fco_odds_versions x on x.id = l.version_id where l.user_id = uid and l.pack_id = p_pack;
  select * into v from public.fco_odds_versions x where x.pack_id = p_pack and x.version = coalesce(p_version, act);
  if v.id is null then return jsonb_build_object('active', act, 'lots', lots, 'odds', null); end if;
  return jsonb_build_object('active', act, 'lots', lots, 'odds', jsonb_build_object(
    'version', v.version, 'at', (extract(epoch from v.created_at) * 1000)::bigint, 'dup', v.dup,
    'rules', jsonb_build_object('ovrType', v.rules->'ovrType', 'minOvr', v.rules->'minOvr', 'maxOvr', v.rules->'maxOvr', 'top', v.rules->'top'),
    'groups', (select jsonb_agg(jsonb_build_array(g.p, g.label) order by g.grp) from public.fco_odds_groups g where g.version_id = v.id),
    'items', (select jsonb_agg(jsonb_build_array(i.grp, i.player_id, i.level, i.base_key, i.season, i.ovr, i.bp, i.w) order by i.grp, i.cum) from public.fco_odds_items i where i.version_id = v.id),
    'recent', (select coalesce(jsonb_agg(jsonb_build_array(h.player_id, h.level, h.base_key) order by h.seq desc), '[]') from
      (select * from public.fco_odds_history x where x.user_id = uid and x.pool_id = v.pool_id order by x.seq desc limit (v.dup->>'window')::integer) h),
    'taken', case v.dup->>'mode'
      when 'GUARANTEED_UNIQUE' then (select coalesce(jsonb_agg(jsonb_build_array(t.player_id, t.level)), '[]') from public.fco_odds_taken t where t.user_id = uid and t.pool_id = v.pool_id)
      when 'BATCH_UNIQUE' then (select coalesce(jsonb_agg(jsonb_build_array(h.player_id, h.level)), '[]') from
        (select h.*, max(h.seq) over () as top from public.fco_odds_history h where h.user_id = uid and h.pool_id = v.pool_id) h where h.seq > h.top - h.top % (v.dup->>'batch')::integer)
      else '[]'::jsonb end));
end;
$$;

-- ===== Quản trị =====

-- Đổi cấu hình đang áp dụng. Gói người chơi đang giữ (chưa thuộc lô nào) được ghi thành lô theo cấu hình CŨ trước khi đổi.
create or replace function public.fco_odds_switch(p_pack text, p_new bigint, p_admin uuid) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare old bigint;
begin
  perform pg_advisory_xact_lock(hashtextextended('fco_odds:' || p_pack, 0));
  select a.version_id into old from public.fco_odds_active a where a.pack_id = p_pack;
  if old is not distinct from p_new then return; end if;
  insert into public.fco_odds_lots(user_id, pack_id, version_id, count)
  select s.user_id, p_pack, old, s.stock - coalesce(h.held, 0)
    from (select g.user_id, public.fco_inv_stock(g.data, p_pack) as stock from public.fco_game_saves g where g.data->'unopened' ? p_pack) s
    left join (select l.user_id, sum(l.count) as held from public.fco_odds_lots l where l.pack_id = p_pack group by l.user_id) h on h.user_id = s.user_id
    where s.stock > coalesce(h.held, 0);
  insert into public.fco_odds_active(pack_id, version_id, updated_at, admin_id) values (p_pack, p_new, now(), p_admin)
  on conflict (pack_id) do update set version_id = excluded.version_id, updated_at = excluded.updated_at, admin_id = excluded.admin_id;
end;
$$;

create or replace function public.fco_odds_dup_ok(d jsonb) returns boolean language sql immutable set search_path = '' as $$
  select coalesce(d->>'mode' in ('INDEPENDENT_RANDOM', 'SOFT_ANTI_DUPLICATE', 'BATCH_UNIQUE', 'GUARANTEED_UNIQUE')
    and (d->>'window')::numeric between 1 and 200 and (d->>'window')::numeric % 1 = 0
    and (d->>'batch')::numeric between 2 and 500 and (d->>'batch')::numeric % 1 = 0
    and (coalesce(jsonb_typeof(d->'same'), 'null') = 'null' or (jsonb_typeof(d->'same') = 'array' and jsonb_array_length(d->'same') between 1 and 20 and (d->'same'->>0)::numeric = 10000
      and not exists (select 1 from jsonb_array_elements_text(d->'same') x where x::numeric not between 1 and 10000 or x::numeric % 1 <> 0)))
    and not exists (select 1 from unnest(array[d->>'repeat', d->>'other', d->>'season']) x where x is not null and (x::numeric not between 1 and 10000 or x::numeric % 1 <> 0)), false)
$$;

-- Xuất bản. p_groups: [[p, nhãn], …]; p_items: [[nhóm 1…n, mã thẻ, cấp, danh tính, mùa, OVR, BP, trọng số], …]. p_base = số phiên bản mới nhất admin đang thấy
-- (0 = chưa có) để hai tab admin không đè nhau. Sai bất kỳ điều gì thì không lưu gì cả.
create or replace function public.fco_admin_odds_publish(p_pack text, p_catalog text, p_base integer, p_pool text, p_rules jsonb, p_dup jsonb, p_groups jsonb, p_items jsonb, p_note text default '') returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare admin_id uuid := public.fco_require_admin(); luat jsonb := public.fco_inv_check(p_catalog); cur integer; vid bigint; n integer; bad text;
begin
  if not exists (select 1 from public.fco_cat_packs c where c.id = p_pack and c.available and not c.choose and c.voucher is null) then raise exception 'FCO_ODDS_PACK_KIND' using errcode = 'P0001'; end if;
  perform pg_advisory_xact_lock(hashtextextended('fco_odds:' || p_pack, 0));
  select coalesce(max(v.version), 0) into cur from public.fco_odds_versions v where v.pack_id = p_pack;
  if cur <> coalesce(p_base, 0) then raise exception 'FCO_ODDS_CONFLICT' using errcode = 'P0001'; end if;
  if coalesce(p_pool, '') !~ '^[a-z0-9][a-z0-9_-]{0,59}$' or jsonb_typeof(p_rules) is distinct from 'object' or not public.fco_odds_dup_ok(p_dup) then raise exception 'FCO_ODDS_INVALID' using errcode = '22023'; end if;
  if jsonb_typeof(p_groups) is distinct from 'array' or jsonb_typeof(p_items) is distinct from 'array' then raise exception 'FCO_ODDS_INVALID' using errcode = '22023'; end if;
  n := jsonb_array_length(p_items);
  if n < 1 or n > 20000 then raise exception 'FCO_ODDS_EMPTY_GROUP' using errcode = '22023'; end if;
  if exists (select 1 from jsonb_array_elements(p_groups) g where (g->>0)::numeric < 1 or (g->>0)::numeric % 1 <> 0)
     or exists (select 1 from jsonb_array_elements(p_items) i where (i->>7)::numeric not between 1 and 1000000000000000 or (i->>7)::numeric % 1 <> 0) then raise exception 'FCO_ODDS_NEGATIVE' using errcode = '22023'; end if;
  if (select coalesce(sum((g->>0)::numeric), 0) from jsonb_array_elements(p_groups) g) <> 1000000000000000 then raise exception 'FCO_ODDS_TOTAL' using errcode = '22023'; end if;
  if exists (select 1 from jsonb_array_elements(p_items) i group by i->>1, i->>2 having count(*) > 1) then raise exception 'FCO_ODDS_REPEATED_CARD' using errcode = '22023'; end if;
  -- Thẻ phải có thật trong dữ liệu máy chủ ở đúng cấp + OVR, không phải thẻ riêng; BP = bảng giá chuẩn hoặc số admin sửa tay trong luật.
  select i->>1 into bad from jsonb_array_elements(p_items) i left join public.fco_cat_players c on c.id = (i->>1)::integer
    where c.id is null or public.fco_is_custom_card(c.id) or (i->>2)::integer not between 1 and (luat->>'maxLevel')::integer or c.ovrs[(i->>2)::integer] is distinct from (i->>5)::integer
      or coalesce(i->>3, '') = '' or coalesce(i->>4, '') = '' limit 1;
  if bad is not null then raise exception 'FCO_ODDS_BAD_CARD %', bad using errcode = '22023'; end if;
  select i->>1 into bad from jsonb_array_elements(p_items) i join public.fco_cat_players c on c.id = (i->>1)::integer
    where coalesce((i->>6)::bigint, 0) <= 0 or (i->>6)::bigint is distinct from coalesce((p_rules->'bp'->>((i->>1) || ':' || (i->>2)))::bigint, c.prices[(i->>2)::integer]) limit 1;
  if bad is not null then raise exception 'FCO_ODDS_BAD_BP %', bad using errcode = '22023'; end if;

  insert into public.fco_odds_versions(pack_id, version, pool_id, rules, dup, catalog, cards, note, admin_id)
  values (p_pack, cur + 1, p_pool, p_rules, p_dup, p_catalog, n, left(trim(coalesce(p_note, '')), 300), admin_id) returning id into vid;
  insert into public.fco_odds_groups(version_id, grp, p, cum, label)
  select vid, o, (g->>0)::bigint, sum((g->>0)::bigint) over (order by o), coalesce(g->1, '{}') from jsonb_array_elements(p_groups) with ordinality x(g, o);
  insert into public.fco_odds_items(version_id, grp, cum, w, player_id, level, base_key, season, ovr, bp)
  select vid, (i->>0)::integer, sum((i->>7)::bigint) over (partition by (i->>0)::integer order by o), (i->>7)::bigint, (i->>1)::integer, (i->>2)::integer, i->>3, i->>4, (i->>5)::integer, (i->>6)::bigint
    from jsonb_array_elements(p_items) with ordinality x(i, o);
  update public.fco_odds_groups g set total = s.total, n = s.n from (select i.grp, max(i.cum) as total, count(*) as n from public.fco_odds_items i where i.version_id = vid group by i.grp) s
    where g.version_id = vid and g.grp = s.grp;
  if exists (select 1 from public.fco_odds_groups g where g.version_id = vid and g.n = 0)
     or exists (select 1 from public.fco_odds_items i where i.version_id = vid and not exists (select 1 from public.fco_odds_groups g where g.version_id = vid and g.grp = i.grp)) then raise exception 'FCO_ODDS_EMPTY_GROUP' using errcode = '22023'; end if;
  perform public.fco_odds_switch(p_pack, vid, admin_id);
  delete from public.fco_odds_drafts where pack_id = p_pack;
  return public.fco_admin_odds_get(p_pack);
end;
$$;

-- Khôi phục một phiên bản cũ = tạo phiên bản MỚI chép nguyên bảng tỷ lệ + giá tham chiếu của bản đó (không sửa, không xoá bản nào).
create or replace function public.fco_admin_odds_restore(p_pack text, p_version integer, p_base integer, p_note text default '') returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare admin_id uuid := public.fco_require_admin(); src public.fco_odds_versions; cur integer; vid bigint;
begin
  perform pg_advisory_xact_lock(hashtextextended('fco_odds:' || p_pack, 0));
  select coalesce(max(v.version), 0) into cur from public.fco_odds_versions v where v.pack_id = p_pack;
  if cur <> coalesce(p_base, 0) then raise exception 'FCO_ODDS_CONFLICT' using errcode = 'P0001'; end if;
  select * into src from public.fco_odds_versions v where v.pack_id = p_pack and v.version = p_version;
  if not found then raise exception 'FCO_ODDS_NO_VERSION' using errcode = 'P0001'; end if;
  insert into public.fco_odds_versions(pack_id, version, pool_id, rules, dup, catalog, cards, note, source_version, admin_id)
  values (p_pack, cur + 1, src.pool_id, src.rules, src.dup, src.catalog, src.cards, left(trim(coalesce(p_note, '')), 300), src.version, admin_id) returning id into vid;
  insert into public.fco_odds_groups(version_id, grp, p, cum, total, n, label) select vid, g.grp, g.p, g.cum, g.total, g.n, g.label from public.fco_odds_groups g where g.version_id = src.id;
  insert into public.fco_odds_items(version_id, grp, cum, w, player_id, level, base_key, season, ovr, bp)
  select vid, i.grp, i.cum, i.w, i.player_id, i.level, i.base_key, i.season, i.ovr, i.bp from public.fco_odds_items i where i.version_id = src.id;
  perform public.fco_odds_switch(p_pack, vid, admin_id);
  return public.fco_admin_odds_get(p_pack);
end;
$$;

-- Tắt cấu hình: gói nhận từ nay theo tỷ lệ gốc của game; gói đang giữ vẫn theo bản cũ. Phiên bản vẫn còn để khôi phục.
create or replace function public.fco_admin_odds_disable(p_pack text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare admin_id uuid := public.fco_require_admin();
begin
  perform public.fco_odds_switch(p_pack, null, admin_id);
  return public.fco_admin_odds_get(p_pack);
end;
$$;

-- Lưu nháp (p_rules null = xoá nháp). Nháp không ảnh hưởng người chơi.
create or replace function public.fco_admin_odds_draft(p_pack text, p_rules jsonb) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare admin_id uuid := public.fco_require_admin();
begin
  if p_rules is null or jsonb_typeof(p_rules) = 'null' then delete from public.fco_odds_drafts where pack_id = p_pack;
  else
    if jsonb_typeof(p_rules) <> 'object' or length(p_pack) > 80 or length(p_rules::text) > 2000000 then raise exception 'FCO_ODDS_INVALID' using errcode = '22023'; end if;
    insert into public.fco_odds_drafts(pack_id, rules, updated_at, admin_id) values (p_pack, p_rules, now(), admin_id)
    on conflict (pack_id) do update set rules = excluded.rules, updated_at = excluded.updated_at, admin_id = excluded.admin_id;
  end if;
  return public.fco_admin_odds_get(p_pack);
end;
$$;

-- Một gói: phiên bản đang áp dụng, nháp, danh sách phiên bản, số gói người chơi còn giữ theo bản cũ.
create or replace function public.fco_admin_odds_get(p_pack text) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
begin
  perform public.fco_require_admin();
  return jsonb_build_object('pack', p_pack,
    'active', (select v.version from public.fco_odds_active a join public.fco_odds_versions v on v.id = a.version_id where a.pack_id = p_pack),
    'draft', (select jsonb_build_object('rules', d.rules, 'at', (extract(epoch from d.updated_at) * 1000)::bigint) from public.fco_odds_drafts d where d.pack_id = p_pack),
    'held', (select coalesce(sum(l.count), 0) from public.fco_odds_lots l where l.pack_id = p_pack),
    'versions', (select coalesce(jsonb_agg(jsonb_build_object('version', v.version, 'at', (extract(epoch from v.created_at) * 1000)::bigint, 'note', v.note, 'cards', v.cards,
        'mode', v.dup->>'mode', 'pool', v.pool_id, 'source', v.source_version, 'catalog', left(v.catalog, 12), 'admin', (select split_part(u.email, '@', 1) from auth.users u where u.id = v.admin_id)) order by v.version desc), '[]')
      from public.fco_odds_versions v where v.pack_id = p_pack));
end;
$$;
create or replace function public.fco_admin_odds_rules(p_pack text, p_version integer) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
begin
  perform public.fco_require_admin();
  return (select v.rules from public.fco_odds_versions v where v.pack_id = p_pack and v.version = p_version);
end;
$$;
-- Mọi gói có cấu hình hoặc nháp: {mã gói: {active, latest, draft}}.
create or replace function public.fco_admin_odds_list() returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
begin
  perform public.fco_require_admin();
  return (select coalesce(jsonb_object_agg(p.pack_id, jsonb_build_object(
      'active', (select v.version from public.fco_odds_active a join public.fco_odds_versions v on v.id = a.version_id where a.pack_id = p.pack_id),
      'latest', (select max(v.version) from public.fco_odds_versions v where v.pack_id = p.pack_id),
      'draft', exists (select 1 from public.fco_odds_drafts d where d.pack_id = p.pack_id))), '{}')
    from (select pack_id from public.fco_odds_versions union select pack_id from public.fco_odds_drafts) p);
end;
$$;

revoke all on function public.fco_secure_int(bigint), public.fco_inv_pick(double precision[]), public.fco_odds_mult(integer, integer, text, integer[], integer[], text[], integer[], integer, integer, integer),
  public.fco_odds_roll(uuid, bigint, integer, boolean), public.fco_odds_cards(uuid, text, bigint, integer, boolean), public.fco_odds_switch(text, bigint, uuid), public.fco_odds_dup_ok(jsonb) from public, anon, authenticated;
revoke all on function public.fco_inv_open_tx(text, text[], integer, uuid), public.fco_pack_odds(text, integer), public.fco_admin_odds_publish(text, text, integer, text, jsonb, jsonb, jsonb, jsonb, text),
  public.fco_admin_odds_restore(text, integer, integer, text), public.fco_admin_odds_disable(text), public.fco_admin_odds_draft(text, jsonb), public.fco_admin_odds_get(text), public.fco_admin_odds_rules(text, integer), public.fco_admin_odds_list() from public, anon;
grant execute on function public.fco_inv_open_tx(text, text[], integer, uuid), public.fco_pack_odds(text, integer), public.fco_admin_odds_publish(text, text, integer, text, jsonb, jsonb, jsonb, jsonb, text),
  public.fco_admin_odds_restore(text, integer, integer, text), public.fco_admin_odds_disable(text), public.fco_admin_odds_draft(text, jsonb), public.fco_admin_odds_get(text), public.fco_admin_odds_rules(text, integer), public.fco_admin_odds_list() to authenticated;

notify pgrst, 'reload schema';
commit;
