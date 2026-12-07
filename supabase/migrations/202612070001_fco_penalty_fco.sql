-- Penalty kiểu FC Online (người dùng 2026-12-07): thanh lực, chạy đà đổi hướng, 3 kiểu sút (thường / cứa lòng / panenka), vòng sai số theo lực
-- + chỉ số, thủ môn bước ngang trên vạch vôi + 8 trạng thái đổ người với hitbox. THAY cơ chế cũ ở cả đấu máy lẫn đối kháng + xem trực tiếp.
-- Máy chủ vẫn quyết kết quả (chống gian lận BXH): game chỉ gửi thao tác, máy chủ tung sai số / thủ môn máy / người sút máy rồi phân xử
-- bằng các hàm fco_pk_* — bản SQL GIỐNG HỆT src/penaltyEngine.ts (TUNING, HITBOXES; tests/penalty-engine.test.ts +
-- supabase/tests/fco-penalty-fco.pglite.mjs so khớp). Đổi hằng số ở một bên phải sửa cả bên kia.
--   · Đấu máy, vai SÚT: fco_penalty_kick(kiểu, lực, hướng đã khoá) — gọi ở mốc khoá hướng (progress 0,75). Thủ môn máy đoán đúng phía
--     45% (+1% mỗi bàn trong chuỗi, tối đa 60%), chỉ số Đổ người / Phản xạ tăng theo chuỗi.
--   · Đấu máy, vai BẮT: fco_penalty_keep_start() — máy chủ chọn sẵn cú sút của máy (giữ kín ở fco_penalty_runs.pending) TRƯỚC khi người chơi
--     đổ người; fco_penalty_save(vị trí, hướng đổ, thời điểm) mới lộ cú sút và phân xử.
--   · Đối kháng: lựa chọn mỗi quả đổi định dạng — người sút {kind, power, x}, thủ môn {pos, dive, dt}; quả đã đá lưu shot kèm điểm rơi
--     (fx, fy) + kết quả chi tiết (res). 'o' vẫn là goal / save / miss để tính tỉ số như cũ. Áp lực: quả thứ 4, 5 của người sút + luân lưu.
--   · Hàm cũ fco_penalty_shoot / fco_penalty_keep và lựa chọn đối kháng kiểu cũ báo FCO_PENALTY_UPDATE (tab chạy bản game cũ).
-- Chuỗi, kỷ lục, BXH, nhiệm vụ (trigger trên fco_penalty_runs.streak) giữ nguyên.
-- Cần: 202611110005_fco_penalty.sql, 202611120013_fco_penalty_keeper.sql, 202611240009_fco_pvp_alternate.sql, 202612020003_fco_security_layers.sql.
begin;

do $$
begin
  if to_regclass('public.fco_penalty_runs') is null or to_regclass('public.fco_pvp_matches') is null
     or to_regprocedure('public.fco_pvp_shooter(bigint, integer)') is null or to_regprocedure('public.fco_pvp_touch(bigint, uuid)') is null then
    raise exception 'Thiếu bảng / hàm Penalty cũ: hãy chạy các migration Penalty + đối kháng trước (202611110005 … 202611290002).';
  end if;
end $$;

alter table public.fco_penalty_runs add column if not exists pending jsonb;

-- ===================== Bộ máy (khớp src/penaltyEngine.ts) =====================
-- Điểm ngắm: thường y = lực × 1,18; cứa lòng × 1,02; panenka 0,45 + lực × 0,35 và x × 0,3. Hướng ±1 → x ±0,86 (AIM_REACH).
create or replace function public.fco_pk_target(p_kind text, p_power double precision, p_x double precision)
returns double precision[] language sql immutable set search_path = '' as $$
  select case p_kind
    when 'finesse' then array[greatest(-1, least(1, p_x)) * .86, greatest(0, least(1, p_power)) * 1.02]
    when 'panenka' then array[greatest(-1, least(1, p_x)) * .86 * .3, .45 + greatest(0, least(1, p_power)) * .35]
    else array[greatest(-1, least(1, p_x)) * .86, greatest(0, least(1, p_power)) * 1.18] end::double precision[]
$$;

