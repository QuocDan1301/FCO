-- GỘP CÁC FILE MÁY CHỦ THẬT CÒN THIẾU (kết quả kiem-tra-thieu-migration.sql người dùng gửi 2026-12-24: 25 file) + 2 file không dò được mà chuỗi cần
-- (202612230005_fco_protect_limit_10.sql, 202612230008_fco_upgrade_leap.sql). SINH bởi scripts/build-missing-bundle.py, đừng sửa tay.
-- CHẠY MỘT LẦN DUY NHẤT FILE NÀY thay cho cả danh sách. KHÔNG chạy lẻ từng file trong danh sách: bốn file phải đổi mới an toàn trên máy chủ đã giảm BP 100 lần:
--   · 202612230001: bỏ phần ghi bảng giá (file đó theo thang ÷32, chạy muộn sẽ làm hệ thống mua thẻ cũ đắt gấp ~3 lần). Bảng ÷100 sẵn có được giữ nguyên.
--   · 202612230002: bỏ chỉ mục trên bảng lệnh 2,8 triệu dòng; gắn lại bước soát giá (202612240014) và hoàn lệnh mua mỗi kỳ giá (202612240025).
--   · 202612230003: mốc "thẻ cũ" là lúc chạy file; nếu máy chủ đã đồng bộ OVR mới từ trước thì lấy lần Đồng bộ dữ liệu gần nhất.
-- Thứ tự: bật Bảo trì → chạy file này → chạy lại kiem-tra-thieu-migration.sql (phải hết) → đẩy bản game mới → Đồng bộ dữ liệu → tắt Bảo trì.
-- Một giao dịch: có lỗi thì không đổi gì. Chạy lại được. Test: supabase/tests/fco-missing-bundle.pglite.mjs.
begin;
set local lock_timeout = '20s';
set local statement_timeout = '10min';

do $$
begin
  if to_regclass('public.fco_bp_rescales') is null or to_regclass('public.fco_mkt_sys_buy') is null then
    raise exception 'Máy chủ này chưa giảm BP 100 lần: chưa dùng được file gộp. Chạy kiem-tra-thieu-migration.sql và gửi kết quả.';
  end if;
  if (select count(*) from public.fco_bp_rescales where key in ('div32', 'div100')) < 2 or (select count(*) from public.fco_mkt_sys_buy) < 2985 then
    raise exception 'Máy chủ này chưa giảm BP xong hoặc thiếu bảng giá mua lại: chưa dùng được file gộp. Chạy kiem-tra-thieu-migration.sql và gửi kết quả.';
  end if;
  if position('fco_mkt_price_check' in pg_get_functiondef('public.fco_mkt_settle()'::regprocedure)) = 0 or to_regprocedure('public.fco_mkt_expire_buys()') is null then
    raise exception 'Thiếu 202612240014 hoặc 202612240025: chạy hai file đó trước rồi chạy lại file này.';
  end if;
end $$;

-- ══════════ 202612030002_fco_single_device.sql ══════════
-- 1 tài khoản chỉ chơi trên 1 thiết bị cùng lúc (người dùng 2026-12-03).
-- Luật: phiên đăng nhập MỚI NHẤT của tài khoản là phiên được chơi. Đăng nhập trên máy khác → máy cũ bị out
--   (máy cũ muốn chơi lại thì đăng nhập lại, khi đó tới lượt máy kia bị out). Áp dụng cho mọi tài khoản, kể cả admin và acc phụ.
--   • Máy chủ tự chặn, không tin game: fco_require_account() (mọi hàm chơi đều đi qua, trực tiếp hoặc qua fco_require_user / fco_require_admin)
--     so phiên trong JWT (session_id) với auth.sessions — phiên đã bị xoá hoặc có phiên khác tạo sau thì báo FCO_OTHER_DEVICE.
--     Chỉ đọc theo chỉ mục user_id, không ghi, không khoá (bài học Disk IO 2026-11-14).
--   • fco_session_claim(): game gọi 1 lần sau khi đăng nhập / mở game — xoá các phiên cũ hơn để máy cũ không làm mới được token.
--   • fco_session_superseded(): game hỏi định kỳ (chỉ đọc) để máy cũ tự đăng xuất và hiện thông báo (src/session-guard.ts).
--   • Phiên đã bị xoá (admin khoá / đặt lại mật khẩu, xem 202611080008 và 202611110015) nay cũng bị chặn ngay, không phải chờ JWT hết hạn.
--   • Hai trình duyệt trên cùng một máy là hai phiên khác nhau → cũng tính là hai thiết bị. Nhiều tab cùng trình duyệt dùng chung một phiên.
--   • JWT không có session_id (service_role của GitHub Actions) thì bỏ qua.
--   • Khẩn cấp cần tắt: chạy
--       create or replace function public.fco_session_superseded() returns boolean language sql stable set search_path = '' as $f$ select false $f$;
--       create or replace function public.fco_session_claim() returns jsonb language sql set search_path = '' as $f$ select jsonb_build_object('ok', true, 'closed', 0) $f$;
-- Chạy lại được.

-- Phiên đang gọi có còn là phiên được chơi không. true = đã bị thay (phiên bị xoá, hoặc tài khoản có phiên tạo sau).
create or replace function public.fco_session_superseded() returns boolean
language plpgsql stable security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  sid uuid := nullif(auth.jwt() ->> 'session_id', '')::uuid;
  born timestamptz;
begin
  if uid is null or sid is null then return false; end if;
  select s.created_at into born from auth.sessions s where s.id = sid and s.user_id = uid;
  if not found then return true; end if;
  -- Trùng thời điểm tạo (gần như không xảy ra) thì phiên có id lớn hơn thắng để luôn có đúng một phiên được chơi.
  return exists (select 1 from auth.sessions s where s.user_id = uid and s.id <> sid
    and (s.created_at > born or (s.created_at = born and s.id > sid)));
end;
$$;

-- Như 202611080011, thêm chặn phiên đã bị thay bởi lần đăng nhập trên thiết bị khác.
create or replace function public.fco_require_account() returns uuid language plpgsql stable set search_path = '' as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'Authentication required' using errcode = '42501'; end if;
  if exists (select 1 from auth.users where id = uid and banned_until > now()) then raise exception 'FCO_ACCOUNT_LOCKED' using errcode = '42501'; end if;
  if public.fco_session_superseded() then raise exception 'FCO_OTHER_DEVICE' using errcode = '42501'; end if;
  return uid;
end;
$$;

-- Game gọi sau khi đăng nhập / mở game: phiên này là mới nhất thì xoá các phiên cũ của tài khoản (kéo theo refresh token của chúng).
create or replace function public.fco_session_claim() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  sid uuid := nullif(auth.jwt() ->> 'session_id', '')::uuid;
  closed integer := 0;
begin
  if uid is null then raise exception 'Authentication required' using errcode = '42501'; end if;
  if sid is null then return jsonb_build_object('ok', true, 'closed', 0); end if;
  if public.fco_session_superseded() then raise exception 'FCO_OTHER_DEVICE' using errcode = '42501'; end if;
  delete from auth.sessions where user_id = uid and id <> sid;
  get diagnostics closed = row_count;
  return jsonb_build_object('ok', true, 'closed', closed);
end;
$$;

revoke all on function public.fco_session_superseded(), public.fco_session_claim() from public, anon;
grant execute on function public.fco_session_superseded(), public.fco_session_claim() to authenticated;

-- ══════════ 202612040012_fco_dcss_draft_cap_10b.sql ══════════
-- Đường chuyền siêu sao · TỰ CHỌN SIÊU SAO: trần tổng giá trị cầu thủ 7.000M → 10.000M BP (người dùng 2026-12-04: "Tăng tổng giá trị cầu thủ cho phép lên 10.000M BP").
-- Chạy SAU 202612040010_fco_dcss_draft.sql. Chạy lại được. Chỉ định nghĩa lại hằng số fco_dcss_draft_rules() — fco_dcss_draft đọc trần từ đây.
-- Số người cần chọn giữ 10 / 8 / 7 / 5. Khớp src/dcss-play.ts DCSS_DRAFT.cap (tests/dcss.test.ts so khớp).

create or replace function public.fco_dcss_draft_rules() returns jsonb language sql immutable set search_path = '' as $$
  select '{"cap": 10000000000, "sizes": [10, 8, 7, 5]}'::jsonb
$$;
revoke all on function public.fco_dcss_draft_rules() from public, anon;

-- ══════════ 202612090001_fco_season_db.sql ══════════
-- Mùa DB (DRAGON BALL, độc quyền TFC VIP, người dùng gửi ảnh 2026-12-09): 49 thẻ id 4785–4833 (scripts/data/db.csv, scripts/import-db.py;
-- thẻ dựng từ khung rồng thần + ảnh nhân vật / cầu thủ người dùng gửi).
-- 1) BXH Đập +8 cần mùa của từng thẻ trên máy chủ (fco_player_tiers).
-- 2) Hệ thống KHÔNG BÁN thẻ DB ở bất kỳ cấp nào, như MY / NARUTO (fco_mkt_no_system); người chơi vẫn treo bán / đặt mua với nhau
--    và bán cho hệ thống như mọi thẻ. Thêm cầu thủ DB mới thì nâng last_id bằng migration MỚI.
-- Sau khi chạy: Quản trị FC → Đồng bộ dữ liệu (cầu thủ, giá, gói DB (ALL)).
-- Chạy sau 202612080001_fco_pk_cup_8.sql. Chạy lại được.

insert into public.fco_player_tiers (player_id, tier) values
  (4785,'db'), (4786,'db'), (4787,'db'), (4788,'db'), (4789,'db'), (4790,'db'), (4791,'db'), (4792,'db'), (4793,'db'), (4794,'db'),
  (4795,'db'), (4796,'db'), (4797,'db'), (4798,'db'), (4799,'db'), (4800,'db'), (4801,'db'), (4802,'db'), (4803,'db'), (4804,'db'),
  (4805,'db'), (4806,'db'), (4807,'db'), (4808,'db'), (4809,'db'), (4810,'db'), (4811,'db'), (4812,'db'), (4813,'db'), (4814,'db'),
  (4815,'db'), (4816,'db'), (4817,'db'), (4818,'db'), (4819,'db'), (4820,'db'), (4821,'db'), (4822,'db'), (4823,'db'), (4824,'db'),
  (4825,'db'), (4826,'db'), (4827,'db'), (4828,'db'), (4829,'db'), (4830,'db'), (4831,'db'), (4832,'db'), (4833,'db')
on conflict (player_id) do update set tier = excluded.tier;

insert into public.fco_mkt_no_system (label, first_id, last_id) values ('DB', 4785, 4833)
  on conflict (label) do update set first_id = excluded.first_id, last_id = excluded.last_id;

-- ══════════ 202612170001_fco_pk_cup_min_humans.sql ══════════
-- GIẢI ĐẤU PENALTY: CẦN ÍT NHẤT 4 NGƯỜI THẬT MỚI CÓ QUÀ VÔ ĐỊCH (người dùng 2026-12-17: "Làm cả hai, thêm chặn nhúng và giới hạn giải
-- Penalty", sau khi soát bảo mật thấy một người tạo giải rồi bấm Bắt đầu ngay, đấu với 7 máy và nhận 500 FC / ngày; giới hạn 1 thiết bị
-- 1 tài khoản nhận quà đã bỏ từ 202612150002 nên nhiều tài khoản trên cùng máy đều nhận được).
--   · fco_pk_cup_rules() thêm "minHumans": 4 (con số 4 do Claude chọn, sửa tại đây). Giải vẫn đá được với ít người hơn, chỉ là vô địch
--     không nhận 500 FC (prize_note 'few'). Đếm người thật trong nhánh đấu lúc trao giải, không tính máy và acc phụ.
--   · fco_pk_cup_pay như 202612070003_fco_pk_cup.sql, thêm bước kiểm số người thật ngay sau bước acc phụ.
--   · Các luật khác giữ nguyên (8 đội từ 202612080001_fco_pk_cup_8.sql, 500 FC, 1 lần / ngày, máy đá thay ở chung kết thì không nhận).
-- Khớp src/pkcup.ts (CUP_RULES.minHumans, PRIZE_NOTE.few) — tests/pkcup.test.ts. Chạy SAU 202612080001_fco_pk_cup_8.sql. Chạy lại được.

create or replace function public.fco_pk_cup_rules() returns jsonb language sql immutable set search_path = '' as $$
  select '{"sizes": [8], "prize": 500, "prizePerDay": 1, "minHumans": 4, "openMinutes": 60, "botGuess": 0.5, "firstKickSeconds": 30}'::jsonb
$$;

-- Trả quà vô địch (một lần cho mỗi giải). Không trả: máy vô địch / acc phụ / dưới minHumans người thật / máy đá thay ở chung kết /
-- đã nhận hôm nay / thiết bị đã nhận cho acc khác.
create or replace function public.fco_pk_cup_pay(p_cup bigint) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare c public.fco_pk_cups; g public.fco_pk_cup_games; f public.fco_pvp_matches; rules jsonb := public.fco_pk_cup_rules();
  amount bigint := (rules->>'prize')::bigint; side integer; note text;
begin
  select * into c from public.fco_pk_cups where id = p_cup;
  if c.champion is null then note := 'bot';
  elsif public.fco_is_sub(c.champion) then note := 'sub';
  elsif (select count(*) from public.fco_pk_cup_players p where p.cup_id = c.id and p.user_id is not null and not public.fco_is_sub(p.user_id))
      < coalesce((rules->>'minHumans')::integer, 0) then
    note := 'few';
  else
    select * into g from public.fco_pk_cup_games where cup_id = c.id and round = c.round and idx = 0;
    if g.match_id is not null then
      select * into f from public.fco_pvp_matches where id = g.match_id;
      side := case when g.winner_slot = g.slot_a then g.a_side else 3 - g.a_side end;
      if (side = 1 and f.bot1) or (side = 2 and f.bot2) then note := 'away'; end if;
    end if;
    if note is null and (select count(*) from public.fco_pk_cups x where x.champion = c.champion and x.prize > 0 and x.id <> c.id
        and (x.finished_at at time zone 'Asia/Ho_Chi_Minh')::date = public.fco_today()) >= (rules->>'prizePerDay')::integer then
      note := 'daily';
    end if;
    if note is null then
      begin
        perform public.fco_device_claim(c.champion, 'pkcup:' || public.fco_today());
        perform public.fco_wallet_lock(c.champion, 0);
        perform public.fco_apply_fc(c.champion, amount, 'pk_cup', jsonb_build_object('cup', c.id, 'size', c.size));
      exception when others then
        note := case when sqlerrm like '%FCO_DEVICE_LIMIT%' then 'device' else 'error' end;
      end;
    end if;
  end if;
  update public.fco_pk_cups set prize = case when note is null then amount else 0 end, prize_note = note where id = c.id;
