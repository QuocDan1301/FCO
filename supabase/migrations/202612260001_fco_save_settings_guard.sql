begin;

-- Chặn bản lưu có mục cài đặt sai kiểu (2026-12-26). Một tài khoản bị khoá ngoài ("Bản lưu trên máy chủ không hợp lệ") vì mục sound trong bản
-- lưu là {"test_probe": 1}: game chỉ gửi true / false, giá trị đó do gọi thẳng fco_commit_save. Máy chủ giữ thẻ / BP / gói nhưng nhận nguyên
-- phần cài đặt trình duyệt gửi, trong khi game (validateSave, src/game.ts) từ chối cả bản lưu nếu một mục sai kiểu.
-- Nay mọi lần ghi bản lưu đều đi qua trigger fco_game_saves_settings_clean:
--   · sound, reduced (bắt buộc true / false): sai thì lấy lại giá trị cũ, không có thì false;
--   · quick, light, lightUpgrade, open3d, pitchCards (không bắt buộc): sai thì lấy lại giá trị cũ, không có thì bỏ mục đó;
--   · daily (chữ): sai thì lấy lại giá trị cũ, không có thì ''; version luôn là số 1;
--   · history: không phải danh sách thì lấy lại bản cũ; dòng sai kiểu thì bỏ dòng đó.
-- Người gửi cài đặt sai kiểu bị ghi vào sổ Chống gian lận (loại save_probe). Chỉ ghi khi giá trị sai là mới gửi, và KHÔNG ghi với history vì
-- máy chủ cũng tự thêm dòng lịch sử. Không đụng cards, balance, unopened, opened, upgrades. Không cần Đồng bộ dữ liệu. Chạy lại được.

create or replace function public.fco_save_history_ok(e jsonb) returns boolean language sql immutable set search_path = '' as $$
  select coalesce(jsonb_typeof(e) = 'object' and jsonb_typeof(e->'id') = 'string' and jsonb_typeof(e->'title') = 'string' and jsonb_typeof(e->'detail') = 'string'
    and case when jsonb_typeof(e->'time') = 'number' then abs((e->>'time')::numeric) < 1e300 else false end
    and jsonb_typeof(e->'type') = 'string' and e->>'type' in ('pack', 'upgrade', 'gift', 'market', 'shop', 'event'), false)
$$;

-- p_old: bản đang có trên máy chủ (null khi tạo mới). Bản lưu đúng được trả lại nguyên vẹn.
create or replace function public.fco_save_settings_clean(p_new jsonb, p_old jsonb) returns jsonb language plpgsql immutable set search_path = '' as $$
declare k text; d jsonb := p_new;
begin
  if d->'version' is distinct from '1'::jsonb then d := d || '{"version": 1}'::jsonb; end if;
  foreach k in array array['sound', 'reduced'] loop
    if jsonb_typeof(d->k) is distinct from 'boolean' then
      d := d || jsonb_build_object(k, case when jsonb_typeof(p_old->k) = 'boolean' then p_old->k else 'false'::jsonb end);
    end if;
  end loop;
  foreach k in array array['quick', 'light', 'lightUpgrade', 'open3d', 'pitchCards'] loop
    if d ? k and jsonb_typeof(d->k) <> 'boolean' then
      d := case when jsonb_typeof(p_old->k) = 'boolean' then d || jsonb_build_object(k, p_old->k) else d - k end;
    end if;
  end loop;
  if jsonb_typeof(d->'daily') is distinct from 'string' then
    d := d || jsonb_build_object('daily', case when jsonb_typeof(p_old->'daily') = 'string' then p_old->'daily' else '""'::jsonb end);
  end if;
  if jsonb_typeof(d->'history') is distinct from 'array' then
    d := d || jsonb_build_object('history', case when jsonb_typeof(p_old->'history') = 'array' then p_old->'history' else '[]'::jsonb end);
  end if;
  if exists (select 1 from jsonb_array_elements(d->'history') e where not public.fco_save_history_ok(e)) then
    d := d || jsonb_build_object('history', (select coalesce(jsonb_agg(x.e order by x.o), '[]'::jsonb)
      from jsonb_array_elements(d->'history') with ordinality x(e, o) where public.fco_save_history_ok(x.e)));
  end if;
  return d;
end;
$$;

create or replace function public.fco_game_saves_settings_clean() returns trigger language plpgsql security definer set search_path = '' as $$
declare before jsonb := case when tg_op = 'UPDATE' then old.data end; sent jsonb := new.data; bad jsonb;
begin
  if sent is null or jsonb_typeof(sent) <> 'object' then return new; end if;
  new.data := public.fco_save_settings_clean(sent, before);
  if new.data is distinct from sent then
    begin
      -- Mục thiếu hẳn chỉ được điền mặc định, không tính là cố ý.
      select jsonb_object_agg(k, left((sent->k)::text, 120)) into bad
      from unnest(array['sound', 'reduced', 'quick', 'light', 'lightUpgrade', 'open3d', 'pitchCards', 'daily']) k
      where sent ? k and new.data->k is distinct from sent->k and sent->k is distinct from before->k;
      if bad is not null then perform public.fco_flag(new.user_id, 'save_probe', jsonb_build_object('fields', bad)); end if;
    exception when others then null; -- ghi sổ lỗi thì vẫn lưu
    end;
  end if;
  return new;
end;
$$;
revoke all on function public.fco_save_history_ok(jsonb), public.fco_save_settings_clean(jsonb, jsonb), public.fco_game_saves_settings_clean() from public, anon, authenticated;

drop trigger if exists fco_game_saves_settings_clean on public.fco_game_saves;
create trigger fco_game_saves_settings_clean before insert or update of data on public.fco_game_saves
  for each row execute function public.fco_game_saves_settings_clean();

commit;

-- Kết quả (chỉ đọc): cả hai cột phải là true.
select exists (select 1 from pg_trigger where tgname = 'fco_game_saves_settings_clean' and tgrelid = 'public.fco_game_saves'::regclass) as "đã gắn trigger",
  public.fco_save_settings_clean('{"version":1,"sound":{"test_probe":1},"reduced":false,"daily":"","history":[]}', null)->'sound' = 'false'::jsonb as "đã chặn";
