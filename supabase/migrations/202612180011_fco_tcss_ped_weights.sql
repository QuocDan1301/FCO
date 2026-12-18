-- Sự kiện Tuyển chọn siêu sao: 1 vòng (đạt 1.650 điểm) tốn khoảng 12–13k FC (người dùng 2026-12-18; trước ~8,1k).
-- Giữ giá lượt (20 FC; 10 / 50 / 100 lượt 190 / 900 / 1.800), GIẢM tỉ lệ ra bệ điểm cao → trung bình 3,5 → 2,32 điểm / lượt:
--   vàng (20 điểm) 3 → 1 · xanh lá (10) 7 → 3 · xanh dương (6) 12 → 6 · cam (3) 22 → 14 · xanh ngọc (2) 26 → 28 · hồng (1) 30 → 48 (tổng 100).
--   1.650 điểm ≈ 711 lượt (bóng FREE 5% → ~676 lượt trả FC): ~12.200 FC (gói 100 lượt) · ~12.800 (gói 10) · ~13.500 (lượt lẻ).
--   BP 1 vòng giữ ~77,5 tỷ (mỗi lượt ~109 triệu thay ~164 triệu), gói cầu thủ 1 vòng ~437 (trước ~260).
-- Chỉ thay fco_tcss_rules() (các khoá khác giữ nguyên). Chạy sau 202612180005 … 202612180010.

create or replace function public.fco_tcss_rules() returns jsonb language sql immutable set search_path = '' as $$
  select '{"prices": {"first": 10, "1": 20, "10": 190, "50": 900, "100": 1800},
    "pedWeights": {"yellow": 1, "green": 3, "blue": 6, "orange": 14, "cyan": 28, "pink": 48},
    "ballX2": 0.08, "ballFree": 0.05,
    "jackpot": {"potPerPlay": 1, "min": 10000, "reset": 2000, "special": 0.0003, "mini": 0.002, "specialPoints": 100, "miniPoints": 50},
    "wheel": {"every": 5, "goals": 10, "bonus": 1},
    "draft": {"cap": 7000000000, "sizes": [10, 8, 7, 5]},
    "endsAt": "2026-12-24T00:00:00+07:00"}'::jsonb
$$;
revoke all on function public.fco_tcss_rules() from public, anon, authenticated;