end $$;

revoke all on function public.fco_pk_cup_rules() from public, anon, authenticated;
revoke all on function public.fco_pk_cup_pay(bigint) from public, anon, authenticated;

-- ══════════ 202612190007_fco_tcss_shop_points.sql ══════════
-- Shop quà tích lũy đặc biệt TCSS chỉ cần ĐỦ ĐIỂM (người dùng 2026-12-19: "người chơi đủ 9000 điểm nhưng quà vẫn không sáng lên để đổi").
-- Trước đây (202612180005_fco_tcss.sql) mỗi lần đổi Shop trừ 1 lượt chọn quà của mốc 1.800 điểm, nên ai đã nhận hết quà mốc 1.800
-- thì đủ điểm vẫn không đổi được. Nay: tổng điểm ≥ điểm mở khoá + ô chưa đổi (mỗi ô 1 lần) là đổi được, KHÔNG trừ lượt mốc 1.800.
-- Giữ nguyên phần còn lại của hàm. Chạy lại được.

create or replace function public.fco_tcss_shop(p_item integer) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare uid uuid := public.fco_require_user(); st public.fco_tcss_players; data jsonb := public.fco_tcss_data(); it jsonb; save jsonb;
begin
  it := data->'shop'->p_item;
  if it is null or p_item < 0 then raise exception 'FCO_TCSS_BAD_MS' using errcode = '22023'; end if;
  perform public.fco_wallet_lock(uid);
  perform public.fco_tcss_sync(uid);
  select * into st from public.fco_tcss_players where user_id = uid for update;
  if st.points < (it->>'unlock')::bigint then raise exception 'FCO_TCSS_SHOP_LOCKED' using errcode = 'P0001'; end if;
  if p_item = any(st.shop) then raise exception 'FCO_TCSS_SHOP_CLAIMED' using errcode = 'P0001'; end if;
  update public.fco_tcss_players set shop = shop || p_item, updated_at = now() where user_id = uid;
  save := public.fco_tcss_give(uid, it->'rewards', 'Tuyển chọn siêu sao · Shop quà tích lũy đặc biệt',
    'accum', jsonb_build_object('shop', p_item, 'points', (it->>'unlock')::integer, 'rewards', it->'rewards'));
  return jsonb_build_object('rewards', it->'rewards', 'save', save, 'state', public.fco_tcss_view(uid), 'wallet', public.fco_wallet_json(uid));
end;
$$;
revoke all on function public.fco_tcss_shop(integer) from public, anon;
grant execute on function public.fco_tcss_shop(integer) to authenticated;

-- ══════════ 202612210001_fco_trait_picks.sql ══════════
-- Chỉ số ẩn tự chọn (người dùng 2026-12-21): dòng "Chỉ số ẩn mới" có 3 ô — xám đậm (chỉ số ẩn thường) mở từ +5, bạc mở từ +8, vàng mở từ +11 (ô vàng = CSA vàng thêm ô "11" đã có).
-- Lưu trên thẻ: card.pick = {"n": mã chỉ số ẩn thường, "s": mã chỉ số ẩn bạc}; đổi miễn phí; thẻ tụt dưới mốc thì mất ô đó.
-- Luật giống src/trait-picks.ts: chỉ số thủ môn chỉ GK chọn (thường 19,20,21,23,43,48,49; bạc 2,5,7), cầu thủ khác không chọn chỉ số thủ môn.
--   fco_pick_card(card): bỏ ô không còn hợp lệ; fco_pick_clean(data): áp cho mọi thẻ có pick; trigger trên fco_game_saves như CSA vàng.
--   fco_inv_pick(uid thẻ, ô 'n' | 's', mã | null): chọn / bỏ chỉ số ẩn cho thẻ của mình.
-- Chạy lại được.

create or replace function public.fco_pick_card(p_card jsonb) returns jsonb language plpgsql stable set search_path = '' as $$
declare lv integer := coalesce((p_card->>'level')::integer, 0); pos text; g jsonb := '{}'::jsonb; v integer; k text; gk boolean;
  normal_all constant integer[] := array[1, 2, 5, 6, 7, 8, 9, 10, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 25, 27, 28, 29, 40, 41, 42, 43, 45, 46, 47, 48, 49];
  normal_gk constant integer[] := array[19, 20, 21, 23, 43, 48, 49];
  silver_all constant integer[] := array[2, 3, 5, 6, 7, 13, 20, 21, 28, 29, 30, 33, 38, 41, 42, 44, 46, 49, 50, 51];
  silver_gk constant integer[] := array[2, 5, 7];
begin
  if jsonb_typeof(p_card->'pick') is distinct from 'object' then return p_card - 'pick'; end if;
  select cp.pos into pos from public.fco_cat_players cp where cp.id = (p_card->>'playerId')::integer;
  gk := coalesce(pos, '') = 'GK';
  foreach k in array array['n', 's'] loop
    if jsonb_typeof(p_card->'pick'->k) is distinct from 'number' then continue; end if;
    v := (p_card->'pick'->>k)::numeric::integer;
    if k = 'n' and (lv < 5 or not (v = any(normal_all)) or gk <> (v = any(normal_gk))) then continue; end if;
    if k = 's' and (lv < 8 or not (v = any(silver_all)) or gk <> (v = any(silver_gk))) then continue; end if;
    g := g || jsonb_build_object(k, v);
  end loop;
  return case when g = '{}'::jsonb then p_card - 'pick' else jsonb_set(p_card, '{pick}', g) end;
end;
$$;

create or replace function public.fco_pick_clean(p_data jsonb) returns jsonb language sql stable set search_path = '' as $$
  select case when jsonb_typeof(p_data->'cards') = 'array' and jsonb_path_exists(p_data, '$.cards[*].pick')
    then p_data || jsonb_build_object('cards', (select coalesce(jsonb_agg(case when c ? 'pick' then public.fco_pick_card(c) else c end order by o), '[]'::jsonb)
                                                   from jsonb_array_elements(p_data->'cards') with ordinality x(c, o)))
    else p_data end
$$;

create or replace function public.fco_game_saves_pick_clean() returns trigger language plpgsql set search_path = '' as $$
begin
  if new.data is not null and jsonb_path_exists(new.data, '$.cards[*].pick') then new.data := public.fco_pick_clean(new.data); end if;
  return new;
end;
$$;
drop trigger if exists fco_game_saves_pick_clean on public.fco_game_saves;
create trigger fco_game_saves_pick_clean before insert or update of data on public.fco_game_saves for each row execute function public.fco_game_saves_pick_clean();
revoke all on function public.fco_pick_card(jsonb), public.fco_pick_clean(jsonb), public.fco_game_saves_pick_clean() from public, anon, authenticated;

create or replace function public.fco_inv_pick(p_uid text, p_slot text, p_trait integer) returns jsonb language plpgsql security definer set search_path = '' as $$
declare uid uuid := public.fco_require_user(); d jsonb := public.fco_inv_lock(uid); card jsonb; fixed jsonb; cards jsonb;
begin
  card := public.fco_inv_card(d, p_uid);
  if card is null then raise exception 'FCO_CARD_MISSING' using errcode = 'P0001'; end if;
  if p_slot is null or p_slot not in ('n', 's') then raise exception 'FCO_PICK_SLOT' using errcode = '22023'; end if;
  if p_trait is null then
    fixed := case when jsonb_typeof(card->'pick') = 'object' then jsonb_set(card, '{pick}', (card->'pick') - p_slot) else card end;
  else
    fixed := jsonb_set(card, '{pick}', (case when jsonb_typeof(card->'pick') = 'object' then card->'pick' else '{}'::jsonb end) || jsonb_build_object(p_slot, p_trait));
    -- Kiểm tra bằng đúng luật làm sạch: ô vừa đặt mà bị bỏ = không hợp lệ (chưa đủ cấp / mã lạ / sai nhóm GK).
    if (public.fco_pick_card(fixed)->'pick'->>p_slot) is distinct from p_trait::text then raise exception 'FCO_PICK_INVALID' using errcode = 'P0001'; end if;
  end if;
  fixed := public.fco_pick_card(fixed);
  select coalesce(jsonb_agg(case when c->>'uid' = p_uid then fixed else c end order by o), '[]') into cards from jsonb_array_elements(d->'cards') with ordinality x(c, o);
  return jsonb_build_object('card', fixed, 'save', public.fco_inv_store(uid, d || jsonb_build_object('cards', cards)));
end;
$$;
revoke all on function public.fco_inv_pick(text, text, integer) from public, anon;
grant execute on function public.fco_inv_pick(text, text, integer) to authenticated;

-- ══════════ 202612210003_fco_protect_daily_limit.sql ══════════
-- BẢO VỆ NÂNG CẤP BẰNG BP: tối đa 20 lần / ngày / tài khoản (người dùng 2026-12-21: "Giới hạn số lần bảo vệ cầu thủ bằng bp 20 lần 1 ngày").
--   · 1 lần = 1 lần đập có p_protect > 0 (trả phí bảo vệ bằng BP), dù thành công hay thất bại. Ngày theo giờ VN (0h Asia/Ho_Chi_Minh).
--   · KHÔNG sửa thân fco_inv_upgrade (bản trên máy chủ thật khác repo — 202612130011 từng hỏng vì vá thẳng): đổi tên bản đang chạy thành
--     fco_inv_upgrade_core (thu quyền gọi trực tiếp), tạo fco_inv_upgrade mới cùng chữ ký: đếm lượt rồi gọi core. Cùng một giao dịch nên
--     đập lỗi (core báo lỗi) thì lượt đếm cũng huỷ theo.
--   · Vá fco_inv_upgrade về sau bằng pg_get_functiondef: vá fco_inv_upgrade_core, không phải hàm bọc này.
--   · Quá lượt: FCO_PROTECT_DAILY_LIMIT. Game hỏi lượt còn lại qua fco_protect_today() → {used, limit}; kết quả đập có thêm protectUsed.
-- Chạy SAU 202611100013_fco_inventory_server.sql. Chạy lại được (đã đổi tên thì giữ nguyên core, chỉ tạo lại hàm bọc).

create table if not exists public.fco_protect_daily (
  user_id uuid not null references auth.users(id) on delete cascade,
  day date not null,
  used integer not null default 0 check (used >= 0),
  primary key (user_id, day)
);
alter table public.fco_protect_daily enable row level security;
revoke all on public.fco_protect_daily from public, anon, authenticated;

create or replace function public.fco_protect_limit() returns integer language sql immutable set search_path = '' as $$ select 20 $$;
create or replace function public.fco_protect_day() returns date language sql stable set search_path = '' as $$ select (now() at time zone 'Asia/Ho_Chi_Minh')::date $$;

do $$
begin
  if to_regprocedure('public.fco_inv_upgrade_core(text, text, text[], integer)') is null then
    if to_regprocedure('public.fco_inv_upgrade(text, text, text[], integer)') is null then
      raise exception 'Máy chủ chưa có fco_inv_upgrade: chạy 202611100013_fco_inventory_server.sql trước.';
    end if;
    alter function public.fco_inv_upgrade(text, text, text[], integer) rename to fco_inv_upgrade_core;
    raise notice 'Đã đổi tên fco_inv_upgrade → fco_inv_upgrade_core';
  else
    raise notice 'fco_inv_upgrade_core đã có từ trước, chỉ tạo lại hàm bọc';
  end if;
end $$;
revoke all on function public.fco_inv_upgrade_core(text, text, text[], integer) from public, anon, authenticated;

create or replace function public.fco_inv_upgrade(p_catalog text, p_target text, p_materials text[], p_protect integer default 0) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare uid uuid := public.fco_require_user(); n integer; res jsonb;
begin
  if coalesce(p_protect, 0) > 0 then
    insert into public.fco_protect_daily as d (user_id, day, used) values (uid, public.fco_protect_day(), 1)
    on conflict (user_id, day) do update set used = d.used + 1 where d.used < public.fco_protect_limit()
    returning used into n;
    if n is null then raise exception 'FCO_PROTECT_DAILY_LIMIT' using errcode = 'P0001'; end if;
  end if;
  res := public.fco_inv_upgrade_core(p_catalog, p_target, p_materials, p_protect);
  return case when n is null then res else res || jsonb_build_object('protectUsed', n, 'protectLimit', public.fco_protect_limit()) end;
end;
$$;
revoke all on function public.fco_inv_upgrade(text, text, text[], integer) from public, anon;
grant execute on function public.fco_inv_upgrade(text, text, text[], integer) to authenticated;

create or replace function public.fco_protect_today() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('used', coalesce((select d.used from public.fco_protect_daily d where d.user_id = public.fco_require_user() and d.day = public.fco_protect_day()), 0),
    'limit', public.fco_protect_limit());
$$;
revoke all on function public.fco_protect_today() from public, anon;
grant execute on function public.fco_protect_today() to authenticated;

