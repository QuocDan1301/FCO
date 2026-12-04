begin;

-- Đường chuyền siêu sao · Quà 3 của Top 5 / Top 6 BXH NGÀY (người dùng 2026-12-04):
--   Top 5: Gói 26TY Chỉ định 25 (+12) → Gói 26TY All (+12) (dcsst-ty26-all-12, mở ngẫu nhiên 1 trong 23 thẻ 26TY).
--   Top 6: Gói 26TY Chỉ định 30 (+12) → Gói 26TY Chỉ định 4 (+11) (dcsst-ty26-c4-11, tự chọn 1 trong 4 thẻ đắt nhất).
-- Chạy SAU 202612040021_fco_dcss_rank_tkl_c5.sql (giữ gói TKL Chỉ định 5 của Top 5). Chạy lại được.
-- Hai gói mới nằm trong src/packs.json: đưa bản game mới lên → Quản trị FC → Đồng bộ dữ liệu trước. Ngày nào chưa chốt thì khi chốt trao quà mới.

do $$
begin
  if (select count(*) from public.fco_cat_packs where id in ('dcsst-ty26-all-12', 'dcsst-ty26-c4-11', 'dcsst-tkl-c5-13')) < 3 then
    raise exception 'Máy chủ chưa có gói dcsst-ty26-all-12 / dcsst-ty26-c4-11 / dcsst-tkl-c5-13: đưa bản game mới lên → Quản trị FC → Đồng bộ dữ liệu, rồi chạy lại migration này.';
  end if;
end $$;

insert into public.fco_dcss_rank_rewards (board, rank, rewards) values
  ('day', 5, '[{"pack":"dcsst-el131","count":1},{"pack":"dcsst-tkl-c5-13","count":1},{"pack":"dcsst-ty26-all-12","count":1},{"bp":600000000000}]'),
  ('day', 6, '[{"pack":"dcsst-el130","count":1},{"pack":"dcsst-tkl-all-13","count":1},{"pack":"dcsst-ty26-c4-11","count":1},{"bp":500000000000}]')
on conflict (board, rank) do update set rewards = excluded.rewards;

commit;