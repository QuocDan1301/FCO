-- Sự kiện Tuyển chọn siêu sao: 1 vòng (đạt 1.650 điểm) tốn khoảng 14–15k FC (người dùng 2026-12-18; bản 202612180011 ~12–13k).
-- Giữ giá lượt (20 FC; 10 / 50 / 100 lượt 190 / 900 / 1.800), giảm tiếp tỉ lệ ra bệ điểm cao → trung bình 2,32 → 2,00 điểm / lượt:
--   vàng (20 điểm) 1 · xanh lá (10) 3 → 2 · xanh dương (6) 6 → 4 · cam (3) 14 → 10 · xanh ngọc (2) 28 → 23 · hồng (1) 48 → 60 (tổng 100).
--   1.650 điểm ≈ 825 lượt (bóng FREE 5% → ~784 lượt trả FC): ~14.100 FC (gói 100 lượt) · ~14.900 (gói 10) · ~15.700 (lượt lẻ).
--   Với BP 6 bậc của 202612180012: BP mỗi lượt ~524 triệu, 1 vòng ~432 tỷ; gói cầu thủ 1 vòng ~532.
-- Chỉ thay fco_tcss_rules() (các khoá khác giữ nguyên). Chạy sau 202612180005 … 202612180012.

create or replace function public.fco_tcss_rules() returns jsonb language sql immutable set search_path = '' as $$
  select '{"prices": {"first": 10, "1": 20, "10": 190, "50": 900, "100": 1800},
    "pedWeights": {"yellow": 1, "green": 2, "blue": 4, "orange": 10, "cyan": 23, "pink": 60},
    "ballX2": 0.08, "ballFree": 0.05,
    "jackpot": {"potPerPlay": 1, "min": 10000, "reset": 2000, "special": 0.0003, "mini": 0.002, "specialPoints": 100, "miniPoints": 50},
    "wheel": {"every": 5, "goals": 10, "bonus": 1},
    "draft": {"cap": 7000000000, "sizes": [10, 8, 7, 5]},
    "endsAt": "2026-12-24T00:00:00+07:00"}'::jsonb
$$;
revoke all on function public.fco_tcss_rules() from public, anon, authenticated;