-- ══════════ 202612220003_fco_mkt_no_system_high_group.sql ══════════
-- KẾT QUẢ CUỐI: hệ thống không bán NHÓM 3 từ +5 và mọi cầu thủ từ +14 (nhóm 2 đã mở bán lại, xem dưới);
-- ngoại lệ: mùa NARUTO (id 4346–4386) có OVR +1 từ 133 trở lên vẫn bán +1…+13 dù nhóm 3.
-- Ban đầu: hệ thống KHÔNG BÁN cầu thủ nhóm giá 2 và 3 từ +5 trở lên, ở mọi mùa (người dùng 2026-12-22: "Hệ thống không bán các cầu thủ ở nhóm 3
-- và nhóm 2 từ mức thẻ +5 trở lên ở tất cả mùa thẻ"). Nhóm 2 / 3 vẫn được hệ thống bán +1 (không giới hạn) và +2…+4 (theo fco_mkt_sys_qty);
-- nhóm 1 giữ nguyên mọi cấp. Từ +5, thẻ nhóm 2 / 3 chỉ mua được từ người chơi khác (treo bán / đặt mua trên TTCN).
-- Mọi đường mua của hệ thống (fco_mkt_buy, fco_mkt_bulk_buy, sổ lệnh fco_mkt_depth, fco_mkt_quotes) đều hỏi fco_mkt_sys_offer:
-- trả null là không có dòng hệ thống. Game: systemSaleMaxLevel / HIGH_GROUP_SYSTEM_MAX_LEVEL = 4 (src/market.ts).
-- Thêm (người dùng 2026-12-22: "mức thẻ từ +14 đến +16 ở tất cả các cầu thủ đều không bán"): hệ thống không bán +14…+16 ở MỌI nhóm, mọi mùa.
-- Sửa (người dùng 2026-12-22: "Mở bán nhóm 2"): nhóm 2 hệ thống bán lại +5…+13 như trước; chỉ NHÓM 3 bị chặn từ +5.
-- Thêm (người dùng 2026-12-22: "Mùa Naruto ovr +1 từ 133 sẽ mở bán từ +1 đến +13"): thẻ NARUTO (4346–4386) có ovrs[1] ≥ 133 không bị
-- chặn nhóm 3 (23 thẻ nhóm 3 được mở; T. Courtois 132 vẫn chặn). +14…+16 vẫn không bán.
-- Như 202611180002_fco_market_supply_group3.sql, thêm dòng chặn cấp ≥ 5 của nhóm 3 và cấp ≥ 14 của mọi cầu thủ. Chạy lại được.

create or replace function public.fco_mkt_sys_offer(p_player integer, p_level integer) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare g integer; o1 integer; price bigint; m bigint := public.fco_mkt_minute(); q integer;
begin
  if public.fco_trade_locked(p_player) or public.fco_mkt_no_system(p_player) then return null; end if;
  select grp, ovrs[1] into g, o1 from public.fco_cat_players where id = p_player;
  if not found then return null; end if;
  if p_level >= 14 or (coalesce(g, 0) = 3 and p_level >= 5 and not (p_player between 4346 and 4386 and coalesce(o1, 0) >= 133)) then return null; end if;
  price := public.fco_inv_price(p_player, p_level);
  if price is null or price <= 0 then return null; end if;
  if p_level = 1 then return jsonb_build_object('price', price, 'left', null); end if;
  if coalesce(g, 0) in (1, 2, 3) then
    q := public.fco_mkt_sys_qty(p_player, p_level, m);
    return jsonb_build_object('price', price, 'left', greatest(0, q - coalesce((select sold from public.fco_mkt_sys_sold where player_id = p_player and level = p_level and minute = m), 0)));
  end if;
  return null;
end;
$$;
revoke all on function public.fco_mkt_sys_offer(integer, integer) from public, anon, authenticated;

-- ══════════ 202612220004_fco_protect_daily_counter.sql ══════════
-- Khôi phục bộ đếm hiển thị sau 202612220001; KHÔNG bật lại giới hạn 20 lần.
-- Nếu máy chủ vẫn đang dùng bản có giới hạn, giữ nguyên hàm nâng cấp đó.
create table if not exists public.fco_protect_daily (
  user_id uuid not null references auth.users(id) on delete cascade,
  day date not null,
  used integer not null default 0 check (used >= 0),
  primary key (user_id, day)
);
alter table public.fco_protect_daily enable row level security;
revoke all on public.fco_protect_daily from public, anon, authenticated;

do $$
begin
  if to_regprocedure('public.fco_inv_upgrade(text, text, text[], integer)') is null then
    raise exception 'Máy chủ chưa có fco_inv_upgrade.';
  end if;
  if to_regprocedure('public.fco_inv_upgrade_core(text, text, text[], integer)') is null then
    alter function public.fco_inv_upgrade(text, text, text[], integer) rename to fco_inv_upgrade_core;
    execute $definition$
      create function public.fco_inv_upgrade(p_catalog text, p_target text, p_materials text[], p_protect integer default 0) returns jsonb
      language plpgsql volatile security definer set search_path = '' as $body$
      declare uid uuid := public.fco_require_user(); n integer; res jsonb;
      begin
        res := public.fco_inv_upgrade_core(p_catalog, p_target, p_materials, p_protect);
        if coalesce(p_protect, 0) > 0 then
          insert into public.fco_protect_daily as d (user_id, day, used)
          values (uid, (now() at time zone 'Asia/Ho_Chi_Minh')::date, 1)
          on conflict (user_id, day) do update set used = d.used + 1
          returning used into n;
        end if;
        return case when n is null then res else res || jsonb_build_object('protectUsed', n) end;
      end;
      $body$;
    $definition$;
  end if;
end $$;
revoke all on function public.fco_inv_upgrade_core(text, text, text[], integer) from public, anon, authenticated;
revoke all on function public.fco_inv_upgrade(text, text, text[], integer) from public, anon;
grant execute on function public.fco_inv_upgrade(text, text, text[], integer) to authenticated;

create or replace function public.fco_protect_today() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare uid uuid := public.fco_require_user(); n integer; cap integer;
begin
  select d.used into n from public.fco_protect_daily d
    where d.user_id = uid and d.day = (now() at time zone 'Asia/Ho_Chi_Minh')::date;
  if to_regprocedure('public.fco_protect_limit()') is not null then
    execute 'select public.fco_protect_limit()' into cap;
  end if;
  return jsonb_build_object('used', coalesce(n, 0), 'limit', cap);
end;
$$;
revoke all on function public.fco_protect_today() from public, anon;
grant execute on function public.fco_protect_today() to authenticated;

-- ══════════ 202612220004_fco_season_ucl25.sql ══════════
-- Mùa 25UCL (25 UEFA CHAMPIONS LEAGUE, mã FC Online 856, người dùng 2026-12-22): 361 thẻ id 4924–5284 (scripts/data/ucl25.csv, scripts/import-ucl25.py;
-- dữ liệu fifaaddict.com). BXH Đập thẻ cần mùa của từng thẻ trên máy chủ (fco_player_tiers). Hệ thống bán như mùa thường (không thêm fco_mkt_no_system):
-- nhóm 1 / 2 tới +13, nhóm 3 tới +4 (202612220003_fco_mkt_no_system_high_group.sql).
-- Sau khi chạy: Quản trị FC → Đồng bộ dữ liệu (cầu thủ, giá, nhóm giá, gói 25UCL (ALL)). Chạy lại được.

insert into public.fco_player_tiers (player_id, tier) values
  (4924,'ucl25'),(4925,'ucl25'),(4926,'ucl25'),(4927,'ucl25'),(4928,'ucl25'),(4929,'ucl25'),(4930,'ucl25'),(4931,'ucl25'),(4932,'ucl25'),(4933,'ucl25'),(4934,'ucl25'),(4935,'ucl25'),(4936,'ucl25'),(4937,'ucl25'),(4938,'ucl25'),(4939,'ucl25'),(4940,'ucl25'),(4941,'ucl25'),(4942,'ucl25'),(4943,'ucl25'),(4944,'ucl25'),(4945,'ucl25'),(4946,'ucl25'),(4947,'ucl25'),(4948,'ucl25'),(4949,'ucl25'),(4950,'ucl25'),(4951,'ucl25'),(4952,'ucl25'),(4953,'ucl25'),(4954,'ucl25'),(4955,'ucl25'),(4956,'ucl25'),(4957,'ucl25'),(4958,'ucl25'),(4959,'ucl25'),(4960,'ucl25'),(4961,'ucl25'),(4962,'ucl25'),(4963,'ucl25'),(4964,'ucl25'),(4965,'ucl25'),(4966,'ucl25'),(4967,'ucl25'),(4968,'ucl25'),(4969,'ucl25'),(4970,'ucl25'),(4971,'ucl25'),(4972,'ucl25'),(4973,'ucl25'),(4974,'ucl25'),(4975,'ucl25'),(4976,'ucl25'),(4977,'ucl25'),(4978,'ucl25'),(4979,'ucl25'),(4980,'ucl25'),(4981,'ucl25'),(4982,'ucl25'),(4983,'ucl25'),(4984,'ucl25'),(4985,'ucl25'),(4986,'ucl25'),(4987,'ucl25'),(4988,'ucl25'),(4989,'ucl25'),(4990,'ucl25'),(4991,'ucl25'),(4992,'ucl25'),(4993,'ucl25'),(4994,'ucl25'),(4995,'ucl25'),(4996,'ucl25'),(4997,'ucl25'),(4998,'ucl25'),(4999,'ucl25'),(5000,'ucl25'),(5001,'ucl25'),(5002,'ucl25'),(5003,'ucl25'),(5004,'ucl25'),(5005,'ucl25'),(5006,'ucl25'),(5007,'ucl25'),(5008,'ucl25'),(5009,'ucl25'),(5010,'ucl25'),(5011,'ucl25'),(5012,'ucl25'),(5013,'ucl25'),(5014,'ucl25'),(5015,'ucl25'),(5016,'ucl25'),(5017,'ucl25'),(5018,'ucl25'),(5019,'ucl25'),(5020,'ucl25'),(5021,'ucl25'),(5022,'ucl25'),(5023,'ucl25'),(5024,'ucl25'),(5025,'ucl25'),(5026,'ucl25'),(5027,'ucl25'),(5028,'ucl25'),(5029,'ucl25'),(5030,'ucl25'),(5031,'ucl25'),(5032,'ucl25'),(5033,'ucl25'),(5034,'ucl25'),(5035,'ucl25'),(5036,'ucl25'),(5037,'ucl25'),(5038,'ucl25'),(5039,'ucl25'),(5040,'ucl25'),(5041,'ucl25'),(5042,'ucl25'),(5043,'ucl25'),(5044,'ucl25'),(5045,'ucl25'),(5046,'ucl25'),(5047,'ucl25'),(5048,'ucl25'),(5049,'ucl25'),(5050,'ucl25'),(5051,'ucl25'),(5052,'ucl25'),(5053,'ucl25'),(5054,'ucl25'),(5055,'ucl25'),(5056,'ucl25'),(5057,'ucl25'),(5058,'ucl25'),(5059,'ucl25'),(5060,'ucl25'),(5061,'ucl25'),(5062,'ucl25'),(5063,'ucl25'),(5064,'ucl25'),(5065,'ucl25'),(5066,'ucl25'),(5067,'ucl25'),(5068,'ucl25'),(5069,'ucl25'),(5070,'ucl25'),(5071,'ucl25'),(5072,'ucl25'),(5073,'ucl25'),(5074,'ucl25'),(5075,'ucl25'),(5076,'ucl25'),(5077,'ucl25'),(5078,'ucl25'),(5079,'ucl25'),(5080,'ucl25'),(5081,'ucl25'),(5082,'ucl25'),(5083,'ucl25'),(5084,'ucl25'),(5085,'ucl25'),(5086,'ucl25'),(5087,'ucl25'),(5088,'ucl25'),(5089,'ucl25'),(5090,'ucl25'),(5091,'ucl25'),(5092,'ucl25'),(5093,'ucl25'),(5094,'ucl25'),(5095,'ucl25'),(5096,'ucl25'),(5097,'ucl25'),(5098,'ucl25'),(5099,'ucl25'),(5100,'ucl25'),(5101,'ucl25'),(5102,'ucl25'),(5103,'ucl25'),(5104,'ucl25'),(5105,'ucl25'),(5106,'ucl25'),(5107,'ucl25'),(5108,'ucl25'),(5109,'ucl25'),(5110,'ucl25'),(5111,'ucl25'),(5112,'ucl25'),(5113,'ucl25'),(5114,'ucl25'),(5115,'ucl25'),(5116,'ucl25'),(5117,'ucl25'),(5118,'ucl25'),(5119,'ucl25'),(5120,'ucl25'),(5121,'ucl25'),(5122,'ucl25'),(5123,'ucl25'),(5124,'ucl25'),(5125,'ucl25'),(5126,'ucl25'),(5127,'ucl25'),(5128,'ucl25'),(5129,'ucl25'),(5130,'ucl25'),(5131,'ucl25'),(5132,'ucl25'),(5133,'ucl25'),(5134,'ucl25'),(5135,'ucl25'),(5136,'ucl25'),(5137,'ucl25'),(5138,'ucl25'),(5139,'ucl25'),(5140,'ucl25'),(5141,'ucl25'),(5142,'ucl25'),(5143,'ucl25'),(5144,'ucl25'),(5145,'ucl25'),(5146,'ucl25'),(5147,'ucl25'),(5148,'ucl25'),(5149,'ucl25'),(5150,'ucl25'),(5151,'ucl25'),(5152,'ucl25'),(5153,'ucl25'),(5154,'ucl25'),(5155,'ucl25'),(5156,'ucl25'),(5157,'ucl25'),(5158,'ucl25'),(5159,'ucl25'),(5160,'ucl25'),(5161,'ucl25'),(5162,'ucl25'),(5163,'ucl25'),(5164,'ucl25'),(5165,'ucl25'),(5166,'ucl25'),(5167,'ucl25'),(5168,'ucl25'),(5169,'ucl25'),(5170,'ucl25'),(5171,'ucl25'),(5172,'ucl25'),(5173,'ucl25'),(5174,'ucl25'),(5175,'ucl25'),(5176,'ucl25'),(5177,'ucl25'),(5178,'ucl25'),(5179,'ucl25'),(5180,'ucl25'),(5181,'ucl25'),(5182,'ucl25'),(5183,'ucl25'),(5184,'ucl25'),(5185,'ucl25'),(5186,'ucl25'),(5187,'ucl25'),(5188,'ucl25'),(5189,'ucl25'),(5190,'ucl25'),(5191,'ucl25'),(5192,'ucl25'),(5193,'ucl25'),(5194,'ucl25'),(5195,'ucl25'),(5196,'ucl25'),(5197,'ucl25'),(5198,'ucl25'),(5199,'ucl25'),(5200,'ucl25'),(5201,'ucl25'),(5202,'ucl25'),(5203,'ucl25'),(5204,'ucl25'),(5205,'ucl25'),(5206,'ucl25'),(5207,'ucl25'),(5208,'ucl25'),(5209,'ucl25'),(5210,'ucl25'),(5211,'ucl25'),(5212,'ucl25'),(5213,'ucl25'),(5214,'ucl25'),(5215,'ucl25'),(5216,'ucl25'),(5217,'ucl25'),(5218,'ucl25'),(5219,'ucl25'),(5220,'ucl25'),(5221,'ucl25'),(5222,'ucl25'),(5223,'ucl25'),(5224,'ucl25'),(5225,'ucl25'),(5226,'ucl25'),(5227,'ucl25'),(5228,'ucl25'),(5229,'ucl25'),(5230,'ucl25'),(5231,'ucl25'),(5232,'ucl25'),(5233,'ucl25'),(5234,'ucl25'),(5235,'ucl25'),(5236,'ucl25'),(5237,'ucl25'),(5238,'ucl25'),(5239,'ucl25'),(5240,'ucl25'),(5241,'ucl25'),(5242,'ucl25'),(5243,'ucl25'),(5244,'ucl25'),(5245,'ucl25'),(5246,'ucl25'),(5247,'ucl25'),(5248,'ucl25'),(5249,'ucl25'),(5250,'ucl25'),(5251,'ucl25'),(5252,'ucl25'),(5253,'ucl25'),(5254,'ucl25'),(5255,'ucl25'),(5256,'ucl25'),(5257,'ucl25'),(5258,'ucl25'),(5259,'ucl25'),(5260,'ucl25'),(5261,'ucl25'),(5262,'ucl25'),(5263,'ucl25'),(5264,'ucl25'),(5265,'ucl25'),(5266,'ucl25'),(5267,'ucl25'),(5268,'ucl25'),(5269,'ucl25'),(5270,'ucl25'),(5271,'ucl25'),(5272,'ucl25'),(5273,'ucl25'),(5274,'ucl25'),(5275,'ucl25'),(5276,'ucl25'),(5277,'ucl25'),(5278,'ucl25'),(5279,'ucl25'),(5280,'ucl25'),(5281,'ucl25'),(5282,'ucl25'),(5283,'ucl25'),(5284,'ucl25')
on conflict (player_id) do update set tier = excluded.tier;

-- ══════════ 202612220005_fco_upgrade_rates.sql ══════════
-- TỈ LỆ ĐẬP THẺ +14 TRỞ LÊN CHỈNH TỪ TRANG QUẢN TRỊ (người dùng 2026-12-22: "Tạo thêm cơ chế điều chỉnh tỉ lệ đập thẻ từ mức +14 trở lên cho bảng admin").
--   · level = cấp ĐẠT ĐƯỢC khi thành công (14 = lượt đập +13 → +14); chance = tỷ lệ tối đa (%) khi đủ 5 vạch, 0–100, tối đa 2 số lẻ.
--   · Không có dòng = theo tỷ lệ gốc của game (UPGRADE_LEVELS → rules.chances). Đồng bộ dữ liệu KHÔNG làm mất tỷ lệ đã chỉnh.
--   · Áp ở fco_inv_check (mọi lượt đập đọc luật qua hàm này) nên KHÔNG sửa fco_inv_upgrade / fco_inv_upgrade_core; 'rate' trả về là tỷ lệ mới.
--     Hệ số riêng từng tài khoản (fco_upgrade_boost) vẫn nhân thêm như cũ.
--   · CÔNG KHAI: game đọc fco_upgrade_rates() để bảng tỷ lệ của người chơi hiện đúng số đang áp dụng.
-- Chạy SAU 202611100013_fco_inventory_server.sql. Chạy lại được, không mất tỷ lệ đã chỉnh.

create table if not exists public.fco_upgrade_rates (
  level integer primary key check (level >= 14),
  chance numeric(5, 2) not null check (chance >= 0 and chance <= 100),
  admin_id uuid,
  updated_at timestamptz not null default now()
);
alter table public.fco_upgrade_rates enable row level security;
revoke all on public.fco_upgrade_rates from public, anon, authenticated;

-- Như 202611100013, thêm phần thay tỷ lệ. rules.chances[i] (đếm từ 0) là tỷ lệ của lượt +i → +(i+1), tức cấp đạt được = i + 1.
create or replace function public.fco_inv_check(p_catalog text) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare c public.fco_inventory; r record;
begin
  select * into c from public.fco_inventory where id = 1;
  if c.version is null then raise exception 'FCO_CATALOG_MISSING' using errcode = 'P0001'; end if;
  if p_catalog is distinct from c.version then raise exception 'FCO_CATALOG_STALE' using errcode = 'P0001'; end if;
  for r in select u.level, u.chance from public.fco_upgrade_rates u loop
    c.rules := jsonb_set(c.rules, array['chances', (r.level - 1)::text], to_jsonb(r.chance), false);
  end loop;
  return c.rules;
end;
$$;
revoke all on function public.fco_inv_check(text) from public, anon, authenticated;

-- Tỷ lệ đang chỉnh khác gốc: {"14": 2.5, ...}; rỗng = theo game.
create or replace function public.fco_upgrade_rates() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_object_agg(u.level::text, u.chance), '{}'::jsonb) from public.fco_upgrade_rates u;
$$;
revoke all on function public.fco_upgrade_rates() from public, anon;
grant execute on function public.fco_upgrade_rates() to authenticated;

