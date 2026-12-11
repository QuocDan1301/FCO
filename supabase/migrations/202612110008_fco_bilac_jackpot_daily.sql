begin;

-- Bi Lắc: giới hạn trúng Jackpot như Cờ tỷ phú (người dùng 2026-12-11: "Giới hạn 1 lần/ngày như Cờ tỷ phú"; luật CTP ở 202611240002_fco_jackpot_player_daily.sql):
--   · Giải Đặc Biệt: mỗi người tối đa 1 lần / ngày (ngày giờ VN, đặt lại 00:00).
--   · Giải Phụ: tối đa 2 lần / 24 giờ (như Mini Prize Cờ tỷ phú).
--   · Hết lượt trúng loại nào mà bóng ra đúng loại đó (3 Special / 2 Special) thì máy chủ ĐÁ LẠI cả 3 bóng (như Cờ tỷ phú lắc lại),
--     nên lượt đó ra hàng khác (có thể vẫn ra Giải Phụ nếu Giải Phụ còn lượt). Cơ hội Giải Đặc Biệt thêm khi quỹ ≥ 10.000 FC chỉ khi còn lượt.
--   · Áp cả trong 1 lần chơi 10 / 50 lượt (trúng ở lượt trước thì các lượt sau bị chặn). Tỉ lệ bóng, số tiền, quỹ chung, bot không đổi.
--   · Cột ví mới bilac_jp_at (lần trúng Giải Đặc Biệt gần nhất), bilac_mini_at / bilac_mini_prev (2 lần trúng Giải Phụ gần nhất).
--   fco_bilac_play chép từ bản đang chạy 202611100013_fco_inventory_server.sql, chỉ thêm phần giới hạn. Chạy SAU 202612110007. Chạy lại được.

alter table public.fco_wallets add column if not exists bilac_jp_at timestamptz;
alter table public.fco_wallets add column if not exists bilac_mini_at timestamptz;
alter table public.fco_wallets add column if not exists bilac_mini_prev timestamptz;