-- Bán kính vòng sai số: lực 0,6–0,8 tối ưu; chỉ số Sút phạt; áp lực × bản lĩnh; cứa lòng −30%.
create or replace function public.fco_pk_error_radius(p_kind text, p_power double precision, p_pen double precision, p_comp double precision, p_pressure boolean)
returns double precision language sql immutable set search_path = '' as $$
  select .14
    * (case when p < .6 then 1 + (.6 - p) * .6 when p > .8 then 1 + power((p - .8) / .2, 2) * 2.2 else 1 end)
    * (1.45 - .9 * greatest(1, least(130, p_pen)) / 130)
    * (case when p_pressure then 1 + .6 * greatest(0, 110 - greatest(1, least(130, p_comp))) / 110 else 1 end)
    * (case when p_kind = 'finesse' then .7 else 1 end)
  from (select greatest(0, least(1, p_power))::double precision as p) t
$$;

-- Hitbox thủ môn [x0, x1, y0, y1]: 8 trạng thái tương đối theo vị trí trên vạch vôi; Đổ người nới tầm với, chiều cao nới mép trên,
-- đổ người trễ hơn 150 ms (+1,5 ms mỗi điểm Phản xạ trên 100) thì thu tầm với 25% → 40%. p_slow: panenka — đứng im kịp bật lên tới xà.
create or replace function public.fco_pk_box(p_dive text, p_pos double precision, p_div double precision, p_ref double precision, p_h double precision,
  p_dt double precision, p_slow boolean)
returns double precision[] language plpgsql immutable set search_path = '' as $$
declare b double precision[]; reach double precision; late double precision; shrink double precision; x0 double precision; x1 double precision; y1 double precision;
begin
  b := case p_dive
    when 'stay' then array[-.30, .30, 0, .62] when 'up' then array[-.32, .32, .45, 1.05]
    when 'left' then array[-.88, -.12, .18, .7] when 'right' then array[.12, .88, .18, .7]
    when 'up_left' then array[-.92, -.15, .52, 1.05] when 'up_right' then array[.15, .92, .52, 1.05]
    when 'down_left' then array[-.9, -.12, 0, .36] when 'down_right' then array[.12, .9, 0, .36] end::double precision[];
  if b is null then raise exception 'FCO_PENALTY_BAD_DIVE' using errcode = '22023'; end if;
  reach := 1 + (greatest(1, least(130, p_div)) - 100) / 250;
  x0 := b[1] * reach; x1 := b[2] * reach;
  y1 := b[4] + (p_h - 188) / 250;
  if p_slow and p_dive = 'stay' then y1 := greatest(y1, 1); end if;
  late := 150 + (greatest(1, least(130, p_ref)) - 100) * 1.5;
  if p_dt > late then
    shrink := .25 + .15 * least(1, (p_dt - late) / 250);
    x0 := x0 * (1 - shrink); x1 := x1 * (1 - shrink);
  end if;
  return array[p_pos + x0, p_pos + x1, b[3], y1];
end $$;

-- Phân xử: cột / xà → thủ môn (lõi 80% bắt; viền + lực > 0,75 + bóng hướng vào khung = chạm tay vẫn vào) → trong khung → ra ngoài.
create or replace function public.fco_pk_resolve(p_fx double precision, p_fy double precision, p_power double precision, p_box double precision[])
returns text language plpgsql immutable set search_path = '' as $$
declare ax double precision := abs(p_fx);
begin
  if (abs(ax - 1) <= .06 and p_fy <= 1.05) or (abs(p_fy - 1) <= .05 and ax <= 1.06) then return 'post'; end if;
  if p_fx >= p_box[1] and p_fx <= p_box[2] and p_fy >= p_box[3] and p_fy <= p_box[4] then
    if not (abs(p_fx - (p_box[1] + p_box[2]) / 2) <= (p_box[2] - p_box[1]) / 2 * .8 and abs(p_fy - (p_box[3] + p_box[4]) / 2) <= (p_box[4] - p_box[3]) / 2 * .8)
       and p_power > .75 and ax < 1 and p_fy < 1 then
      return 'deflected';
    end if;
    return 'saved';
  end if;
  return case when ax < 1 and p_fy < 1 then 'goal' else 'miss' end;
end $$;

