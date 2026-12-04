begin;

-- Đường chuyền siêu sao · Quà Top 5 BXH NGÀY: Gói TKL Chỉ định 1 (+13) → Gói TKL Chỉ định 5 (+13) (người dùng 2026-12-04).
-- Chạy SAU 202612040019_fco_dcss_rank.sql. Chạy lại được.
-- TKL có 5 thẻ → Chỉ định 5 = tự chọn 1 trong cả 5 cầu thủ (khác TKL All là mở ngẫu nhiên). Gói mới dcsst-tkl-c5-13 nằm trong src/packs.json:
-- cần đưa bản game mới lên → Quản trị FC → Đồng bộ dữ liệu trước. Ngày nào chưa chốt thì khi chốt sẽ trao gói mới.

do $$
begin
  if not exists (select 1 from public.fco_cat_packs where id = 'dcsst-tkl-c5-13') then
    raise exception 'Máy chủ chưa có gói dcsst-tkl-c5-13: đưa bản game mới lên → Quản trị FC → Đồng bộ dữ liệu, rồi chạy lại migration này.';
  end if;
end $$;

insert into public.fco_dcss_rank_rewards (board, rank, rewards) values
  ('day', 5, '[{"pack":"dcsst-el131","count":1},{"pack":"dcsst-tkl-c5-13","count":1},{"pack":"dcsst-ty26-c25-12","count":1},{"bp":600000000000}]')
on conflict (board, rank) do update set rewards = excluded.rewards;

commit;