create or replace function public.fco_bilac_play(p_count integer, p_mode text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := public.fco_require_user(); w public.fco_wallets; j public.fco_jackpot;
  price integer; balls text[]; top text; top_n integer; row_id text; row_points integer; row_rewards jsonb; row_weights integer[]; reward jsonb;
  plays jsonb := '[]'; fc_won bigint := 0; gained bigint := 0; share bigint; amount bigint; jp_kind text; granted jsonb;
  now_ms bigint := (extract(epoch from now()) * 1000)::bigint; mini_done boolean;
  jp_at timestamptz; mini_at timestamptz; mini_prev timestamptz; sp_ok boolean; mini_ok boolean; sc integer;
begin
  if p_mode = 'fc' then
    price := case p_count when 1 then 20 when 10 then 190 when 50 then 900 end;
    if price is null then raise exception 'FCO_BAD_COUNT' using errcode = '22023'; end if;
  elsif p_mode = 'free' then
    if p_count is distinct from 1 then raise exception 'FCO_BAD_COUNT' using errcode = '22023'; end if;
    price := 0;
  else raise exception 'FCO_BAD_MODE' using errcode = '22023'; end if;
  w := public.fco_wallet_lock(uid);
  jp_at := w.bilac_jp_at; mini_at := w.bilac_mini_at; mini_prev := w.bilac_mini_prev;
  if p_mode = 'free' then
    if w.bilac_free_day is not distinct from public.fco_today() then raise exception 'FCO_NO_FREE_PLAYS' using errcode = 'P0001'; end if;
    update public.fco_wallets set bilac_free_day = public.fco_today() where user_id = uid;
  else
    perform public.fco_apply_fc(uid, -price, 'bilac', jsonb_build_object('count', p_count));
  end if;
  j := public.fco_jackpot_tick();
  mini_done := public.fco_jackpot_mini_done(j.feed);
  for i in 0 .. p_count - 1 loop
    share := floor(price / p_count) + case when i < price % p_count then 1 else 0 end;
    j.pot := j.pot + share;
    -- 202612110008: còn lượt trúng hôm nay không (Giải Đặc Biệt 1 lần / ngày giờ VN, Giải Phụ 2 lần / 24 giờ).
    sp_ok := jp_at is null or (jp_at at time zone 'Asia/Ho_Chi_Minh')::date < public.fco_today();
    mini_ok := mini_prev is null or mini_prev <= now() - interval '24 hours';
    loop
      balls := array[public.fco_bilac_roll(), public.fco_bilac_roll(), public.fco_bilac_roll()];
      -- x3 (trừ Special) chỉ giữ: CLB 2 %, BP 6 %, Thẻ 13 %, FC 10 %: còn lại lăn lại quả thứ 3 tới khi khác ô → thành hàng x2.
      if balls[1] = balls[2] and balls[2] = balls[3] and balls[1] <> 'special' and random() >= (case balls[1] when 'club' then 0.02 when 'bp' then 0.06 when 'card' then 0.13 else 0.1 end) then
        loop balls[3] := public.fco_bilac_roll(); exit when balls[3] <> balls[1]; end loop;
      end if;
      -- Quỹ từ 10.000 FC: thêm cơ hội ra Special x3 (Giải Đặc Biệt), tăng theo áp lực quỹ như bot — chỉ khi hôm nay còn lượt.
      if sp_ok and j.pot >= 10000 and not (balls[1] = 'special' and balls[2] = 'special' and balls[3] = 'special')
         and random() < least(.0025, .0002 * public.fco_jackpot_pressure(j.pot)) then
        balls := array['special', 'special', 'special'];
      end if;
      sc := (balls[1] = 'special')::int + (balls[2] = 'special')::int + (balls[3] = 'special')::int;
      exit when sc < 2 or (sc = 3 and sp_ok) or (sc = 2 and mini_ok);   -- hết lượt trúng loại này → đá lại
    end loop;
    select b, count(*) into top, top_n from unnest(balls) b group by b order by count(*) desc, min(array_position(balls, b)) limit 1;
    select r.id, r.points, r.rewards, r.weights into row_id, row_points, row_rewards, row_weights from public.fco_bilac_rows r
      where (top_n = 3 and r.kind = 'triple' and r.symbol = top) or (top_n = 2 and r.kind = 'pair' and r.symbol = top) or (top_n = 1 and r.kind = 'mixed');
    reward := row_rewards -> public.fco_bilac_pick(jsonb_array_length(row_rewards), row_weights);
    if reward ? 'jackpot' then
      jp_kind := reward->>'jackpot';
      if jp_kind = 'special' then
        -- Vòng này chưa ai trúng Giải Phụ: Giải Phụ nổ trước (bot), người chơi nhận phần quỹ còn lại.
        if not mini_done then
          amount := floor(j.pot / 10); j.pot := j.pot - amount;
          j.feed := public.fco_jackpot_push(j.feed, jsonb_build_object('name', public.fco_bot_name(), 'amount', amount, 'kind', 'mini', 'time', now_ms - 1));
        end if;
        amount := j.pot; j.pot := 2000; mini_done := false;
        jp_at := now();
      else
        amount := floor(j.pot / 10); j.pot := j.pot - amount; mini_done := true;
        mini_prev := mini_at; mini_at := now();
      end if;
      reward := jsonb_build_object('fc', amount, 'jackpot', jp_kind);
      j.feed := public.fco_jackpot_push(j.feed, jsonb_build_object('name', public.fco_public_name(uid), 'uid', uid, 'amount', amount, 'kind', jp_kind, 'time', now_ms));
    end if;
    if reward ? 'fc' then fc_won := fc_won + (reward->>'fc')::bigint; end if;
    gained := gained + row_points;
    plays := plays || jsonb_build_object('balls', to_jsonb(balls), 'row', row_id, 'points', row_points, 'reward', reward);
  end loop;
  update public.fco_jackpot set pot = j.pot, feed = j.feed where id = 1;
  update public.fco_wallets set bilac_points = bilac_points + gained, bilac_jp_at = jp_at, bilac_mini_at = mini_at, bilac_mini_prev = mini_prev where user_id = uid;
  if fc_won > 0 then perform public.fco_apply_fc(uid, fc_won, 'bilac_win', jsonb_build_object('count', p_count)); end if;
  -- Máy chủ giữ kho: cộng BP / gói vào bản lưu ngay (game bản cũ tự cộng khi save = null).
  granted := public.fco_inv_grant(uid, (select jsonb_agg(p->'reward') from jsonb_array_elements(plays) p), 'event',
    'Bi Lắc · ' || p_count || ' lượt' || case when p_mode = 'free' then ' miễn phí' else '' end,
    public.fco_inv_reward_text((select jsonb_agg(p->'reward') from jsonb_array_elements(plays) p)) || ' · +' || gained || ' điểm' || case when price > 0 then ' · −' || public.fco_inv_money(price) || ' FC' else '' end);
  return jsonb_build_object('plays', plays, 'paid', price, 'points', gained, 'jackpot', public.fco_jackpot_view(j, uid), 'wallet', public.fco_wallet_json(uid), 'save', granted);
end;
$$;
-- Quyền như 202612110002_fco_bilac_reopen.sql (Bi Lắc đang mở).
revoke all on function public.fco_bilac_play(integer, text) from public, anon;
grant execute on function public.fco_bilac_play(integer, text) to authenticated;

commit;