-- Admin đọc / đặt. p_rates null = chỉ đọc; {"14": 2.5, "15": null} = đặt +14, trả +15 về tỷ lệ gốc; cấp không nêu thì giữ nguyên.
create or replace function public.fco_admin_upgrade_rates(p_rates jsonb default null) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare admin_id uuid := public.fco_require_admin(); k text; v jsonb; n numeric; max_level integer;
begin
  select (i.rules->>'maxLevel')::integer into max_level from public.fco_inventory i where i.id = 1;
  if p_rates is not null then
    if jsonb_typeof(p_rates) <> 'object' then raise exception 'FCO_BAD_UPGRADE_RATE' using errcode = '22023'; end if;
    for k, v in select e.key, e.value from jsonb_each(p_rates) e loop
      if k !~ '^[0-9]{1,2}$' or k::integer < 14 or k::integer > coalesce(max_level, 0) then raise exception 'FCO_BAD_UPGRADE_RATE' using errcode = '22023'; end if;
      if jsonb_typeof(v) = 'null' then
        delete from public.fco_upgrade_rates u where u.level = k::integer;
      else
        if jsonb_typeof(v) <> 'number' then raise exception 'FCO_BAD_UPGRADE_RATE' using errcode = '22023'; end if;
        n := (v#>>'{}')::numeric;
        if n < 0 or n > 100 or n <> round(n, 2) then raise exception 'FCO_BAD_UPGRADE_RATE' using errcode = '22023'; end if;
        insert into public.fco_upgrade_rates as u (level, chance, admin_id, updated_at) values (k::integer, n, admin_id, now())
        on conflict (level) do update set chance = excluded.chance, admin_id = excluded.admin_id, updated_at = excluded.updated_at
        where u.chance <> excluded.chance;
      end if;
    end loop;
  end if;
  -- base = tỷ lệ gốc trong bộ dữ liệu máy chủ đang dùng; chance null = đang theo gốc.
  return coalesce((select jsonb_agg(jsonb_build_object('level', l, 'base', (i.rules->'chances'->>(l - 1))::numeric, 'chance', u.chance,
      'at', (extract(epoch from u.updated_at) * 1000)::bigint) order by l)
    from public.fco_inventory i cross join lateral generate_series(14, (i.rules->>'maxLevel')::integer) l
    left join public.fco_upgrade_rates u on u.level = l where i.id = 1), '[]'::jsonb);
end;
$$;
revoke all on function public.fco_admin_upgrade_rates(jsonb) from public, anon;
grant execute on function public.fco_admin_upgrade_rates(jsonb) to authenticated;

-- ══════════ 202612220006_fco_upgrade_boost_100.sql ══════════
-- HỆ SỐ ĐẬP THẺ RIÊNG TỪNG TÀI KHOẢN: tối đa 10 → 100 (người dùng 2026-12-22: "tôi muốn +15 đến +16 cũng là 100%").
--   · +15→+16 gốc 1% nên cần ×100 mới đủ 100%. Xác suất thật vẫn chặn ở 100% trong fco_inv_upgrade, hàm đó không đổi.
--   · Không đổi hệ số của tài khoản nào: admin tự đặt lại ở Quản trị → Tài khoản → Hạng tài khoản.
-- Chạy SAU 202611180018_fco_upgrade_boost.sql. Chạy lại được.

alter table public.fco_upgrade_boost drop constraint if exists fco_upgrade_boost_factor_check;
alter table public.fco_upgrade_boost add constraint fco_upgrade_boost_factor_check check (factor >= 0 and factor <= 100 and factor <> 1);

-- Như 202611180018, chỉ đổi giới hạn trên.
create or replace function public.fco_admin_upgrade_boost(p_user uuid, p_factor numeric default null, p_note text default '') returns jsonb
language plpgsql security definer set search_path = '' as $$
declare admin_id uuid := public.fco_require_admin(); row public.fco_upgrade_boost;
begin
  if p_user is null or not exists (select 1 from auth.users where id = p_user) then raise exception 'FCO_USER_NOT_FOUND' using errcode = 'P0001'; end if;
  if p_factor is not null then
    if p_factor < 0 or p_factor > 100 then raise exception 'FCO_BAD_AMOUNT' using errcode = '22023'; end if;
    if round(p_factor, 3) = 1 then
      delete from public.fco_upgrade_boost where user_id = p_user;
    else
      insert into public.fco_upgrade_boost as b (user_id, factor, note, admin_id, updated_at)
      values (p_user, round(p_factor, 3), left(trim(coalesce(p_note, '')), 200), admin_id, now())
      on conflict (user_id) do update set factor = excluded.factor, note = excluded.note, admin_id = excluded.admin_id, updated_at = now();
    end if;
  end if;
  select * into row from public.fco_upgrade_boost where user_id = p_user;
  return jsonb_build_object('factor', coalesce(row.factor, 1), 'note', coalesce(row.note, ''),
    'at', case when row.user_id is null then null else (extract(epoch from row.updated_at) * 1000)::bigint end);
end;
$$;
revoke all on function public.fco_admin_upgrade_boost(uuid, numeric, text) from public, anon;
grant execute on function public.fco_admin_upgrade_boost(uuid, numeric, text) to authenticated;

-- ══════════ 202612220007_fco_season_fac.sql ══════════
-- Mùa FAC (FOOTBALL ASSOCIATION CHAMPIONS, mã FC Online 852, người dùng 2026-12-22): 191 thẻ id 5285–5475 (scripts/data/fac.csv, scripts/import-fac.py;
-- dữ liệu fifaaddict.com). BXH Đập thẻ cần mùa của từng thẻ trên máy chủ (fco_player_tiers). Hệ thống bán như mùa thường (không thêm fco_mkt_no_system).
-- Sau khi chạy: Quản trị FC → Đồng bộ dữ liệu (cầu thủ, giá, nhóm giá, gói FAC (ALL)). Chạy lại được.

insert into public.fco_player_tiers (player_id, tier) values
  (5285,'fac'),(5286,'fac'),(5287,'fac'),(5288,'fac'),(5289,'fac'),(5290,'fac'),(5291,'fac'),(5292,'fac'),(5293,'fac'),(5294,'fac'),(5295,'fac'),(5296,'fac'),(5297,'fac'),(5298,'fac'),(5299,'fac'),(5300,'fac'),(5301,'fac'),(5302,'fac'),(5303,'fac'),(5304,'fac'),(5305,'fac'),(5306,'fac'),(5307,'fac'),(5308,'fac'),(5309,'fac'),(5310,'fac'),(5311,'fac'),(5312,'fac'),(5313,'fac'),(5314,'fac'),(5315,'fac'),(5316,'fac'),(5317,'fac'),(5318,'fac'),(5319,'fac'),(5320,'fac'),(5321,'fac'),(5322,'fac'),(5323,'fac'),(5324,'fac'),(5325,'fac'),(5326,'fac'),(5327,'fac'),(5328,'fac'),(5329,'fac'),(5330,'fac'),(5331,'fac'),(5332,'fac'),(5333,'fac'),(5334,'fac'),(5335,'fac'),(5336,'fac'),(5337,'fac'),(5338,'fac'),(5339,'fac'),(5340,'fac'),(5341,'fac'),(5342,'fac'),(5343,'fac'),(5344,'fac'),(5345,'fac'),(5346,'fac'),(5347,'fac'),(5348,'fac'),(5349,'fac'),(5350,'fac'),(5351,'fac'),(5352,'fac'),(5353,'fac'),(5354,'fac'),(5355,'fac'),(5356,'fac'),(5357,'fac'),(5358,'fac'),(5359,'fac'),(5360,'fac'),(5361,'fac'),(5362,'fac'),(5363,'fac'),(5364,'fac'),(5365,'fac'),(5366,'fac'),(5367,'fac'),(5368,'fac'),(5369,'fac'),(5370,'fac'),(5371,'fac'),(5372,'fac'),(5373,'fac'),(5374,'fac'),(5375,'fac'),(5376,'fac'),(5377,'fac'),(5378,'fac'),(5379,'fac'),(5380,'fac'),(5381,'fac'),(5382,'fac'),(5383,'fac'),(5384,'fac'),(5385,'fac'),(5386,'fac'),(5387,'fac'),(5388,'fac'),(5389,'fac'),(5390,'fac'),(5391,'fac'),(5392,'fac'),(5393,'fac'),(5394,'fac'),(5395,'fac'),(5396,'fac'),(5397,'fac'),(5398,'fac'),(5399,'fac'),(5400,'fac'),(5401,'fac'),(5402,'fac'),(5403,'fac'),(5404,'fac'),(5405,'fac'),(5406,'fac'),(5407,'fac'),(5408,'fac'),(5409,'fac'),(5410,'fac'),(5411,'fac'),(5412,'fac'),(5413,'fac'),(5414,'fac'),(5415,'fac'),(5416,'fac'),(5417,'fac'),(5418,'fac'),(5419,'fac'),(5420,'fac'),(5421,'fac'),(5422,'fac'),(5423,'fac'),(5424,'fac'),(5425,'fac'),(5426,'fac'),(5427,'fac'),(5428,'fac'),(5429,'fac'),(5430,'fac'),(5431,'fac'),(5432,'fac'),(5433,'fac'),(5434,'fac'),(5435,'fac'),(5436,'fac'),(5437,'fac'),(5438,'fac'),(5439,'fac'),(5440,'fac'),(5441,'fac'),(5442,'fac'),(5443,'fac'),(5444,'fac'),(5445,'fac'),(5446,'fac'),(5447,'fac'),(5448,'fac'),(5449,'fac'),(5450,'fac'),(5451,'fac'),(5452,'fac'),(5453,'fac'),(5454,'fac'),(5455,'fac'),(5456,'fac'),(5457,'fac'),(5458,'fac'),(5459,'fac'),(5460,'fac'),(5461,'fac'),(5462,'fac'),(5463,'fac'),(5464,'fac'),(5465,'fac'),(5466,'fac'),(5467,'fac'),(5468,'fac'),(5469,'fac'),(5470,'fac'),(5471,'fac'),(5472,'fac'),(5473,'fac'),(5474,'fac'),(5475,'fac')
on conflict (player_id) do update set tier = excluded.tier;

-- ══════════ 202612220008_fco_gold_14.sql ══════════
-- Thẻ +14 trở lên có thêm 1 ô CSA vàng tự chọn, mọi mùa (người dùng 2026-12-22: "Cầu thủ đạt +14 trở lên cũng sẽ được thêm 1 chỉ số ẩn vàng").
-- Ô "14" như ô "11": đổi miễn phí, GK chỉ chọn CSA của GK, không trùng CSA gốc / ô khác; thẻ tụt dưới +14 thì mất CSA ô này.
-- fco_gold_card: viết lại bản 202612150005_fco_gold_pxr.sql, thêm ô "14"; các ô cũ giữ nguyên.
-- fco_inv_gold: vá danh sách ô nhận được, thêm '14'. GLXH (fco_ranked_play) gửi mọi ô đang có trong thẻ nên không phải sửa.
-- Chạy sau 202612150005_fco_gold_pxr.sql. Chạy lại được. Không cần Đồng bộ dữ liệu.

create or replace function public.fco_gold_card(p_card jsonb) returns jsonb language plpgsql stable set search_path = '' as $$
declare lv integer := coalesce((p_card->>'level')::integer, 0); season text; pos text; g jsonb := '{}'::jsonb; v text; k text;
  gk_traits constant text[] := array['57', '60', '68'];
  all_traits constant text[] := array['50', '51', '52', '53', '54', '55', '56', '57', '59', '60', '62', '63', '64', '65', '66', '67', '68'];
begin
  if jsonb_typeof(p_card->'gold') <> 'object' then return p_card - 'gold'; end if;
  select cp.season, cp.pos into season, pos from public.fco_cat_players cp where cp.id = (p_card->>'playerId')::integer;
  -- Xét ô cấp cao trước: CSA trùng với ô cao hơn thì bỏ ô thấp.
  foreach k in array array['14', '11', '10', '7', '5'] loop
    v := p_card->'gold'->>k;
    if v is null or not (v = any(all_traits)) or (pos = 'GK') <> (v = any(gk_traits)) then continue; end if;
    if k = '14' and lv < 14 then continue; end if;
    if k = '11' and lv < 11 then continue; end if;
    if k = '10' and (lv < 10 or coalesce(season, '') not in ('PXR')) then continue; end if;
    if k = '7' and (lv < 7 or coalesce(season, '') not in ('ICON TM', 'INFINITE PRIME', 'PRIME', 'EL', 'NARUTO', 'MY', 'DB', '26TY', 'PXR')) then continue; end if;
    if k = '5' and (lv < 5 or coalesce(season, '') not in ('EL', 'MY', 'DB', 'PXR')) then continue; end if;
    if exists (select 1 from jsonb_each_text(g) e where e.value = v) then continue; end if;
    g := g || jsonb_build_object(k, v);
  end loop;
  return case when g = '{}'::jsonb then p_card - 'gold' else jsonb_set(p_card, '{gold}', g) end;
end;
$$;

do $$
declare def text;
begin
  def := pg_get_functiondef('public.fco_inv_gold(text, text, text)'::regprocedure);
  if position('p_slot not in (''5'', ''7'', ''10'', ''11'', ''14'')' in def) = 0 then
    if position('p_slot not in (''5'', ''7'', ''10'', ''11'')' in def) = 0 then raise exception 'fco_inv_gold: không tìm thấy danh sách ô để vá'; end if;
    execute replace(def, 'p_slot not in (''5'', ''7'', ''10'', ''11'')', 'p_slot not in (''5'', ''7'', ''10'', ''11'', ''14'')');
  end if;
end;
$$;

-- ══════════ 202612220009_fco_season_ty26n.sql ══════════
-- Mùa 26TY-N (26 TOTY NOMINEE, mã FC Online 855, người dùng 2026-12-22): 77 thẻ id 5476–5552 (scripts/data/ty26n.csv, scripts/import-ty26n.py;
-- dữ liệu fifaaddict.com). BXH Đập thẻ cần mùa của từng thẻ trên máy chủ (fco_player_tiers). Hệ thống bán như mùa thường (không thêm fco_mkt_no_system).
-- Sau khi chạy: Quản trị FC → Đồng bộ dữ liệu (cầu thủ, giá, nhóm giá, gói 26TY-N (ALL)). Chạy lại được.

insert into public.fco_player_tiers (player_id, tier) values
  (5476,'ty26n'),(5477,'ty26n'),(5478,'ty26n'),(5479,'ty26n'),(5480,'ty26n'),(5481,'ty26n'),(5482,'ty26n'),(5483,'ty26n'),(5484,'ty26n'),(5485,'ty26n'),(5486,'ty26n'),(5487,'ty26n'),(5488,'ty26n'),(5489,'ty26n'),(5490,'ty26n'),(5491,'ty26n'),(5492,'ty26n'),(5493,'ty26n'),(5494,'ty26n'),(5495,'ty26n'),(5496,'ty26n'),(5497,'ty26n'),(5498,'ty26n'),(5499,'ty26n'),(5500,'ty26n'),(5501,'ty26n'),(5502,'ty26n'),(5503,'ty26n'),(5504,'ty26n'),(5505,'ty26n'),(5506,'ty26n'),(5507,'ty26n'),(5508,'ty26n'),(5509,'ty26n'),(5510,'ty26n'),(5511,'ty26n'),(5512,'ty26n'),(5513,'ty26n'),(5514,'ty26n'),(5515,'ty26n'),(5516,'ty26n'),(5517,'ty26n'),(5518,'ty26n'),(5519,'ty26n'),(5520,'ty26n'),(5521,'ty26n'),(5522,'ty26n'),(5523,'ty26n'),(5524,'ty26n'),(5525,'ty26n'),(5526,'ty26n'),(5527,'ty26n'),(5528,'ty26n'),(5529,'ty26n'),(5530,'ty26n'),(5531,'ty26n'),(5532,'ty26n'),(5533,'ty26n'),(5534,'ty26n'),(5535,'ty26n'),(5536,'ty26n'),(5537,'ty26n'),(5538,'ty26n'),(5539,'ty26n'),(5540,'ty26n'),(5541,'ty26n'),(5542,'ty26n'),(5543,'ty26n'),(5544,'ty26n'),(5545,'ty26n'),(5546,'ty26n'),(5547,'ty26n'),(5548,'ty26n'),(5549,'ty26n'),(5550,'ty26n'),(5551,'ty26n'),(5552,'ty26n')
on conflict (player_id) do update set tier = excluded.tier;

-- ══════════ 202612230001_fco_mkt_sys_buy_old_price.sql ══════════
do $$ begin
  if to_regclass('public.fco_bp_rescales') is null then
    raise exception 'Chưa chạy 202612220002_fco_bp_div32.sql (chia BP cho 32). Chạy file đó trước.';
  end if;
end $$;

create table if not exists public.fco_mkt_sys_buy (player_id integer primary key, prices bigint[] not null);
alter table public.fco_mkt_sys_buy enable row level security;
revoke all on public.fco_mkt_sys_buy from public, anon, authenticated;

-- (Bỏ phần ghi bảng giá: máy chủ đã có bảng thang ÷100 từ 202612240015 / 0024.)

-- Như 202612090005_fco_market_tax_at_claim.sql, thêm trần giá trước khi nâng OVR.
create or replace function public.fco_mkt_system_take(r public.fco_mkt_orders) returns void language plpgsql volatile security definer set search_path = '' as $$
declare
  ref bigint := public.fco_inv_price(r.player_id, r.level);
  old bigint := (select b.prices[r.level] from public.fco_mkt_sys_buy b where b.player_id = r.player_id);
  at bigint := least(r.price, case when ref > 0 then ref end, case when old > 0 then old end);
  due boolean := r.tax is null;
  fee bigint := case when r.tax is null then 0 else floor(at * r.tax / 100)::bigint end;
begin
  update public.fco_mkt_orders set status = 'system', closed_at = now(), fill_price = at where id = r.id and status = 'open';
  if not found then return; end if;
  insert into public.fco_mkt_deliveries (user_id, bp, kind, order_id, title, detail, tax_due) values (r.user_id, at - fee, 'sell', r.id,
    'Nhận BP · ' || public.fco_mkt_label(r.player_id, r.level), 'Hệ thống mua ngay · Giá '
      || public.fco_inv_money(at) || ' BP' || case when at < r.price then case when at = old then ' (giá trước khi nâng OVR; treo ' else ' (giá tham chiếu; treo ' end || public.fco_inv_money(r.price) || ' BP)' else '' end
      || case when due then '' else ' · Phí ' || public.fco_inv_num(r.tax) || '%: ' || public.fco_inv_money(fee) || ' BP · +' || public.fco_inv_money(at - fee) || ' BP' end, due);
end;
$$;
revoke all on function public.fco_mkt_system_take(public.fco_mkt_orders) from public, anon, authenticated;

-- Dòng lịch sử lúc bán không còn ghi "đúng giá bán" (giá thật xem ở Lịch sử chuyển nhượng). Vá tại chỗ, giữ mọi bản vá cũ của fco_mkt_sell.
do $$ declare def text := pg_get_functiondef('public.fco_mkt_sell(text, jsonb, integer)'::regprocedure); begin
  if position(' thẻ đúng giá bán' in def) > 0 then execute replace(def, ' thẻ đúng giá bán', ' thẻ'); end if;
end $$;

-- ══════════ 202612230002_fco_mkt_hold_sell.sql ══════════
do $$ begin
  if to_regclass('public.fco_mkt_sys_buy') is null then raise exception 'Chưa chạy 202612230001_fco_mkt_sys_buy_old_price.sql. Chạy file đó trước.'; end if;
end $$;

alter table public.fco_mkt_orders add column if not exists hold boolean not null default false;
-- fco_mkt_settle chạy mỗi lượt mua / bán: chỉ mục riêng để không phải đọc qua các lệnh đang treo.
-- (Bỏ chỉ mục fco_mkt_orders_due_system: treo bán không còn dùng, dựng trên bảng lệnh rất lớn.)

create or replace function public.fco_mkt_settle() returns void language plpgsql volatile security definer set search_path = '' as $$
declare r public.fco_mkt_orders; mr jsonb := public.fco_mkt_rules();
begin
  for r in select * from public.fco_mkt_orders where status = 'open' and side = 'sell' and not hold
      and created_at <= now() - make_interval(secs => (mr->>'systemAfterSec')::integer) order by created_at limit 300 for update skip locked loop
    perform public.fco_mkt_system_take(r);
  end loop;
end;
$$;
revoke all on function public.fco_mkt_settle() from public, anon, authenticated;

-- Vá fco_mkt_sell tại chỗ, giữ mọi bản vá cũ (acc phụ, thuế lúc nhận BP, phiếu).
do $$
declare def text; before text; p text[];
begin
  def := pg_get_functiondef('public.fco_mkt_sell(text, jsonb, integer)'::regprocedure);
  if position('202612230002' in def) > 0 then raise notice 'fco_mkt_sell đã sửa từ trước, bỏ qua'; return; end if;
  foreach p slice 1 in array array[
    ['took integer := 0;', 'took integer := 0; hung integer := 0; /* 202612230002: treo bán */'],
    ['else perform public.fco_mkt_system_take(o); took := took + 1; end if;',
     'elsif item->>''hang'' = ''true'' and exists (select 1 from public.fco_mkt_sys_buy sb where sb.player_id = o.player_id) then
      if public.fco_is_sub(uid) then raise exception ''FCO_SUB_MARKET'' using errcode = ''P0001''; end if;
      update public.fco_mkt_orders set hold = true where id = o.id; hung := hung + 1;
    else perform public.fco_mkt_system_take(o); took := took + 1; end if;'],
    ['|| case when took > 0 then', '|| case when hung > 0 then '' · Treo bán '' || hung || '' thẻ, chờ người mua'' else '''' end || case when took > 0 then'],
    ['''system'', took,', '''system'', took, ''hung'', hung,']
  ] loop
    before := def; def := replace(def, p[1], p[2]);
    if def = before then raise exception 'fco_mkt_sell đang chạy khác bản mong đợi (không thấy "%"), không sửa được', p[1]; end if;
  end loop;
  execute def;
end $$;

-- Gắn lại bước soát giá (202612240014) và hoàn lệnh mua mỗi kỳ giá (202612240025) vì fco_mkt_settle vừa được viết lại.
do $$
declare def text; fixed text;
begin
  def := pg_get_functiondef('public.fco_mkt_settle()'::regprocedure);
  if position('fco_mkt_price_check' in def) = 0 then
    fixed := regexp_replace(def, '(\mbegin\M)(\s+for\s+r\s+in)', '\1 perform public.fco_mkt_price_check();  /* 202612240014 */\2');
    if fixed = def then raise exception 'fco_mkt_settle đang chạy khác bản mong đợi, không vá được'; end if;
    execute fixed;
  end if;
end $$;
do $$
declare def text := pg_get_functiondef('public.fco_mkt_settle()'::regprocedure); fixed text;
begin
  if position('fco_mkt_expire_buys' in def) > 0 then return; end if;
  fixed := regexp_replace(def, '(\mbegin\M)', '\1 perform public.fco_mkt_expire_buys();  /* 202612240025 */');
  if fixed = def then raise exception 'fco_mkt_settle đang chạy khác bản mong đợi, chưa đổi gì'; end if;
  execute fixed;
end $$;

-- ══════════ 202612230003_fco_mkt_old_cards_system_only.sql ══════════
do $$ begin
  if to_regclass('public.fco_mkt_sys_buy') is null then raise exception 'Chưa chạy 202612230001_fco_mkt_sys_buy_old_price.sql. Chạy file đó trước.'; end if;
end $$;

create table if not exists public.fco_mkt_old_cut_at (id integer primary key check (id = 1), at_ms bigint not null);
alter table public.fco_mkt_old_cut_at enable row level security;
revoke all on public.fco_mkt_old_cut_at from public, anon, authenticated;
insert into public.fco_mkt_old_cut_at (id, at_ms) select 1, case when coalesce((select p.ovrs[1] from public.fco_cat_players p where p.id = 4684), 0) >= 120   -- OVR mới đã đồng bộ từ trước
    then least(public.fco_now_ms(), coalesce((select (extract(epoch from i.synced_at) * 1000)::bigint from public.fco_inventory i where i.id = 1), public.fco_now_ms()))
    else public.fco_now_ms() end
  on conflict (id) do nothing;

-- Game đọc mốc để hiện đúng giá ở cửa sổ Bán.
create or replace function public.fco_mkt_old_cut() returns bigint language sql stable security definer set search_path = '' as $$
  select at_ms from public.fco_mkt_old_cut_at where id = 1
$$;
revoke all on function public.fco_mkt_old_cut() from public, anon;
grant execute on function public.fco_mkt_old_cut() to authenticated;

create or replace function public.fco_mkt_old_card(p_card jsonb) returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce((p_card->>'received')::numeric, 0) < (select at_ms from public.fco_mkt_old_cut_at where id = 1)
    and exists (select 1 from public.fco_mkt_sys_buy b where b.player_id = (p_card->>'playerId')::integer)
$$;
revoke all on function public.fco_mkt_old_card(jsonb) from public, anon, authenticated;

-- Như 202612230001, trần giá cũ chỉ áp cho thẻ cũ.
create or replace function public.fco_mkt_system_take(r public.fco_mkt_orders) returns void language plpgsql volatile security definer set search_path = '' as $$
declare
  ref bigint := public.fco_inv_price(r.player_id, r.level);
  old bigint := case when public.fco_mkt_old_card(r.card) then (select b.prices[r.level] from public.fco_mkt_sys_buy b where b.player_id = r.player_id) end;
  at bigint := least(r.price, case when ref > 0 then ref end, case when old > 0 then old end);
  due boolean := r.tax is null;
  fee bigint := case when r.tax is null then 0 else floor(at * r.tax / 100)::bigint end;
begin
  update public.fco_mkt_orders set status = 'system', closed_at = now(), fill_price = at where id = r.id and status = 'open';
  if not found then return; end if;
  insert into public.fco_mkt_deliveries (user_id, bp, kind, order_id, title, detail, tax_due) values (r.user_id, at - fee, 'sell', r.id,
    'Nhận BP · ' || public.fco_mkt_label(r.player_id, r.level), 'Hệ thống mua ngay · Giá '
      || public.fco_inv_money(at) || ' BP' || case when at = old then ' (giá trước khi nâng OVR)' when at < r.price then ' (giá tham chiếu; treo ' || public.fco_inv_money(r.price) || ' BP)' else '' end
      || case when due then '' else ' · Phí ' || public.fco_inv_num(r.tax) || '%: ' || public.fco_inv_money(fee) || ' BP · +' || public.fco_inv_money(at - fee) || ' BP' end, due);
end;
$$;
revoke all on function public.fco_mkt_system_take(public.fco_mkt_orders) from public, anon, authenticated;

-- Vá fco_mkt_sell tại chỗ: thẻ cũ không tìm lệnh đặt mua của người chơi; tắt nhánh treo bán nếu 202612230002 đã chạy.
do $$
declare def text := pg_get_functiondef('public.fco_mkt_sell(text, jsonb, integer)'::regprocedure); before text := def;
begin
  if position('fco_mkt_old_card' in def) > 0 then raise notice 'fco_mkt_sell đã sửa từ trước, bỏ qua'; return; end if;
  def := replace(def, 'and price >= asked and user_id <> uid', 'and price >= asked and not public.fco_mkt_old_card(o.card) and user_id <> uid');
  if def = before then raise exception 'fco_mkt_sell đang chạy khác bản mong đợi (không thấy dòng tìm lệnh mua), không sửa được'; end if;
  def := replace(def, 'elsif item->>''hang'' = ''true'' and exists', 'elsif false and exists');
  execute def;
end $$;

-- Thẻ đang treo bán (chỉ có khi đã chạy 202612230002): huỷ lệnh, trả thẻ qua mục chờ nhận.
do $$ begin
  if exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'fco_mkt_orders' and column_name = 'hold') then
    execute $q$
      with x as (update public.fco_mkt_orders set status = 'cancelled', closed_at = now(), hold = false
                 where status = 'open' and side = 'sell' and hold returning id, user_id, player_id, level, card)
      insert into public.fco_mkt_deliveries (user_id, card, bp, kind, order_id, title, detail)
      select user_id, card, 0, 'refund', id, 'Trả thẻ treo bán · ' || public.fco_mkt_label(player_id, level), 'Mùa vừa nâng OVR không còn treo bán' from x $q$;
  end if;
end $$;

-- ══════════ 202612230004_fco_imperial.sql ══════════
-- Kiểm tra trước (thêm 2026-12-23 sau lỗi "column w.luxury_at does not exist" khi chạy trên máy chủ chưa có 202612100028): liệt kê MỌI migration
-- còn thiếu trong một thông báo rồi dừng, không đổi gì. Chạy các file được nêu theo thứ tự tên, sau đó chạy lại file này.
do $pre$
declare missing text := '';
  col record;
begin
  for col in select * from (values
      ('royal_at', '202611240003_fco_royal.sql'), ('supreme_at', '202612100017_fco_supreme.sql'),
      ('premium_at', '202612100028_fco_premium_luxury_topup.sql'), ('luxury_at', '202612100028_fco_premium_luxury_topup.sql')) v(name, file) loop
    if not exists (select 1 from information_schema.columns c where c.table_schema = 'public' and c.table_name = 'fco_wallets' and c.column_name = col.name) then
      missing := missing || E'\n  · thiếu cột fco_wallets.' || col.name || ' → ' || col.file;
    end if;
  end loop;
  if to_regprocedure('public.fco_topup_fc_total(uuid)') is null or to_regprocedure('public.fco_royal_effect(text)') is null then missing := missing || E'\n  · thiếu hàm Royal → 202611240003_fco_royal.sql'; end if;
  if to_regprocedure('public.fco_supreme_effect(text)') is null then missing := missing || E'\n  · thiếu hàm fco_supreme_effect → 202612100017_fco_supreme.sql'; end if;
  if to_regprocedure('public.fco_luxury_effect(text)') is null then missing := missing || E'\n  · thiếu hàm fco_luxury_effect → 202611120011_fco_luxury.sql'; end if;
  if to_regprocedure('public.fco_live_post(uuid, text, text, interval)') is null then missing := missing || E'\n  · thiếu hàm fco_live_post → 202611120008_fco_live_feed.sql'; end if;
  if to_regprocedure('public.fco_inv_tax(uuid, jsonb)') is null then missing := missing || E'\n  · thiếu hàm fco_inv_tax → 202611100013_fco_inventory_server.sql'; end if;
  if missing <> '' then
    raise exception E'Máy chủ này chưa đủ migration để thêm hạng Imperial:%\nChạy các file trên theo thứ tự tên rồi chạy lại 202612230004_fco_imperial.sql.', missing;
  end if;
end
$pre$;

alter table public.fco_wallets add column if not exists imperial_at timestamptz;

-- Mốc nạp lên Imperial (FC gốc đã nạp).
create or replace function public.fco_imperial_topup_fc() returns bigint language sql immutable set search_path = '' as $$ select 500000::bigint $$;

-- Mỗi dòng sổ cái 'admin' (nạp / thu hồi): đạt mốc thì đặt imperial_at (giữ lúc đạt lần đầu), tụt dưới mốc thì bỏ. Đạt lần đầu: đăng tin LIVE
-- (lỗi đăng tin không được làm hỏng lệnh nạp).
create or replace function public.fco_imperial_ledger_sync() returns trigger language plpgsql security definer set search_path = '' as $$
declare total bigint := public.fco_topup_fc_total(new.user_id); n integer;
begin
  update public.fco_wallets set imperial_at = case when total >= public.fco_imperial_topup_fc() then coalesce(imperial_at, now()) end
   where user_id = new.user_id and (imperial_at is null) = (total >= public.fco_imperial_topup_fc());
  get diagnostics n = row_count;
  if n > 0 and total >= public.fco_imperial_topup_fc() then
    begin
      perform public.fco_live_post(new.user_id, 'imperial', '👑 Chúc mừng HLV ' || public.fco_public_name(new.user_id) || ' đạt hạng IMPERIAL – đặc quyền cao nhất của TFC VIP!', interval '7 days');
    exception when others then null;
    end;
  end if;
  return null;
end;
$$;
drop trigger if exists fco_imperial_ledger_sync on public.fco_fc_ledger;
create trigger fco_imperial_ledger_sync after insert on public.fco_fc_ledger
  for each row when (new.reason = 'admin') execute function public.fco_imperial_ledger_sync();

-- Tài khoản đã nạp đủ từ trước: lên Imperial ngay (không đăng tin LIVE cho đợt này).
update public.fco_wallets w set imperial_at = now()
 where w.imperial_at is null and public.fco_topup_fc_total(w.user_id) >= public.fco_imperial_topup_fc();

-- Loại tài khoản đang có hiệu lực (bản 202612140001 + Imperial): admin > Imperial > Supreme > Royal > Luxury > Premium > Classic.
create or replace function public.fco_account_tier(p_uid uuid) returns text language sql stable security definer set search_path = '' as $$
  select case when exists (select 1 from public.fco_admins a where a.user_id = p_uid) then 'imperial'
    else coalesce((select case when w.imperial_at is not null then 'imperial'
                               when w.supreme_at is not null then 'supreme'
                               when w.royal_at is not null then 'royal'
                               when w.luxury_at is not null
                                 or (w.account_tier = 'luxury' and (w.account_tier_until is null or w.account_tier_until > now())) then 'luxury'
                               when w.premium_at is not null
                                 or (w.account_tier = 'premium' and (w.account_tier_until is null or w.account_tier_until > now())) then 'premium'
                               else 'classic' end
                   from public.fco_wallets w where w.user_id = p_uid), 'classic') end
$$;
revoke all on function public.fco_account_tier(uuid) from public, anon, authenticated;

-- Thuế bán: thêm nhánh Imperial (giảm 95%) vào ĐÚNG bản fco_inv_tax đang chạy (không chép lại thân hàm: bản trên máy chủ có thể khác repo).
do $do$
declare def text;
begin
  def := pg_get_functiondef('public.fco_inv_tax(uuid, jsonb)'::regprocedure);
  if position('''imperial''' in def) = 0 then
    if position('when ''supreme'' then' in def) = 0 then
      raise exception 'fco_inv_tax chưa có nhánh Supreme: chạy 202612100017_fco_supreme.sql trước';
    end if;
    execute replace(def, 'when ''supreme'' then',
      'when ''imperial'' then (p_rules->>''marketFee'')::double precision * (100 - 95) / 100' || E'\n    when ''supreme'' then');
  end if;
end
$do$;

-- Mọi hàm đang chạy còn liệt kê "… 'royal', 'supreme')" (vd. vé vạn năng Tạo thẻ fco_mycard_universal): thêm 'imperial' để Imperial không mất quyền của Supreme.
do $do$
declare f record;
begin
  for f in select p.oid, p.proname from pg_proc p join pg_namespace s on s.oid = p.pronamespace
            where s.nspname = 'public' and p.prokind = 'f' and p.prosrc like '%''royal'', ''supreme'')%' and p.prosrc not like '%''imperial''%' loop
    execute replace(pg_get_functiondef(f.oid), '''royal'', ''supreme'')', '''royal'', ''supreme'', ''imperial'')');
    raise notice 'Đã thêm imperial vào %', f.proname;
  end loop;
end
$do$;

-- Hiệu ứng: thêm 4 hiệu ứng Imperial vào ràng buộc.
do $do$
declare c text;
begin
  for c in select conname from pg_constraint where conrelid = 'public.fco_wallets'::regclass and contype = 'c' and pg_get_constraintdef(oid) ~ 'name_effect' loop
    execute format('alter table public.fco_wallets drop constraint %I', c);
  end loop;
end
$do$;
alter table public.fco_wallets add constraint fco_wallets_name_effect_check check (name_effect in ('gold', 'fire', 'ice', 'neon', 'galaxy', 'diamond', 'aurora', 'phoenix', 'royal', 'prism',
  'emperor', 'nebula', 'thunder', 'sakura', 'obsidian', 'celestial', 'seraph', 'astral', 'inferno', 'abyss', 'kimlong', 'xichlong', 'thanhlong', 'tulong'));

create or replace function public.fco_imperial_effect(p_effect text) returns boolean language sql immutable set search_path = '' as $$
  select p_effect in ('kimlong', 'xichlong', 'thanhlong', 'tulong')
$$;

-- Hiệu ứng đang hiện: Imperial hiện mọi hiệu ứng; Supreme mọi hiệu ứng trừ Imperial; Royal trừ Imperial + Supreme; Luxury hiệu ứng Premium + Luxury; Premium chỉ Premium.
create or replace function public.fco_name_effect(p_uid uuid) returns text language sql stable security definer set search_path = '' as $$
  select case public.fco_account_tier(w.user_id)
    when 'imperial' then w.name_effect
    when 'supreme' then case when not public.fco_imperial_effect(w.name_effect) then w.name_effect end
    when 'royal' then case when not public.fco_imperial_effect(w.name_effect) and not public.fco_supreme_effect(w.name_effect) then w.name_effect end
    when 'luxury' then case when not public.fco_imperial_effect(w.name_effect) and not public.fco_supreme_effect(w.name_effect) and not public.fco_royal_effect(w.name_effect) then w.name_effect end
    when 'premium' then case when not public.fco_imperial_effect(w.name_effect) and not public.fco_supreme_effect(w.name_effect) and not public.fco_royal_effect(w.name_effect)
                              and not public.fco_luxury_effect(w.name_effect) then w.name_effect end
  end from public.fco_wallets w where w.user_id = p_uid
$$;

create or replace function public.fco_set_name_effect(p_effect text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare uid uuid := public.fco_require_user(); tier text;
begin
  perform public.fco_wallet_lock(uid);
  tier := public.fco_account_tier(uid);
  if p_effect is not null then
    if tier = 'classic' then raise exception 'FCO_PREMIUM_ONLY' using errcode = 'P0001'; end if;
    if p_effect not in ('gold', 'fire', 'ice', 'neon', 'galaxy', 'diamond', 'aurora', 'phoenix', 'royal', 'prism', 'emperor', 'nebula', 'thunder', 'sakura', 'obsidian', 'celestial',
                        'seraph', 'astral', 'inferno', 'abyss', 'kimlong', 'xichlong', 'thanhlong', 'tulong')
      then raise exception 'FCO_BAD_EFFECT' using errcode = '22023'; end if;
    if public.fco_imperial_effect(p_effect) and tier <> 'imperial' then raise exception 'FCO_IMPERIAL_ONLY' using errcode = 'P0001'; end if;
    if public.fco_supreme_effect(p_effect) and tier not in ('supreme', 'imperial') then raise exception 'FCO_SUPREME_ONLY' using errcode = 'P0001'; end if;
    if public.fco_royal_effect(p_effect) and tier not in ('royal', 'supreme', 'imperial') then raise exception 'FCO_ROYAL_ONLY' using errcode = 'P0001'; end if;
    if public.fco_luxury_effect(p_effect) and tier not in ('luxury', 'royal', 'supreme', 'imperial') then raise exception 'FCO_LUXURY_ONLY' using errcode = 'P0001'; end if;
  end if;
  update public.fco_wallets set name_effect = p_effect, updated_at = now() where user_id = uid;
  return public.fco_wallet_json(uid);
end;
$$;

-- Tên công khai của các HLV Imperial (đã nạp đủ mốc; không tính admin) — game gắn vương miện cạnh tên ở BXH, bảng đua, xem đội hình.
-- Bỏ tên bị che (…***) vì có thể trùng với người khác.
create or replace function public.fco_imperial_names() returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(s.n order by s.n), '[]'::jsonb)
    from (select public.fco_public_name(w.user_id) as n from public.fco_wallets w where w.imperial_at is not null) s
   where s.n is not null and s.n not like '%***'
$$;

-- ===== Bảo vệ nâng cấp bằng BP: 20 lượt / ngày, Imperial 30 =====
create table if not exists public.fco_protect_daily (
  user_id uuid not null references auth.users(id) on delete cascade,
  day date not null,
  used integer not null default 0 check (used >= 0),
  primary key (user_id, day)
);
alter table public.fco_protect_daily enable row level security;
revoke all on public.fco_protect_daily from public, anon, authenticated;

create or replace function public.fco_protect_day() returns date language sql stable set search_path = '' as $$ select (now() at time zone 'Asia/Ho_Chi_Minh')::date $$;
-- Mức chung và phần thêm của Imperial; fco_protect_limit_for(uid) = số lượt mỗi ngày của tài khoản đó.
create or replace function public.fco_protect_limit() returns integer language sql immutable set search_path = '' as $$ select 20 $$;
create or replace function public.fco_protect_imperial_bonus() returns integer language sql immutable set search_path = '' as $$ select 10 $$;
create or replace function public.fco_protect_limit_for(p_uid uuid) returns integer language sql stable security definer set search_path = '' as $$
  select public.fco_protect_limit() + case when public.fco_account_tier(p_uid) = 'imperial' then public.fco_protect_imperial_bonus() else 0 end
$$;

-- Như 202612210003: KHÔNG sửa thân hàm đập đang chạy. Chưa có fco_inv_upgrade_core (giới hạn đã gỡ bằng 202612220001) thì đổi tên bản đang chạy
-- thành core; đã có (0003 hoặc 202612220004) thì giữ nguyên core, chỉ thay hàm bọc.
do $$
begin
  if to_regprocedure('public.fco_inv_upgrade_core(text, text, text[], integer)') is null then
    if to_regprocedure('public.fco_inv_upgrade(text, text, text[], integer)') is null then
      raise exception 'Máy chủ chưa có fco_inv_upgrade: chạy 202611100013_fco_inventory_server.sql trước.';
    end if;
    alter function public.fco_inv_upgrade(text, text, text[], integer) rename to fco_inv_upgrade_core;
    raise notice 'Đã đổi tên fco_inv_upgrade → fco_inv_upgrade_core';
  else
    raise notice 'fco_inv_upgrade_core đã có từ trước, chỉ tạo lại hàm bọc';
  end if;
end $$;
revoke all on function public.fco_inv_upgrade_core(text, text, text[], integer) from public, anon, authenticated;

-- 1 lượt = 1 lần đập có p_protect > 0, dù thành công hay thất bại; đập lỗi thì lượt huỷ theo (cùng giao dịch).
create or replace function public.fco_inv_upgrade(p_catalog text, p_target text, p_materials text[], p_protect integer default 0) returns jsonb
language plpgsql volatile security definer set search_path = '' as $$
declare uid uuid := public.fco_require_user(); n integer; cap integer; res jsonb;
begin
  if coalesce(p_protect, 0) > 0 then
    cap := public.fco_protect_limit_for(uid);
    insert into public.fco_protect_daily as d (user_id, day, used) values (uid, public.fco_protect_day(), 1)
    on conflict (user_id, day) do update set used = d.used + 1 where d.used < cap
    returning used into n;
    if n is null then raise exception 'FCO_PROTECT_DAILY_LIMIT' using errcode = 'P0001'; end if;
  end if;
  res := public.fco_inv_upgrade_core(p_catalog, p_target, p_materials, p_protect);
  return case when n is null then res else res || jsonb_build_object('protectUsed', n, 'protectLimit', cap) end;
end;
$$;
revoke all on function public.fco_inv_upgrade(text, text, text[], integer) from public, anon;
grant execute on function public.fco_inv_upgrade(text, text, text[], integer) to authenticated;

create or replace function public.fco_protect_today() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare uid uuid := public.fco_require_user();
begin
  return jsonb_build_object(
    'used', coalesce((select d.used from public.fco_protect_daily d where d.user_id = uid and d.day = public.fco_protect_day()), 0),
    'limit', public.fco_protect_limit_for(uid), 'bonus', public.fco_protect_limit_for(uid) - public.fco_protect_limit());
end;
$$;
revoke all on function public.fco_protect_today() from public, anon;
grant execute on function public.fco_protect_today() to authenticated;

revoke all on function public.fco_imperial_topup_fc() from public, anon, authenticated;
revoke all on function public.fco_imperial_ledger_sync() from public, anon, authenticated;
revoke all on function public.fco_imperial_effect(text) from public, anon, authenticated;
revoke all on function public.fco_protect_day() from public, anon, authenticated;
revoke all on function public.fco_protect_limit() from public, anon, authenticated;
revoke all on function public.fco_protect_imperial_bonus() from public, anon, authenticated;
revoke all on function public.fco_protect_limit_for(uuid) from public, anon, authenticated;
revoke all on function public.fco_imperial_names() from public, anon;
grant execute on function public.fco_imperial_names() to authenticated;

-- ══════════ 202612230005_fco_protect_limit_10.sql ══════════
-- Bảo vệ nâng cấp bằng BP: mức gốc 10 lượt / ngày (người dùng 2026-12-23: "Mỗi ngày người chơi chỉ có 10 lượt bảo vệ bằng bp gốc mỗi ngày").
--   → mọi tài khoản 10 lượt / ngày, hạng Imperial 10 + 10 = 20 lượt (fco_protect_imperial_bonus giữ nguyên 10).
-- 202612230004_fco_imperial.sql đặt mức gốc 20 (theo yêu cầu cũ 2026-12-21); file này chỉ hạ mức gốc, không đụng tới hàm đập, bộ đếm hay hạng.
--
-- CHẠY SAU 202612230004_fco_imperial.sql. Nếu sau này chạy lại 202612230004 thì chạy lại file này (file kia đặt lại mức gốc 20).
-- Chạy lại nhiều lần được. Không cần "Đồng bộ dữ liệu". Lượt đã dùng hôm nay vẫn giữ: ai đã dùng từ 10 lượt trở lên thì hết lượt tới 0h (giờ Việt Nam).

do $$
begin
  if to_regprocedure('public.fco_protect_limit_for(uuid)') is null then
    raise exception 'Chưa chạy 202612230004_fco_imperial.sql: chạy file đó trước rồi mới chạy file này.';
  end if;
end $$;

create or replace function public.fco_protect_limit() returns integer language sql immutable set search_path = '' as $$ select 10 $$;
revoke all on function public.fco_protect_limit() from public, anon, authenticated;


-- Kết quả (chỉ đọc): mức gốc, mức thêm của Imperial, tổng lượt của Imperial.

-- ══════════ 202612230006_fco_protect_tier_bonus.sql ══════════
do $$
begin
  if to_regprocedure('public.fco_protect_limit_for(uuid)') is null or to_regprocedure('public.fco_protect_today()') is null then
    raise exception 'Chưa chạy 202612230004_fco_imperial.sql: chạy file đó trước rồi mới chạy file này.';
  end if;
end $$;

-- Mức gốc của mọi tài khoản.
create or replace function public.fco_protect_limit() returns integer language sql immutable set search_path = '' as $$ select 10 $$;

-- Phần thêm theo hạng đang có hiệu lực (hạng lạ / Classic: 0).
create or replace function public.fco_protect_tier_bonus(p_tier text) returns integer language sql immutable set search_path = '' as $$
  select case p_tier when 'premium' then 10 when 'luxury' then 20 when 'royal' then 30 when 'supreme' then 40 when 'imperial' then 60 else 0 end
$$;
-- Giữ hàm cũ của 202612230004 cho khớp con số mới (không còn nơi nào gọi).
create or replace function public.fco_protect_imperial_bonus() returns integer language sql immutable set search_path = '' as $$ select public.fco_protect_tier_bonus('imperial') $$;

create or replace function public.fco_protect_limit_for(p_uid uuid) returns integer language sql stable security definer set search_path = '' as $$
  select public.fco_protect_limit() + public.fco_protect_tier_bonus(public.fco_account_tier(p_uid))
$$;

revoke all on function public.fco_protect_limit() from public, anon, authenticated;
revoke all on function public.fco_protect_tier_bonus(text) from public, anon, authenticated;
revoke all on function public.fco_protect_imperial_bonus() from public, anon, authenticated;
revoke all on function public.fco_protect_limit_for(uuid) from public, anon, authenticated;

-- ══════════ 202612230008_fco_upgrade_leap.sql ══════════
-- Số cấp được cộng cho một lượt đập đã thành công ở cấp p_level: 2 với xác suất 5% khi p_level ≤ 5, còn lại 1.
create or replace function public.fco_upgrade_leap(p_level integer) returns integer
language sql volatile set search_path = '' as $$
  select case when p_level between 1 and 5 and random() < .05 then 2 else 1 end;
$$;
revoke all on function public.fco_upgrade_leap(integer) from public, anon, authenticated;

do $$
declare
  fn regprocedure := coalesce(to_regprocedure('public.fco_inv_upgrade_core(text, text, text[], integer)'),
                              to_regprocedure('public.fco_inv_upgrade(text, text, text[], integer)'));
  def text; pat text := 'case\s+when\s+success\s+then\s+t_level\s*\+\s*1\s+when\s+shielded';
begin
  if fn is null then raise exception 'Máy chủ chưa có hàm đập thẻ: chạy 202611100013_fco_inventory_server.sql trước.'; end if;
  def := pg_get_functiondef(fn);
  if position('fco_upgrade_leap' in def) > 0 then raise notice '% đã có nhảy bậc, bỏ qua', fn; return; end if;
  if def !~ pat then raise exception 'Hàm % khác bản mong đợi (không thấy "case when success then t_level + 1 when shielded") — chưa thêm nhảy bậc.', fn; end if;
  execute regexp_replace(def, pat, 'case when success then t_level + public.fco_upgrade_leap(t_level) /* 202612230008: nhảy bậc */ when shielded');
  raise notice 'Đã thêm nhảy bậc vào %', fn;
end $$;

-- ══════════ 202612230009_fco_upgrade_leap_clone.sql ══════════
-- Số cấp cộng cho một lượt đập đã thành công ở cấp p_level; p_clone = trong phôi có thẻ cùng mã cầu thủ với thẻ chính.
create or replace function public.fco_upgrade_leap(p_level integer, p_clone boolean) returns integer
language sql volatile set search_path = '' as $$
  select case when coalesce(p_clone, false) and p_level between 1 and 5 and random() < .05 then 2 else 1 end;
$$;
revoke all on function public.fco_upgrade_leap(integer, boolean) from public, anon, authenticated;

do $$
declare
  fn regprocedure := coalesce(to_regprocedure('public.fco_inv_upgrade_core(text, text, text[], integer)'),
                              to_regprocedure('public.fco_inv_upgrade(text, text, text[], integer)'));
  def text;
  pat text := 'case\s+when\s+success\s+then\s+t_level\s*\+\s*(1|public\.fco_upgrade_leap\(t_level\)(\s*/\*[^/]*\*/)?)\s+when\s+shielded';
begin
  if fn is null then raise exception 'Máy chủ chưa có hàm đập thẻ: chạy 202611100013_fco_inventory_server.sql trước.'; end if;
  def := pg_get_functiondef(fn);
  if position('202612230009' in def) > 0 then raise notice '% đã có điều kiện phôi cùng cầu thủ, bỏ qua', fn; return; end if;
  if def !~ pat then raise exception 'Hàm % khác bản mong đợi (không thấy dòng tính cấp mới khi thành công) — chưa đổi luật nhảy bậc.', fn; end if;
  -- Biểu thức mới dùng các biến sẵn có của hàm: d (kho đã khoá), p_materials, t_player, và public.fco_inv_card.
  if def !~ '\mt_player\M' or def !~ 'public\.fco_inv_card\(d,' then
    raise exception 'Hàm % khác bản mong đợi (thiếu biến t_player / d) — chưa đổi luật nhảy bậc.', fn;
  end if;
  execute regexp_replace(def, pat,
    'case when success then t_level + public.fco_upgrade_leap(t_level, exists (select 1 from unnest(p_materials) leap_m '
    || 'where (public.fco_inv_card(d, leap_m)->>''playerId'')::integer = t_player)) /* 202612230009: nhảy bậc cần phôi cùng cầu thủ */ when shielded');
  raise notice 'Đã đặt luật nhảy bậc (cần phôi cùng cầu thủ) vào %', fn;
end $$;

-- Bản một tham số của 202612230008 không còn ai gọi.
drop function if exists public.fco_upgrade_leap(integer);

-- ══════════ 202612230010_fco_ranked_real_stats.sql ══════════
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

-- ══════════ 202612230011_fco_season_bluelock.sql ══════════
-- Mùa BLUE LOCK (mùa độc quyền TFC VIP, người dùng 2026-12-23: ảnh gói + danh sách 102 cầu thủ, "chỉ tối đa mức +1 là 139"):
-- 102 thẻ id 5553–5654 (scripts/data/bluelock.csv, scripts/import-bluelock-cards.py; thẻ dựng từ khung thẻ 3D Break Limit + chân dung cầu thủ).
-- 1) BXH Đập thẻ cần mùa của từng thẻ trên máy chủ (fco_player_tiers).
-- 2) Hệ thống KHÔNG BÁN thẻ BLUE LOCK ở bất kỳ cấp nào, như MY / DB / PXR (fco_mkt_no_system); người chơi vẫn treo bán / đặt mua với nhau
--    và bán cho hệ thống như mọi thẻ. Thêm cầu thủ BLUE LOCK mới thì nâng last_id bằng migration MỚI.
-- 3) SỐ THỨ TỰ SỞ HỮU #n như EL / MY / PXR (fco_serial_players): fco_inv_new_card cấp số cho thẻ mới mở; mùa mới nên không có thẻ cũ cần đánh số bù.
-- 4) Ô CSA vàng tự chọn +5 / +7 như MY / DB (cùng ô +11, +14 chung mọi thẻ): vá fco_gold_card (bản 202612220008_fco_gold_14.sql) thêm mùa 'BL'
--    vào danh sách mùa của ô "7" và ô "5". Ô +10 vẫn chỉ PXR. Mùa thẻ lấy từ fco_cat_players.season ('BL', có sau khi Đồng bộ dữ liệu).
-- Sau khi chạy: Quản trị FC → Đồng bộ dữ liệu (cầu thủ, giá, nhóm giá, gói BL (ALL)).
-- Chạy sau 202612220008_fco_gold_14.sql. Chạy lại được.