create or replace function public.fco_pk_best_dive(p_x double precision, p_y double precision)
returns text language sql immutable set search_path = '' as $$
  select case when p_x < -.3 then case when p_y < .33 then 'down_left' when p_y < .66 then 'left' else 'up_left' end
              when p_x > .3 then case when p_y < .33 then 'down_right' when p_y < .66 then 'right' else 'up_right' end
              when p_y < .5 then 'stay' else 'up' end
$$;
create or replace function public.fco_pk_side(p_dive text)
returns integer language sql immutable set search_path = '' as $$
  select case when p_dive like '%left' then -1 when p_dive like '%right' then 1 else 0 end
$$;

-- Kiểm tra lựa chọn gửi lên (số JSON so bằng numeric để số quá lớn / NaN không làm lỗi ép kiểu).
create or replace function public.fco_pk_valid_shot(p jsonb)
returns boolean language sql immutable set search_path = '' as $$
  select coalesce(jsonb_typeof(p) = 'object' and p->>'kind' in ('normal', 'finesse', 'panenka')
    and case when jsonb_typeof(p->'power') = 'number' then (p->>'power')::numeric between 0 and 1 else false end
    and case when jsonb_typeof(p->'x') = 'number' then abs((p->>'x')::numeric) <= 1 else false end, false)
$$;
create or replace function public.fco_pk_valid_dive(p jsonb)
returns boolean language sql immutable set search_path = '' as $$
  select coalesce(jsonb_typeof(p) = 'object' and p->>'dive' in ('stay', 'up', 'left', 'right', 'up_left', 'up_right', 'down_left', 'down_right')
    and case when jsonb_typeof(p->'pos') = 'number' then abs((p->>'pos')::numeric) <= .351 else false end
    and case when jsonb_typeof(p->'dt') = 'number' then (p->>'dt')::numeric between -5000 and 5000 else false end, false)
$$;

-- Cú sút: điểm ngắm + điểm ngẫu nhiên đều trong vòng sai số (y × 0,75, không dưới mặt cỏ). Trả {kind, power, x, fx, fy} (làm tròn 3 số).
create or replace function public.fco_pk_shoot(p_shot jsonb, p_pressure boolean, p_pen double precision default 100, p_comp double precision default 100)
returns jsonb language plpgsql volatile set search_path = '' as $$
declare kind text := p_shot->>'kind'; pw double precision := round((p_shot->>'power')::numeric, 3); ax double precision := round((p_shot->>'x')::numeric, 3);
  t double precision[]; r double precision; a double precision; d double precision;
begin
  t := public.fco_pk_target(kind, pw, ax);
  r := public.fco_pk_error_radius(kind, pw, p_pen, p_comp, p_pressure);
  a := 2 * pi() * random(); d := r * sqrt(random());
  return jsonb_build_object('kind', kind, 'power', pw, 'x', ax,
    'fx', round((t[1] + d * cos(a))::numeric, 3), 'fy', round(greatest(0, t[2] + d * sin(a) * .75)::numeric, 3));
end $$;

-- Phân xử một cú sút đã có điểm rơi với lựa chọn thủ môn {pos, dive, dt} + chỉ số thủ môn.
create or replace function public.fco_pk_judge(p_shot jsonb, p_dive jsonb, p_div double precision default 100, p_ref double precision default 100, p_h double precision default 188)
returns text language sql immutable set search_path = '' as $$
  select public.fco_pk_resolve((p_shot->>'fx')::double precision, (p_shot->>'fy')::double precision, (p_shot->>'power')::double precision,
    public.fco_pk_box(p_dive->>'dive', (p_dive->>'pos')::double precision, p_div, p_ref, p_h, (p_dive->>'dt')::double precision, p_shot->>'kind' = 'panenka'))
$$;
-- Chuẩn hoá lựa chọn thủ môn (làm tròn, dt số nguyên).
create or replace function public.fco_pk_dive_json(p jsonb)
returns jsonb language sql immutable set search_path = '' as $$
  select jsonb_build_object('pos', round((p->>'pos')::numeric, 3), 'dive', p->>'dive', 'dt', round((p->>'dt')::numeric)::integer)
$$;

