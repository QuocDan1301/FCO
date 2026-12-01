begin;

-- Danh sách gói cho các bảng admin (người dùng 2026-12-01: "Tạo mốc tích lũy ở trang nạp không tự cập nhật các gói mới").
--   · Bảng "Quà mốc nạp tích lũy" (TopupOrdersAdmin: trong game và trang quản lý nạp riêng trên Cloudflare) lấy danh sách gói từ bản build,
--     nên gói tạo sau lần build cuối không có trong ô chọn và bị báo "Không có gói". Trang quản lý nạp chỉ build tay nên càng hay thiếu.
--   · Hàm này trả mọi gói máy chủ đang có (fco_cat_packs, cập nhật mỗi lần đồng bộ dữ liệu sau deploy game): mã, tên, có bán ở Shop.
--     Bảng admin gộp danh sách này với danh sách trong bản build. Chỉ admin gọi được. Chạy lại được.

create or replace function public.fco_admin_pack_list() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform public.fco_require_admin();
  return coalesce((select jsonb_agg(jsonb_build_object('id', p.id, 'name', p.name, 'shop', p.shop) order by p.name, p.id) from public.fco_cat_packs p), '[]'::jsonb);
end;
$$;

revoke all on function public.fco_admin_pack_list() from public, anon;
grant execute on function public.fco_admin_pack_list() to authenticated;

commit;