insert into public.fco_player_tiers (player_id, tier) values
  (5553,'bluelock'), (5554,'bluelock'), (5555,'bluelock'), (5556,'bluelock'), (5557,'bluelock'), (5558,'bluelock'), (5559,'bluelock'), (5560,'bluelock'), (5561,'bluelock'), (5562,'bluelock'),
  (5563,'bluelock'), (5564,'bluelock'), (5565,'bluelock'), (5566,'bluelock'), (5567,'bluelock'), (5568,'bluelock'), (5569,'bluelock'), (5570,'bluelock'), (5571,'bluelock'), (5572,'bluelock'),
  (5573,'bluelock'), (5574,'bluelock'), (5575,'bluelock'), (5576,'bluelock'), (5577,'bluelock'), (5578,'bluelock'), (5579,'bluelock'), (5580,'bluelock'), (5581,'bluelock'), (5582,'bluelock'),
  (5583,'bluelock'), (5584,'bluelock'), (5585,'bluelock'), (5586,'bluelock'), (5587,'bluelock'), (5588,'bluelock'), (5589,'bluelock'), (5590,'bluelock'), (5591,'bluelock'), (5592,'bluelock'),
  (5593,'bluelock'), (5594,'bluelock'), (5595,'bluelock'), (5596,'bluelock'), (5597,'bluelock'), (5598,'bluelock'), (5599,'bluelock'), (5600,'bluelock'), (5601,'bluelock'), (5602,'bluelock'),
  (5603,'bluelock'), (5604,'bluelock'), (5605,'bluelock'), (5606,'bluelock'), (5607,'bluelock'), (5608,'bluelock'), (5609,'bluelock'), (5610,'bluelock'), (5611,'bluelock'), (5612,'bluelock'),
  (5613,'bluelock'), (5614,'bluelock'), (5615,'bluelock'), (5616,'bluelock'), (5617,'bluelock'), (5618,'bluelock'), (5619,'bluelock'), (5620,'bluelock'), (5621,'bluelock'), (5622,'bluelock'),
  (5623,'bluelock'), (5624,'bluelock'), (5625,'bluelock'), (5626,'bluelock'), (5627,'bluelock'), (5628,'bluelock'), (5629,'bluelock'), (5630,'bluelock'), (5631,'bluelock'), (5632,'bluelock'),
  (5633,'bluelock'), (5634,'bluelock'), (5635,'bluelock'), (5636,'bluelock'), (5637,'bluelock'), (5638,'bluelock'), (5639,'bluelock'), (5640,'bluelock'), (5641,'bluelock'), (5642,'bluelock'),
  (5643,'bluelock'), (5644,'bluelock'), (5645,'bluelock'), (5646,'bluelock'), (5647,'bluelock'), (5648,'bluelock'), (5649,'bluelock'), (5650,'bluelock'), (5651,'bluelock'), (5652,'bluelock'),
  (5653,'bluelock'), (5654,'bluelock')
