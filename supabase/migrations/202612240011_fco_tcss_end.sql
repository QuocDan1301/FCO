-- Ẩn sự kiện Tuyển chọn siêu sao để chuẩn bị sự kiện "Thăng cấp đỉnh cao" (người dùng 2026-12-24). Sự kiện đã hết hạn lúc 0h 24/12.
--   · Thu quyền CHƠI (fco_tcss_play) như 202612180014_fco_tcss_hide.sql.
--   · CHỐT đua top: quà Top 1–10 chỉ được trao khi có người mở trang sự kiện sau giờ kết thúc; ẩn trang rồi thì không ai gọi nữa → chốt luôn ở đây.
--     Đợt nào đã chốt thì bỏ qua, không trao hai lần. Chưa có bảng quà (202612190006 chưa chạy) thì KHÔNG chốt để khỏi mất quà, chỉ cảnh báo.
--   · Giữ nguyên điểm, Huy hiệu, quà đã nhận. Quà mốc / Shop chưa nhận vẫn nằm trên máy chủ (bảng cuối file đếm số người còn).
-- Game: EVENT_TCSS_ENABLED = false + EVENT_TCSS_PREVIEW = false trong src/config.ts rồi đẩy lên. Chạy lại được.
-- MỞ LẠI: chạy 202612190004_fco_tcss_reopen.sql + đổi endsAt trong fco_tcss_rules.
begin;

revoke all on function public.fco_tcss_play(integer, boolean, boolean, text[]) from public, anon, authenticated;

do $$
begin
  if to_regprocedure('public.fco_tcss_race_tick()') is null then raise notice 'Máy chủ chưa có đua top Tuyển chọn siêu sao, bỏ qua'; return; end if;
  if (select count(*) from public.fco_tcss_race_rewards) < 10 then
    raise warning 'Chưa đủ quà Top 1–10: chạy 202612190006_fco_tcss_race_rewards.sql rồi chạy lại file này. Đua top CHƯA được chốt.'; return;
  end if;
  perform public.fco_tcss_race_tick();
end $$;

notify pgrst, 'reload schema';
commit;

-- Kết quả (chỉ đọc). Ba cột đầu phải là false / 0; các cột sau cho biết còn bao nhiêu người chưa nhận quà mốc / Shop.
select has_function_privilege('authenticated', 'public.fco_tcss_play(integer, boolean, boolean, text[])', 'execute') as "còn chơi được",
  (select count(*) from public.fco_tcss_races where settled_at is null and now() >= ends_at) as "đợt đua top chưa chốt",
  (select count(*) from public.fco_tcss_races r, jsonb_array_elements(r.winners) w where not coalesce((w->>'gifted')::boolean, false)) as "người top chưa có quà",
  count(*) filter (where x.ms > 0) as "người còn quà mốc", coalesce(sum(x.ms), 0) as "tổng lượt quà mốc còn",
  count(*) filter (where x.shop > 0) as "người còn quà Shop", coalesce(sum(x.shop), 0) as "tổng quà Shop còn"
from (
  select (select coalesce(sum(greatest(0, public.fco_tcss_ms_reach(p.points, (m->>'points')::integer, coalesce((m->>'once')::boolean, false), p.paid_plays)
              - coalesce((p.ms->>(m->>'points'))::integer, 0))), 0) from jsonb_array_elements(d.data->'milestones') m)
           + greatest(0, p.points / (d.data->>'round')::integer - p.round_used) as ms,
         (select count(*) from jsonb_array_elements(d.data->'shop') with ordinality s(it, n) where p.points >= (it->>'unlock')::bigint and not ((n - 1)::integer = any(p.shop))) as shop
  from public.fco_tcss_players p cross join (select public.fco_tcss_data() as data) d
) x;
