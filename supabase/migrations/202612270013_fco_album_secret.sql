-- SỔ SƯU TẦM · độ hiếm thứ 6 SECRET và chủ đề bí mật "Vượt ngoài huyền thoại" (người dùng 2026-12-27).
--   · mỗi lá bốc ra có 0,05% là Secret (kể cả lá cuối pack), lấy từ phần của Common / Rare; các độ hiếm khác giữ nguyên;
--   · chưa sở hữu thì máy chủ KHÔNG gửi tên, ảnh, ý nghĩa của lá Secret xuống máy người chơi;
--   · đổi bài được như lá thường: Secret chỉ đổi lấy Secret, chỉ lá dư.
-- Chạy sau 202612270011 và 202612270012. Sau file này KHÔNG chạy lại hai file đó (chạy lại 0012 sẽ làm lộ danh tính lá Secret; lỡ chạy thì chạy lại file này).
-- Chưa thêm trang và lá nào: bài vào sổ bằng migration riêng khi có ảnh. Chưa có lá Secret nào thì tỉ lệ tự chia lại như cũ. Chạy lại được.
begin;

alter table public.fco_album_cards drop constraint if exists fco_album_cards_rarity_check;
alter table public.fco_album_cards add constraint fco_album_cards_rarity_check check (rarity between 1 and 6);
alter table public.fco_album_cards add column if not exists note text;
alter table public.fco_album_pages add column if not exists secret boolean not null default false;

update public.fco_album_config set rules = rules || '{"odds": [59.95, 25, 10.5, 3.5, 1, 0.05], "lastOdds": [0, 0, 79.95, 16, 4, 0.05]}' where id = 1;

-- Như 202612270012, thêm: trang bí mật, ý nghĩa lá, che lá Secret chưa sở hữu.
create or replace function public.fco_album_view(p_uid uuid) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'open', c.open,
    'rules', c.rules,
    'packs', coalesce((select packs from public.fco_album_players where user_id = p_uid), 0),
    'opened', coalesce((select opened from public.fco_album_players where user_id = p_uid), 0),
    'sub', public.fco_is_sub(p_uid),
    'day', coalesce((select jsonb_build_object('free', d.free, 'missions', to_jsonb(d.missions), 'fc', d.fc, 'bp', d.bp, 'trades', d.trades)
      from public.fco_album_days d where d.user_id = p_uid and d.day = public.fco_today()), '{"free":0,"missions":[],"fc":0,"bp":0,"trades":0}'::jsonb),
    'progress', coalesce((select jsonb_object_agg(g.kind, g.n) from public.fco_grind_progress g
      where g.user_id = p_uid and g.period = 'day' and g.pkey = public.fco_today()), '{}'::jsonb),
    'pages', coalesce((select jsonb_agg(jsonb_build_object('id', p.id, 'name', p.name, 'secret', p.secret, 'reward', p.reward,
        'rewardText', case when p.reward is null then null else public.fco_inv_reward_text(p.reward) end,
        'claimed', exists (select 1 from public.fco_album_claims k where k.user_id = p_uid and k.page_id = p.id),
        'cards', coalesce((select jsonb_agg(case when a.rarity = 6 and w.card_id is null
            then jsonb_build_object('id', a.id, 'name', 'Lá bí mật', 'rarity', a.rarity, 'image', null, 'hidden', true)
            else jsonb_build_object('id', a.id, 'name', a.name, 'rarity', a.rarity, 'image', a.image, 'note', a.note) end order by a.sort, a.id)
          from public.fco_album_cards a left join public.fco_album_owned w on w.user_id = p_uid and w.card_id = a.id and w.n > 0 where a.page_id = p.id), '[]'::jsonb)) order by p.sort, p.id)
      from public.fco_album_pages p where p.active), '[]'::jsonb),
    'owned', coalesce((select jsonb_object_agg(o.card_id::text, o.n) from public.fco_album_owned o where o.user_id = p_uid and o.n > 0), '{}'::jsonb),
    'news', (select count(*) from public.fco_album_offers f join public.fco_album_posts q on q.id = f.post_id
        where q.user_id = p_uid and q.status = 'open' and q.expires_at > now() and f.status = 'pending' and public.fco_album_offer_ok(f))
      + (select count(*) from public.fco_album_offers f where f.user_id = p_uid and not f.seen))
  from public.fco_album_config c where c.id = 1
$$;
revoke all on function public.fco_album_view(uuid) from public, anon, authenticated;

commit;

notify pgrst, 'reload schema';