on conflict (player_id) do update set tier = excluded.tier;

insert into public.fco_mkt_no_system (label, first_id, last_id) values ('BL', 5553, 5654)
  on conflict (label) do update set first_id = excluded.first_id, last_id = excluded.last_id;

insert into public.fco_serial_players (player_id) select g from generate_series(5553, 5654) g on conflict do nothing;

do $$
declare def text; s7 constant text := '''MY'', ''DB'', ''26TY'', ''PXR'')'; s5 constant text := '(''EL'', ''MY'', ''DB'', ''PXR'')';
begin
  def := pg_get_functiondef('public.fco_gold_card(jsonb)'::regprocedure);
  if position('''BL''' in def) = 0 then
    if position(s7 in def) = 0 or position(s5 in def) = 0 then raise exception 'fco_gold_card: không tìm thấy danh sách mùa của ô +7 / +5 để vá'; end if;
    def := replace(def, s7, '''MY'', ''DB'', ''26TY'', ''PXR'', ''BL'')');
    def := replace(def, s5, '(''EL'', ''MY'', ''DB'', ''PXR'', ''BL'')');
    execute def;
  end if;
end;
$$;

-- ══════════ 202612240010_fco_custom_protect_fee.sql ══════════
-- Giá dùng để tính phí bảo vệ. Thẻ riêng chưa có giá tham chiếu → null (hàm đập báo FCO_NO_PRICE), không rơi về giá 0.
create or replace function public.fco_protect_price(p_rules jsonb, p_player integer, p_level integer) returns bigint
language plpgsql stable security definer set search_path = '' as $$
begin
  if exists (select 1 from public.fco_custom_cards c where c.player_id = p_player) or coalesce(p_rules->'protectPrices' ? p_player::text, false) then
    return nullif((p_rules->'protectPrices'->(p_player::text)->>(p_level - 1))::bigint, 0);
  end if;
  return public.fco_inv_price(p_player, p_level);