-- Thủ môn máy: đoán đúng phía (trái / giữa / phải) với xác suất p_guess; đúng phía thì đúng độ cao 60%. Bước ngang ±0,1, đổ người
-- từ −150 ms tới +140 ms quanh lúc bóng rời chân. Không đọc thao tác của người chơi: "đúng phía" chỉ là một lần tung xác suất.
create or replace function public.fco_pk_ai_dive(p_fx double precision, p_fy double precision, p_guess double precision)
returns jsonb language plpgsql volatile set search_path = '' as $$
declare best text := public.fco_pk_best_dive(p_fx, p_fy); side integer := public.fco_pk_side(best); pick text; opts text[];
  all_dives text[] := array['stay', 'up', 'left', 'right', 'up_left', 'up_right', 'down_left', 'down_right'];
begin
  if random() < p_guess then
    if random() < .6 then pick := best;
    else
      select array_agg(d) into opts from unnest(all_dives) d where public.fco_pk_side(d) = side and d <> best;
      pick := coalesce(opts[1 + floor(random() * coalesce(cardinality(opts), 0))::integer], best);
    end if;
  else
    select array_agg(d) into opts from unnest(all_dives) d where public.fco_pk_side(d) <> side;
    pick := opts[1 + floor(random() * cardinality(opts))::integer];
  end if;
  return jsonb_build_object('pos', round(((random() - .5) * .2)::numeric, 3), 'dive', pick, 'dt', floor(-150 + random() * 290)::integer);
end $$;

-- Người sút máy (vai bắt): 60% sút thường, 30% cứa lòng, 10% panenka; 80% nhắm hai bên, 20% giữa.
create or replace function public.fco_pk_ai_shot()
returns jsonb language plpgsql volatile set search_path = '' as $$
declare roll double precision := random(); kind text; pw double precision; x double precision;
begin
  kind := case when roll < .6 then 'normal' when roll < .9 then 'finesse' else 'panenka' end;
  pw := case kind when 'normal' then .5 + random() * .3 when 'finesse' then .55 + random() * .3 else .5 + random() * .4 end;
  x := case when random() < .8 then (case when random() < .5 then -1 else 1 end) * (.45 + random() * .55) else (random() - .5) * .8 end;
  return jsonb_build_object('kind', kind, 'power', round(pw::numeric, 3), 'x', round(x::numeric, 3));
end $$;

-- ===================== Đấu máy =====================
create or replace function public.fco_penalty_start() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare uid uuid := public.fco_require_user();
begin
  perform public.fco_rank_round_tick();  -- 202611140017
  insert into public.fco_penalty_runs as r (user_id, streak, active, last_shot, started_at, pending) values (uid, 0, true, null, now(), null)
  on conflict (user_id) do update set streak = 0, active = true, last_shot = null, started_at = now(), pending = null;
  return jsonb_build_object('streak', 0, 'best', public.fco_penalty_best(uid));
end $$;

-- Ghi kết quả một lượt (chung cho vai sút / bắt): thành công +1 chuỗi + kỷ lục; thất bại hết lượt.
create or replace function public.fco_penalty_settle(p_uid uuid, p_ok boolean)
returns public.fco_penalty_runs language plpgsql security definer set search_path = '' as $$
declare r public.fco_penalty_runs;
begin
  if p_ok then
    update public.fco_penalty_runs set streak = streak + 1, last_shot = now(), pending = null where user_id = p_uid returning * into r;
    insert into public.fco_ranks as k (user_id, penalty_best, penalty_at) values (p_uid, r.streak, now())
    on conflict (user_id) do update set penalty_best = excluded.penalty_best, penalty_at = excluded.penalty_at where excluded.penalty_best > k.penalty_best;
  else
    update public.fco_penalty_runs set active = false, last_shot = now(), pending = null where user_id = p_uid returning * into r;
  end if;
  return r;
end $$;

