-- Penalty kiểu FC Online — giảm "chạm tay vẫn vào" (deflected) và nới phạt phản xạ (người dùng 2026-12-07). Chạy SAU 202612070001_fco_penalty_fco.sql.
-- Khớp src/penaltyEngine.ts (TUNING.CORE / DEFLECT_POWER / REACT_MS / SHRINK_MIN / SHRINK_MAX, resolveKick có thêm kiểu sút);
-- tests/penalty-engine.test.ts + supabase/tests/fco-penalty-fco.pglite.mjs so khớp bộ ca supabase/tests/penalty-engine-cases.json.
--   1. Lõi bắt chắc 80% → 92% hitbox: chỉ 8% viền ngoài cùng mới có thể bật qua tay vào lưới.
--   2. Bật qua tay chỉ khi lực ≥ 0,85 (trước: > 0,75) và không phải panenka (cứa lòng lực thấp bị loại nhờ ngưỡng lực).
--   3. Phạt phản xạ: chỉ khi đổ người trễ hơn 220 ms (trước 150 ms) sau khi bóng rời chân; tầm với ngang thu 15% → 20% (trước 25% → 40%).
begin;

do $$
begin
  if to_regprocedure('public.fco_pk_judge(jsonb, jsonb, double precision, double precision, double precision)') is null then
    raise exception 'Hãy chạy 202612070001_fco_penalty_fco.sql trước.';
  end if;
end $$;

-- Hitbox thủ môn [x0, x1, y0, y1] (chỉ đổi phần phạt phản xạ).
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
  late := 220 + (greatest(1, least(130, p_ref)) - 100) * 1.5;
  if p_dt > late then
    shrink := .15 + .05 * least(1, (p_dt - late) / 250);
    x0 := x0 * (1 - shrink); x1 := x1 * (1 - shrink);
  end if;
  return array[p_pos + x0, p_pos + x1, b[3], y1];
end $$;

-- Phân xử có kiểu sút: cột / xà → thủ môn (lõi 92% bắt; viền 8% + lực ≥ 0,85 + không phải panenka + bóng hướng vào khung = chạm tay vẫn vào)
-- → trong khung → ra ngoài.
create or replace function public.fco_pk_resolve(p_fx double precision, p_fy double precision, p_power double precision, p_box double precision[], p_kind text)
returns text language plpgsql immutable set search_path = '' as $$
declare ax double precision := abs(p_fx);
begin
  if (abs(ax - 1) <= .06 and p_fy <= 1.05) or (abs(p_fy - 1) <= .05 and ax <= 1.06) then return 'post'; end if;
  if p_fx >= p_box[1] and p_fx <= p_box[2] and p_fy >= p_box[3] and p_fy <= p_box[4] then
    if not (abs(p_fx - (p_box[1] + p_box[2]) / 2) <= (p_box[2] - p_box[1]) / 2 * .92 and abs(p_fy - (p_box[3] + p_box[4]) / 2) <= (p_box[4] - p_box[3]) / 2 * .92)
       and p_power >= .85 and coalesce(p_kind, 'normal') <> 'panenka' and ax < 1 and p_fy < 1 then
      return 'deflected';
    end if;
    return 'saved';
  end if;
  return case when ax < 1 and p_fy < 1 then 'goal' else 'miss' end;
end $$;

create or replace function public.fco_pk_judge(p_shot jsonb, p_dive jsonb, p_div double precision default 100, p_ref double precision default 100, p_h double precision default 188)
returns text language sql immutable set search_path = '' as $$
  select public.fco_pk_resolve((p_shot->>'fx')::double precision, (p_shot->>'fy')::double precision, (p_shot->>'power')::double precision,
    public.fco_pk_box(p_dive->>'dive', (p_dive->>'pos')::double precision, p_div, p_ref, p_h, (p_dive->>'dt')::double precision, p_shot->>'kind' = 'panenka'),
    p_shot->>'kind')
$$;

-- Bản 4 tham số cũ không còn ai gọi.
drop function if exists public.fco_pk_resolve(double precision, double precision, double precision, double precision[]);

revoke all on function public.fco_pk_box(text, double precision, double precision, double precision, double precision, double precision, boolean),
  public.fco_pk_resolve(double precision, double precision, double precision, double precision[], text),
  public.fco_pk_judge(jsonb, jsonb, double precision, double precision, double precision) from public, anon, authenticated;

commit;