end;
$$;
revoke all on function public.fco_protect_price(jsonb, integer, integer) from public, anon, authenticated;

do $$
declare
  fn regprocedure := coalesce(to_regprocedure('public.fco_inv_upgrade_core(text, text, text[], integer)'),
                              to_regprocedure('public.fco_inv_upgrade(text, text, text[], integer)'));
  def text;
  pat text := 'price\s*:=\s*public\.fco_inv_price\(\s*t_player\s*,\s*t_level\s*\)\s*;';
begin
  if fn is null then raise exception 'Máy chủ chưa có hàm đập thẻ: chạy 202611100013_fco_inventory_server.sql trước.'; end if;
  if to_regclass('public.fco_custom_cards') is null then raise exception 'Máy chủ chưa có bảng thẻ riêng: chạy 202612100023_fco_custom_card_nani.sql trước.'; end if;
  def := pg_get_functiondef(fn);
  if position('202612240010' in def) > 0 then raise notice '% đã thu phí bảo vệ thẻ riêng, bỏ qua', fn; return; end if;
  if (select count(*) from regexp_matches(def, pat, 'g')) <> 1 or def !~ '\mrules\M' or position('FCO_NO_PRICE' in def) = 0 then
    raise exception 'Hàm % khác bản mong đợi (không thấy đúng một dòng tính giá bảo vệ) — chưa đổi gì.', fn;
  end if;
  execute regexp_replace(def, pat, 'price := public.fco_protect_price(rules, t_player, t_level); /* 202612240010: thẻ riêng trả phí theo giá tham chiếu */');
  raise notice 'Đã thu phí bảo vệ thẻ riêng ở %', fn;
