begin;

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

commit;

-- Kiểm tra sau khi chạy: ra 4.
select public.fco_pk_cup_rules()->>'minHumans' as so_nguoi_that_toi_thieu;