-- Vai SÚT: gửi ở mốc khoá hướng. Chuỗi càng dài thủ môn máy càng giỏi.
create or replace function public.fco_penalty_kick(p_kind text, p_power double precision, p_x double precision) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare uid uuid := public.fco_require_user(); r public.fco_penalty_runs; pick jsonb; shot jsonb; dive jsonb; o text; ok boolean; lv integer; pressure boolean;
begin
  pick := jsonb_build_object('kind', p_kind, 'power', p_power, 'x', p_x);
  if p_power is null or p_x is null or not public.fco_pk_valid_shot(pick) then raise exception 'FCO_PENALTY_BAD_AIM' using errcode = '22023'; end if;
  select * into r from public.fco_penalty_runs where user_id = uid for update;
  if not found or not r.active then raise exception 'FCO_PENALTY_NO_RUN' using errcode = 'P0001'; end if;
  if r.last_shot is not null and now() - r.last_shot < interval '800 milliseconds' then raise exception 'FCO_PENALTY_TOO_FAST' using errcode = 'P0001'; end if;
  lv := r.streak; pressure := lv + 1 >= 4;
  shot := public.fco_pk_shoot(pick, pressure);
  dive := public.fco_pk_ai_dive((shot->>'fx')::double precision, (shot->>'fy')::double precision, least(.6, .45 + .01 * lv));
  o := public.fco_pk_judge(shot, dive, least(125, 95 + 2 * lv), least(125, 95 + 2 * lv), 188);
  ok := o in ('goal', 'deflected');
  r := public.fco_penalty_settle(uid, ok);
  return jsonb_build_object('outcome', o, 'shot', shot, 'dive', dive, 'pressure', pressure,
    'streak', r.streak, 'best', public.fco_penalty_best(uid), 'over', not ok);
end $$;

-- Vai BẮT bước 1: máy chọn sẵn cú sút (kín) trước khi người chơi đổ người. Gọi lại thì thay cú sút khác (vẫn kín).
create or replace function public.fco_penalty_keep_start() returns jsonb
language plpgsql security definer set search_path = '' as $$
declare uid uuid := public.fco_require_user(); r public.fco_penalty_runs; lv integer;
begin
  select * into r from public.fco_penalty_runs where user_id = uid for update;
  if not found or not r.active then raise exception 'FCO_PENALTY_NO_RUN' using errcode = 'P0001'; end if;
  if r.last_shot is not null and now() - r.last_shot < interval '800 milliseconds' then raise exception 'FCO_PENALTY_TOO_FAST' using errcode = 'P0001'; end if;
  lv := r.streak;
  update public.fco_penalty_runs set pending = public.fco_pk_shoot(public.fco_pk_ai_shot(), lv + 1 >= 4, least(125, 90 + 2 * lv), least(125, 90 + 2 * lv))
   where user_id = uid;
  return jsonb_build_object('ready', true, 'streak', lv, 'pressure', lv + 1 >= 4);
end $$;

-- Vai BẮT bước 2: vị trí trên vạch vôi + hướng đổ người + thời điểm (ms so với lúc bóng rời chân) → lộ cú sút, phân xử.
create or replace function public.fco_penalty_save(p_pos double precision, p_dive text, p_dt integer) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare uid uuid := public.fco_require_user(); r public.fco_penalty_runs; pick jsonb; shot jsonb; o text; ok boolean; pressure boolean;
begin
  pick := jsonb_build_object('pos', p_pos, 'dive', p_dive, 'dt', p_dt);
  if p_pos is null or p_dt is null or not public.fco_pk_valid_dive(pick) then raise exception 'FCO_PENALTY_BAD_DIVE' using errcode = '22023'; end if;
  select * into r from public.fco_penalty_runs where user_id = uid for update;
  if not found or not r.active then raise exception 'FCO_PENALTY_NO_RUN' using errcode = 'P0001'; end if;
  if r.pending is null then raise exception 'FCO_PENALTY_NO_SHOT' using errcode = 'P0001'; end if;
  shot := r.pending; pressure := r.streak + 1 >= 4;
  pick := public.fco_pk_dive_json(pick);
  o := public.fco_pk_judge(shot, pick);
  ok := o not in ('goal', 'deflected');
  r := public.fco_penalty_settle(uid, ok);
  return jsonb_build_object('outcome', o, 'shot', shot, 'dive', pick, 'pressure', pressure,
    'streak', r.streak, 'best', public.fco_penalty_best(uid), 'over', not ok);
end $$;

-- Hàm của cơ chế cũ: tab còn chạy bản game cũ nhận lỗi này (game báo tải lại trang).
create or replace function public.fco_penalty_shoot(p_x double precision, p_y double precision, p_kind text default 'normal') returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  perform public.fco_require_user();
  raise exception 'FCO_PENALTY_UPDATE' using errcode = 'P0001';
end $$;
create or replace function public.fco_penalty_keep(p_x double precision, p_y double precision) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  perform public.fco_require_user();
  raise exception 'FCO_PENALTY_UPDATE' using errcode = 'P0001';