end $$;

-- ══════════ 202612240021_fco_custom_min_bar.sql ══════════
do $$
declare
  fn regprocedure := coalesce(to_regprocedure('public.fco_inv_upgrade_core(text, text, text[], integer)'),
                              to_regprocedure('public.fco_inv_upgrade(text, text, text[], integer)'));
  def text;
  pat text := '(\menergy\s*:=\s*floor\(least\(100, total\) \* 10 \+ 0\.5\) / 10;)';
begin
  if fn is null then raise exception 'Máy chủ chưa có hàm đập thẻ: chạy 202611100013_fco_inventory_server.sql trước.'; end if;
  if to_regclass('public.fco_custom_cards') is null then raise exception 'Máy chủ chưa có bảng thẻ riêng: chạy 202612100023_fco_custom_card_nani.sql trước.'; end if;
  def := pg_get_functiondef(fn);
  if position('202612240021' in def) > 0 then raise notice '% đã có mức tối thiểu 1 vạch, bỏ qua', fn; return; end if;
  if (select count(*) from regexp_matches(def, pat, 'g')) <> 1 or def !~ '\mt_player\M' then
    raise exception 'Hàm % khác bản mong đợi (không thấy đúng một dòng tính năng lượng) — chưa đổi gì.', fn;
  end if;
  execute regexp_replace(def, pat, E'\\1\n  /* 202612240021: thẻ riêng cần ít nhất 1 vạch */\n'
    || E'  if energy < 20 and exists (select 1 from public.fco_custom_cards c where c.player_id = t_player) then raise exception ''FCO_MIN_BARS'' using errcode = ''P0001''; end if;');
  raise notice 'Đã thêm mức tối thiểu 1 vạch cho thẻ riêng ở %', fn;
end $$;

notify pgrst, 'reload schema';
commit;

-- Kiểm tra (chỉ đọc). bao_ve_moi_ngay = 10 · nhay_bac / hoan_lenh_mua / soat_gia / chan_ban_bl = true · gia_the_cu_bale = 1995150 (thang ÷100) · moc_the_cu = giờ VN.
select public.fco_protect_limit() as bao_ve_moi_ngay,
  position('202612230009' in pg_get_functiondef('public.fco_inv_upgrade_core(text, text, text[], integer)'::regprocedure)) > 0 as nhay_bac,
  position('fco_mkt_expire_buys' in pg_get_functiondef('public.fco_mkt_settle()'::regprocedure)) > 0 as hoan_lenh_mua,
  position('fco_mkt_price_check' in pg_get_functiondef('public.fco_mkt_settle()'::regprocedure)) > 0 as soat_gia,
  public.fco_mkt_no_system(5553) and public.fco_mkt_no_system(5654) as chan_ban_bl,
  (select prices[1] from public.fco_mkt_sys_buy where player_id = 4684) as gia_the_cu_bale,
  to_char(to_timestamp(public.fco_mkt_old_cut() / 1000.0) at time zone 'Asia/Ho_Chi_Minh', 'HH24:MI DD/MM/YYYY') as moc_the_cu;
