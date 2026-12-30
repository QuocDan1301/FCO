-- SỔ SƯU TẦM · sửa lỗi KHÔNG GẮN ĐƯỢC THẺ (người dùng 2026-12-30).
-- Nguyên nhân: chạy lại 202612270011 / 0012 / 0013 sau 202612300006 thì hàm gửi sổ cho game (fco_album_view) về bản cũ, mất phần "lá này gắn được cho ai"
-- → tab Gắn thẻ vẫn hiện nhưng không có lá nào để gắn. File 202612300014 chưa kiểm tra chỗ này.
-- File này đặt lại nguyên hàm đó theo bản mới nhất. Không đụng lá, pack, TFC, lá đang gắn của người chơi. Chạy lại được.
-- Từ giờ nếu có chạy lại 202612270011 / 0012 / 0013 thì phải chạy lại file này sau cùng.
begin;
do $$
begin
  if to_regprocedure('public.fco_album_attach(integer,text,integer)') is null or to_regprocedure('public.fco_album_fit(integer)') is null
     or (select count(*) from public.fco_album_cards where fit is not null) < 401 then
    raise exception 'Chưa có dữ liệu gắn thẻ: chạy 202612300006_fco_album_gear.sql trước rồi chạy lại file này.';
  end if;
  if not exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'fco_album_days' and column_name = 'tfc') then
    raise exception 'Chưa chạy 202612300002_fco_album_tfc.sql: chạy file đó trước rồi chạy lại file này.';
  end if;
end $$;
update public.fco_album_config set rules = rules || '{"gear":{"ovr":[0.5,1,1.5,2,2.5,3],"max":5}}'::jsonb where id = 1 and not rules ? 'gear';

CREATE OR REPLACE FUNCTION public.fco_album_view(p_uid uuid)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  select jsonb_build_object(
    'open', c.open,
    'rules', c.rules,
    'packs', coalesce((select packs from public.fco_album_players where user_id = p_uid), 0),
    'opened', coalesce((select opened from public.fco_album_players where user_id = p_uid), 0),
    'sub', public.fco_is_sub(p_uid),
    'day', coalesce((select jsonb_build_object('free', d.free, 'missions', to_jsonb(d.missions), 'fc', d.fc, 'bp', d.bp, 'tfc', d.tfc, 'trades', d.trades)
      from public.fco_album_days d where d.user_id = p_uid and d.day = public.fco_today()), '{"free":0,"missions":[],"fc":0,"bp":0,"tfc":0,"trades":0}'::jsonb),
    'progress', coalesce((select jsonb_object_agg(g.kind, g.n) from public.fco_grind_progress g
      where g.user_id = p_uid and g.period = 'day' and g.pkey = public.fco_today()), '{}'::jsonb),
    'pages', coalesce((select jsonb_agg(jsonb_build_object('id', p.id, 'name', p.name, 'secret', p.secret, 'reward', p.reward,
        'rewardText', case when p.reward is null then null else public.fco_inv_reward_text(p.reward) end,
        'claimed', exists (select 1 from public.fco_album_claims k where k.user_id = p_uid and k.page_id = p.id),
        'cards', coalesce((select jsonb_agg(case when a.rarity = 6 and w.card_id is null
            then jsonb_build_object('id', a.id, 'name', 'Lá bí mật', 'rarity', a.rarity, 'image', null, 'hidden', true)
            else jsonb_build_object('id', a.id, 'name', a.name, 'rarity', a.rarity, 'image', a.image, 'note', a.note, 'fit', case when a.rarity = 6 then public.fco_album_fit(a.id) else a.fit end) end order by a.sort, a.id)
          from public.fco_album_cards a left join public.fco_album_owned w on w.user_id = p_uid and w.card_id = a.id and w.n > 0 where a.page_id = p.id), '[]'::jsonb)) order by p.sort, p.id)
      from public.fco_album_pages p where p.active), '[]'::jsonb),
    'owned', coalesce((select jsonb_object_agg(o.card_id::text, o.n) from public.fco_album_owned o where o.user_id = p_uid and o.n > 0), '{}'::jsonb),
    'news', (select count(*) from public.fco_album_offers f join public.fco_album_posts q on q.id = f.post_id
        where q.user_id = p_uid and q.status = 'open' and q.expires_at > now() and f.status = 'pending' and public.fco_album_offer_ok(f))
      + (select count(*) from public.fco_album_offers f where f.user_id = p_uid and not f.seen))
  from public.fco_album_config c where c.id = 1
$function$;
revoke all on function public.fco_album_view(uuid) from public, anon, authenticated;
commit;
notify pgrst, 'reload schema';

-- Kết quả (chỉ đọc): ba cột đầu phải là true.
select position('fco_album_fit' in pg_get_functiondef('public.fco_album_view(uuid)'::regprocedure)) > 0 as "Sổ gửi danh sách gắn thẻ",
  position('fco_album_gear_bonus' in pg_get_functiondef('public.fco_ranked_play(jsonb)'::regprocedure)) > 0 as "GLXH cộng OVR lá bài",
  (select open from public.fco_album_config where id = 1) as "Sổ đang mở",
  (select count(*) from public.fco_album_cards where fit is not null) as "Lá gắn được";
