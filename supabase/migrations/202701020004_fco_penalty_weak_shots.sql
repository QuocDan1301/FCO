-- Penalty: sút lực nhẹ vào giữa khung không còn gần như luôn vào (người dùng 2027-01-02). Chạy SAU 202612070002_fco_penalty_fewer_deflects.sql. Chạy lại được.
-- Trước: mọi hướng đổ người đều hở dải giữa khung (|X| < 0,12) nên chỉ cần chạm nhẹ vào giữa là qua mọi thủ môn đã đổ người.
-- Sau: lực < 0,55 thì bóng đi chậm, thủ môn đã đổ người vẫn với lại được qua giữa khung và hạ tay xuống thấp; lực ≤ 0,25 là yếu hoàn toàn.
-- Không đổi: cú sút lực từ 0,55 trở lên, panenka, sai số, hướng đoán của thủ môn máy. Áp cho cả đấu máy, đối kháng và giải đấu (đều qua fco_pk_judge).
-- Khớp src/penaltyEngine.ts (TUNING.WEAK_*, shotWeakness, keeperBox); so khớp bằng supabase/tests/penalty-engine-cases.json.
begin;

do $$
begin
  if to_regprocedure('public.fco_pk_resolve(double precision, double precision, double precision, double precision[], text)') is null then
    raise exception 'Hãy chạy 202612070002_fco_penalty_fewer_deflects.sql trước.';
  end if;
end $$;

-- Độ yếu của cú sút 0…1 (0 = đủ lực).
create or replace function public.fco_pk_weak(p_kind text, p_power double precision)
returns double precision language sql immutable set search_path = '' as $$
  select case when p_kind = 'panenka' then 0 else greatest(0, least(1, (.55 - greatest(0, least(1, p_power))) / (.55 - .25))) end::double precision
$$;

-- Hitbox thủ môn [x0, x1, y0, y1]: như 202612070002, thêm p_weak (nới mép trong + hạ mép dưới khi bóng yếu).
create or replace function public.fco_pk_box(p_dive text, p_pos double precision, p_div double precision, p_ref double precision, p_h double precision,
  p_dt double precision, p_slow boolean, p_weak double precision)
returns double precision[] language plpgsql immutable set search_path = '' as $$
declare b double precision[]; reach double precision; late double precision; shrink double precision; x0 double precision; x1 double precision; y0 double precision; y1 double precision;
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
  if p_dive like '%left' then x1 := x1 + .42 * p_weak; elsif p_dive like '%right' then x0 := x0 - .42 * p_weak; end if;
  y0 := b[3] * (1 - p_weak * case when p_dive like 'up%' then .85 else 1 end);
  return array[p_pos + x0, p_pos + x1, y0, y1];
end $$;

create or replace function public.fco_pk_judge(p_shot jsonb, p_dive jsonb, p_div double precision default 100, p_ref double precision default 100, p_h double precision default 188)
returns text language sql immutable set search_path = '' as $$
  select public.fco_pk_resolve((p_shot->>'fx')::double precision, (p_shot->>'fy')::double precision, (p_shot->>'power')::double precision,
    public.fco_pk_box(p_dive->>'dive', (p_dive->>'pos')::double precision, p_div, p_ref, p_h, (p_dive->>'dt')::double precision, p_shot->>'kind' = 'panenka',
      public.fco_pk_weak(p_shot->>'kind', (p_shot->>'power')::double precision)),
    p_shot->>'kind')
$$;

-- Bản 7 tham số cũ không còn ai gọi.
drop function if exists public.fco_pk_box(text, double precision, double precision, double precision, double precision, double precision, boolean);

revoke all on function public.fco_pk_weak(text, double precision),
  public.fco_pk_box(text, double precision, double precision, double precision, double precision, double precision, boolean, double precision),
  public.fco_pk_judge(jsonb, jsonb, double precision, double precision, double precision) from public, anon, authenticated;

commit;