end $$;

-- ===================== Đối kháng =====================
-- Hết giờ chưa chọn: sút thường lực 0,55–0,8 hướng ngẫu nhiên / thủ môn đứng giữa đổ ngẫu nhiên 1 trong 8 trạng thái.
create or replace function public.fco_pvp_random_pick()
returns jsonb language sql volatile set search_path = '' as $$
  select jsonb_build_object('shot', jsonb_build_object('kind', 'normal', 'power', round((.55 + random() * .25)::numeric, 3), 'x', round((random() * 2 - 1)::numeric, 3)),
    'dive', jsonb_build_object('pos', 0, 'dive', (array['stay', 'up', 'left', 'right', 'up_left', 'up_right', 'down_left', 'down_right'])[1 + floor(random() * 8)::integer], 'dt', 0),
    'auto', true)
$$;

create or replace function public.fco_pvp_pick(p_id bigint, p_round integer, p_shot jsonb, p_dive jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare uid uuid := public.fco_require_user(); m public.fco_pvp_matches; pick jsonb; me integer; shooting boolean;
begin
  -- Lựa chọn kiểu cũ ({x, y}) = tab chạy bản game cũ.
  if (p_shot is not null and jsonb_typeof(p_shot) = 'object' and p_shot ? 'y' and not p_shot ? 'power')
     or (p_dive is not null and jsonb_typeof(p_dive) = 'object' and p_dive ? 'y' and not p_dive ? 'dive') then
    raise exception 'FCO_PENALTY_UPDATE' using errcode = 'P0001';
  end if;
  if (p_shot is not null and jsonb_typeof(p_shot) <> 'null' and not public.fco_pk_valid_shot(p_shot))
     or (p_dive is not null and jsonb_typeof(p_dive) <> 'null' and not public.fco_pk_valid_dive(p_dive)) then
    raise exception 'FCO_PVP_BAD_PICK' using errcode = '22023';
  end if;
  m := public.fco_pvp_touch(p_id, uid);
  select * into m from public.fco_pvp_matches where id = p_id for update;
  if m.status <> 'playing' or m.round <> p_round then return public.fco_pvp_json(m, uid); end if;
  me := case when m.p1 = uid then 1 else 2 end;
  shooting := public.fco_pvp_shooter(m.id, m.round) = me;
  if shooting then
    if not public.fco_pk_valid_shot(p_shot) then raise exception 'FCO_PVP_BAD_PICK' using errcode = '22023'; end if;
    pick := jsonb_build_object('shot', jsonb_build_object('kind', p_shot->>'kind', 'power', round((p_shot->>'power')::numeric, 3), 'x', round((p_shot->>'x')::numeric, 3)));
  else
    if not public.fco_pk_valid_dive(p_dive) then raise exception 'FCO_PVP_BAD_PICK' using errcode = '22023'; end if;
    pick := jsonb_build_object('dive', public.fco_pk_dive_json(p_dive));
  end if;
  if me = 1 and m.pick1 is null then update public.fco_pvp_matches set pick1 = pick where id = p_id;
  elsif me = 2 and m.pick2 is null then update public.fco_pvp_matches set pick2 = pick where id = p_id; end if;
  m := public.fco_pvp_resolve(p_id);
  return public.fco_pvp_json(m, uid);
end $$;

-- Tính quả: sai số + phân xử bằng fco_pk_*; 'shot' lưu kèm điểm rơi (fx, fy) và kết quả chi tiết (res) để hai máy + người xem diễn đúng.
create or replace function public.fco_pvp_resolve(p_id bigint)
returns public.fco_pvp_matches language plpgsql security definer set search_path = '' as $$
declare m public.fco_pvp_matches; rules jsonb := public.fco_pvp_rules(); k integer := (rules->>'kicks')::integer; s integer; o text; res text;
  sp jsonb; kp jsonb; shot jsonb; dive jsonb; t1 integer; t2 integer; nth integer;
begin
  select * into m from public.fco_pvp_matches where id = p_id;
  if m.status <> 'playing' or m.pick1 is null or m.pick2 is null then return m; end if;
  s := public.fco_pvp_shooter(m.id, m.round);
  sp := case when s = 1 then m.pick1 else m.pick2 end;  -- người sút
  kp := case when s = 1 then m.pick2 else m.pick1 end;  -- thủ môn
  shot := sp->'shot'; dive := kp->'dive';
  -- Lựa chọn kiểu cũ còn treo lúc chạy migration: quy đổi sang kiểu mới.
  if not public.fco_pk_valid_shot(shot) then
    shot := jsonb_build_object('kind', 'normal', 'power', .7, 'x', greatest(-1, least(1, coalesce((shot->>'x')::double precision, 0))));
  end if;
  if not public.fco_pk_valid_dive(dive) then
    dive := jsonb_build_object('pos', 0, 'dive', public.fco_pk_best_dive(coalesce((dive->>'x')::double precision, 0), coalesce((dive->>'y')::double precision, .3)), 'dt', 0);
  end if;
  -- Quả thứ mấy của người sút này (áp lực từ quả thứ 4: lượt 4, 5 và luân lưu).
  nth := (select count(*) from generate_series(1, m.round) g where public.fco_pvp_shooter(m.id, g) = s);
  shot := public.fco_pk_shoot(shot, nth >= 4);
  dive := public.fco_pk_dive_json(dive);
  res := public.fco_pk_judge(shot, dive);
  o := case when res in ('goal', 'deflected') then 'goal' when res = 'saved' then 'save' else 'miss' end;
  update public.fco_pvp_matches set
    rounds = rounds || jsonb_build_array(jsonb_build_object('r', m.round, 'shooter', s, 'shot', shot || jsonb_build_object('res', res, 'pressure', nth >= 4), 'dive', dive, 'o', o,
      'auto', jsonb_build_object('shot', coalesce((sp->>'auto')::boolean, false), 'dive', coalesce((kp->>'auto')::boolean, false)))),
    score1 = score1 + (s = 1 and o = 'goal')::integer, score2 = score2 + (s = 2 and o = 'goal')::integer, pick1 = null, pick2 = null
   where id = p_id returning * into m;
  -- Số quả mỗi người đã sút sau m.round quả.
  t1 := (select count(*) from generate_series(1, m.round) g where public.fco_pvp_shooter(m.id, g) = 1); t2 := m.round - t1;
  if m.round <= 2 * k then
    if m.score1 > m.score2 + (k - t2) or m.score2 > m.score1 + (k - t1) then
      return public.fco_pvp_finish(p_id, case when m.score1 > m.score2 then m.p1 else m.p2 end, 'score');
    end if;
  elsif m.round % 2 = 0 and m.score1 <> m.score2 then
    return public.fco_pvp_finish(p_id, case when m.score1 > m.score2 then m.p1 else m.p2 end, 'score');
  end if;
  if m.round >= (rules->>'maxKicks')::integer then return public.fco_pvp_finish(p_id, null, 'draw'); end if;
  update public.fco_pvp_matches set round = round + 1, deadline = now() + make_interval(secs => (rules->>'roundSeconds')::integer)
   where id = p_id returning * into m;
  return m;
end $$;

-- ===================== Quyền =====================
revoke all on function public.fco_pk_target(text, double precision, double precision), public.fco_pk_error_radius(text, double precision, double precision, double precision, boolean),
  public.fco_pk_box(text, double precision, double precision, double precision, double precision, double precision, boolean),
  public.fco_pk_resolve(double precision, double precision, double precision, double precision[]), public.fco_pk_best_dive(double precision, double precision),
  public.fco_pk_side(text), public.fco_pk_valid_shot(jsonb), public.fco_pk_valid_dive(jsonb),
  public.fco_pk_shoot(jsonb, boolean, double precision, double precision), public.fco_pk_judge(jsonb, jsonb, double precision, double precision, double precision),
  public.fco_pk_dive_json(jsonb), public.fco_pk_ai_dive(double precision, double precision, double precision), public.fco_pk_ai_shot(),
  public.fco_penalty_settle(uuid, boolean) from public, anon, authenticated;
revoke all on function public.fco_penalty_kick(text, double precision, double precision), public.fco_penalty_keep_start(), public.fco_penalty_save(double precision, text, integer) from public, anon;
grant execute on function public.fco_penalty_kick(text, double precision, double precision), public.fco_penalty_keep_start(), public.fco_penalty_save(double precision, text, integer) to authenticated;

commit;
