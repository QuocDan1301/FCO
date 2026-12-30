-- SỔ SƯU TẦM · MỞ cho người chơi (người dùng 2026-12-30). Chạy CUỐI CÙNG trong các file Sổ sưu tầm.
-- Tự kiểm tra trước: thiếu file nào thì báo đúng tên file đó và KHÔNG mở. Chạy lại được.
-- Muốn đóng tạm: update public.fco_album_config set open = false where id = 1;
do $$
declare miss text[] := '{}'; f record;
begin
  -- Hàm máy chủ đã đúng bản chưa.
  for f in select * from (values
    ('202612270011_fco_album.sql', 'fco_album_claim_page', 'FCO_ALBUM_NOT_FULL'),
    ('202612270012_fco_album_trade_confirm.sql', 'fco_album_offer_answer', 'FCO_ALBUM_OFFER_STALE'),
    ('202612270013_fco_album_secret.sql', 'fco_album_view', 'Lá bí mật'),
    ('202612300001_fco_tfc.sql', 'fco_tfc_exchange', 'fco_apply_tfc'),
    ('202612300002_fco_album_tfc.sql', 'fco_album_buy', 'fco_apply_tfc'),
    ('202612300006_fco_album_gear.sql', 'fco_ranked_play', 'fco_album_gear_bonus'),
    ('202612300009_fco_album_mission_ranked.sql', 'fco_album_claim_pack', 'array_fill(p_source')
  ) v(file, fn, mark) loop
    if not exists (select 1 from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname = f.fn and strpos(p.prosrc, f.mark) > 0) then miss := miss || f.file; end if;
  end loop;
  if cardinality(miss) > 0 then raise exception 'Chưa mở Sổ sưu tầm, còn thiếu (chạy theo thứ tự này): %', array_to_string(miss, ', '); end if;
  -- Dữ liệu: danh mục, 5 lá Secret, quà, nhiệm vụ, tỉ lệ.
  if (select count(*) from public.fco_album_cards where image like '/collection-3d/%.webp') <> 465 then miss := miss || '202612300005_fco_album_catalog.sql'::text; end if;
  if (select count(*) from public.fco_album_cards where rarity = 6 and image like '/storage/album-secret/%') <> 5 then miss := miss || 'private/album-secret/so-suu-tam-secret.sql'::text; end if;
  if exists (select 1 from public.fco_album_pages where reward is distinct from case when secret then '[{"fc":50000}]'::jsonb else '[{"fc":10000}]'::jsonb end) then miss := miss || '202612300010_fco_album_rewards_secret_50k.sql'::text; end if;
  if not exists (select 1 from public.fco_album_config where id = 1 and rules->'missions' @> '[{"id":"play10","max":5}]') then miss := miss || '202612300011_fco_album_mission_ranked_5.sql'::text; end if;
  if not exists (select 1 from public.fco_album_config where id = 1 and rules->'odds'->>5 = '0.02') then miss := miss || '202612300012_fco_album_odds_secret.sql'::text; end if;
  if cardinality(miss) > 0 then raise exception 'Chưa mở Sổ sưu tầm, còn thiếu (chạy theo thứ tự này): %', array_to_string(miss, ', '); end if;
  update public.fco_album_config set open = true where id = 1;
end $$;

-- Kết quả (chỉ đọc): "Đang mở" phải là true.
select open as "Đang mở", (select count(*) from public.fco_album_pages) as "Chủ đề", (select count(*) from public.fco_album_cards) as "Lá bài" from public.fco_album_config where id = 1;
