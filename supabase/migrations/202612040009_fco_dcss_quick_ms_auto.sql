begin;

-- Đường chuyền siêu sao · MỐC NHANH TỰ NHẬN (người dùng 2026-12-04: "khi người chơi đạt các mốc từ 75 điểm trở xuống thì mốc tự động nhận").
-- Chạy SAU 202612040007_fco_dcss_cards.sql (cần cột paid_plays của 202612040006_fco_dcss_wheel.sql). Chạy lại được.
--   · 5 mốc 1 / 10 / 25 / 50 / 75 điểm (src/dcss-milestones.ts DCSS_MS_QUICK_REWARDS — tests/dcss.test.ts so khớp): đủ điểm là máy chủ tự phát quà,
--     không cần bấm nhận. Ghi 1 dòng lịch sử "Đường chuyền siêu sao · Quà mốc …" trong kho.
--   · Mốc 10 / 25 / 50 / 75: mỗi vòng 1.500 điểm nhận lại (điểm trong vòng = tổng điểm mod 1.500). Một lần chơi vượt nhiều vòng thì nhận đủ số lần.
--   · Mốc 1: "Nhận 1 lần duy nhất với lượt quay trả phí" — nhận khi đã có ít nhất 1 lượt trả FC (paid_plays > 0) và tổng điểm ≥ 1.
--   · Cách làm: trigger AFTER UPDATE OF points, paid_plays trên fco_dcss_players so điểm cũ / mới (không cần cột đánh dấu): mọi chỗ cộng điểm
--     (lượt chơi, chọn bộ quà Thẻ Cơ Hội) đều đi qua đây, không phải định nghĩa lại các hàm chơi. Quà vào kho trước khi hàm chơi gọi fco_inv_grant
--     nên bản kho ('save') trả về cho game đã có quà mốc.
--   · Quà mốc 18 mốc "chọn 1 trong 3" (100 → 1.350), mốc 750, 1.500 và Shop: CHƯA làm (vẫn chỉ hiển thị).

do $$
begin
  if (select count(*) from public.fco_cat_packs where id in ('dcssm-1', 'dcssm-10', 'dcssm-25', 'dcssm-50', 'dcssm-75')) < 5 then
    raise exception 'Chưa có các gói dcssm-* trên máy chủ: đưa bản game mới lên → Quản trị FC → Đồng bộ dữ liệu, rồi chạy lại migration này.';
  end if;
end $$;

create or replace function public.fco_dcss_ms_quick_rules() returns jsonb language sql immutable set search_path = '' as $$
  select '{
    "round": 1500,
    "goals": [
      {"points": 1,  "once": true,  "rewards": [{"pack": "dcssm-1", "count": 1}, {"voucher": 30, "count": 1}]},
      {"points": 10, "once": false, "rewards": [{"pack": "dcssm-10", "count": 1}, {"bp": 1600000}]},
      {"points": 25, "once": false, "rewards": [{"pack": "dcssm-25", "count": 1}, {"bp": 2000000}]},
      {"points": 50, "once": false, "rewards": [{"pack": "dcssm-50", "count": 1}, {"bp": 4000000}]},
      {"points": 75, "once": false, "rewards": [{"pack": "dcssm-75", "count": 1}, {"bp": 6000000}]}
    ]
  }'::jsonb
$$;

-- Số lần đã chạm mốc p (mỗi vòng r điểm một lần) khi tổng điểm là t.
create or replace function public.fco_dcss_ms_hits(p_points integer, p_round integer, p_total bigint) returns bigint language sql immutable set search_path = '' as $$
  select case when coalesce(p_total, 0) < p_points then 0 else (p_total - p_points) / p_round + 1 end
$$;

create or replace function public.fco_dcss_ms_quick_trigger() returns trigger
language plpgsql security definer set search_path = '' as $$
declare rules jsonb := public.fco_dcss_ms_quick_rules(); g jsonb; n bigint; raw jsonb := '[]'; hit text[] := '{}'; rewards jsonb; rw jsonb; extra text;
begin
  if new.points <= old.points and new.paid_plays <= old.paid_plays then return new; end if;
  for g in select value from jsonb_array_elements(rules->'goals') loop
    if (g->>'once')::boolean then
      n := case when new.paid_plays > 0 and new.points >= (g->>'points')::integer then 1 else 0 end
         - case when old.paid_plays > 0 and old.points >= (g->>'points')::integer then 1 else 0 end;
    else
      n := public.fco_dcss_ms_hits((g->>'points')::integer, (rules->>'round')::integer, new.points)
         - public.fco_dcss_ms_hits((g->>'points')::integer, (rules->>'round')::integer, old.points);
    end if;
    if n > 0 then
      hit := hit || ((g->>'points') || case when n > 1 then ' × ' || n else '' end);
      for rw in select value from jsonb_array_elements(g->'rewards') loop
        raw := raw || jsonb_build_array(case when rw ? 'bp' then jsonb_build_object('bp', (rw->>'bp')::bigint * n)
                                             else jsonb_set(rw, '{count}', to_jsonb(coalesce((rw->>'count')::bigint, 1) * n)) end);
      end loop;
    end if;
  end loop;
  if jsonb_array_length(raw) = 0 then return new; end if;
  -- Gộp quà cùng loại (gói cùng id, BP, phiếu cùng %).
  rewards := coalesce((select jsonb_agg(x) from (
      select jsonb_build_object('pack', r->>'pack', 'count', sum((r->>'count')::bigint)) x from jsonb_array_elements(raw) r where r ? 'pack' group by r->>'pack'
      union all select jsonb_build_object('bp', sum((r->>'bp')::bigint)) from jsonb_array_elements(raw) r where r ? 'bp' having count(*) > 0
      union all select jsonb_build_object('voucher', (r->>'voucher')::integer, 'count', sum((r->>'count')::bigint)) from jsonb_array_elements(raw) r where r ? 'voucher' group by (r->>'voucher')::integer) t), '[]');
  extra := (select string_agg('Phiếu giảm giá thuế các mùa ' || (r->>'voucher') || '%' || case when (r->>'count')::integer > 1 then ' x ' || (r->>'count') else '' end, ', ')
              from jsonb_array_elements(rewards) r where r ? 'voucher');
  perform public.fco_inv_grant(new.user_id, rewards, 'event', 'Đường chuyền siêu sao · Quà mốc ' || array_to_string(hit, ', ') || ' điểm (tự nhận)',
    concat_ws(', ', nullif(public.fco_inv_reward_text(rewards), ''), nullif(extra, '')));
  return new;
end;
$$;
revoke all on function public.fco_dcss_ms_quick_trigger() from public, anon, authenticated;

drop trigger if exists fco_dcss_ms_quick on public.fco_dcss_players;
create trigger fco_dcss_ms_quick after update of points, paid_plays on public.fco_dcss_players
  for each row execute function public.fco_dcss_ms_quick_trigger();

commit;